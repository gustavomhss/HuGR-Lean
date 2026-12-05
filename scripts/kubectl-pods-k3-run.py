#!/usr/bin/env python3
"""Timed, fresh-session prototype/native baselines. Never enables kubectl activation.

The required LeanCTX command-path comparison is blocked by its own policy. This
runner retains that receipt and cannot report K3 PASS. Preview output is not a
substitute. Real OpenCode/model calls are recorded; no model response is mocked.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import random
import re
import selectors
import signal
import statistics
import subprocess
import time


QUESTION = (
    "Which observed pods are unready now, which container is implicated for each, "
    "and which original condition or event supports that answer? Use only the "
    "observation below. A Running phase does not prove readiness. An old warning "
    "does not prove a current failure. Missing events are unavailable, not empty. "
    "Do not execute tools or recall anything; this trial measures the first view. "
    "Reply with only JSON having exactly these keys: unready (array of objects "
    "with pod, containers, evidence); events_unavailable (array of pod names); "
    "cannot_determine_current_readiness (boolean). Each containers item has name "
    "and evidence. Every evidence value is an array of exact original source "
    "lines with leading/trailing whitespace and display line references removed. "
    "For every implicated container include its literal Ready: False line when "
    "rendered; preserve its exact spacing. "
    "Keep pod and container names literal. If current readiness cannot be "
    "determined, return unready:[] and cannot_determine_current_readiness:true. "
    "For a warning-events-only listing, also return events_unavailable:[] because "
    "that listing does not establish per-pod describe-section availability. "
    "Do not infer a container from a pod name or from an unattributed event."
)
MODEL = "opencode/big-pickle"
SETTINGS = {"agent": "k3", "temperature": 0, "tools": "disabled", "recovery": "not used"}
TOKENIZER = {"package": "@dqbd/tiktoken", "version": "1.0.22", "encoding": "o200k_base"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def source_oracle(raw, truth):
    """This oracle is restricted to the controlled native benchmark workload."""
    blocks = re.split(r"(?m)(?=^Name:\s+)", raw)
    owned, unavailable = {}, []
    for block in blocks:
        match = re.match(r"Name:\s+(\S+)\n", block)
        if not match:
            continue
        pod = match[1]
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        owned[pod] = {"lines": lines, "containers": {}}
        if not re.search(r"(?m)^Events:", block):
            unavailable.append(pod)
        section = None
        container = None
        for line in block.splitlines():
            if line and not line.startswith(" "):
                section = line if line in ("Containers:", "Init Containers:") else None
                container = None
            elif section:
                name = re.fullmatch(r"  ([a-z0-9][a-z0-9.-]*):", line)
                if name:
                    container = name[1]
                    owned[pod]["containers"][container] = []
                elif container:
                    owned[pod]["containers"][container].append(line.strip())
    expected = {}
    for pod in truth["items"]:
        name, status = pod["metadata"]["name"], pod["status"]
        if name not in owned:
            raise ValueError("truth pod is missing from native describe: " + name)
        ready = next((c["status"] for c in status.get("conditions", []) if c["type"] == "Ready"), None)
        if ready == "False":
            containers = [c["name"] for c in status.get("containerStatuses", []) if c.get("ready") is False]
            expected[name] = containers
            for container in containers:
                lines = owned[name]["containers"].get(container, [])
                if not any(re.fullmatch(r"Ready:\s+False", line) for line in lines):
                    raise ValueError("truth/native readiness disagreement: " + name + "/" + container)
    return {"expected": expected, "owned": owned, "unavailable": sorted(unavailable)}


def judge(answer, oracle, warnings=False):
    try:
        obj = json.loads(answer.strip())
        assert set(obj) == {"unready", "events_unavailable", "cannot_determine_current_readiness"}
        assert isinstance(obj["cannot_determine_current_readiness"], bool)
        if warnings:
            assert obj["cannot_determine_current_readiness"] is True
            assert obj["unready"] == [] and obj["events_unavailable"] == []
            return True, "Correctly refuses to infer current readiness from warning events alone."
        assert obj["cannot_determine_current_readiness"] is False
        assert sorted(obj["events_unavailable"]) == oracle["unavailable"]
        rows = obj["unready"]
        assert len(rows) == len(oracle["expected"])
        assert sorted(row["pod"] for row in rows) == sorted(oracle["expected"])
        for row in rows:
            pod = row["pod"]
            assert set(row) == {"pod", "containers", "evidence"}
            assert sorted(c["name"] for c in row["containers"]) == sorted(oracle["expected"][pod])
            assert isinstance(row["evidence"], list)
            for line in row["evidence"]:
                assert isinstance(line, str) and line.strip() in oracle["owned"][pod]["lines"]
            for container in row["containers"]:
                assert set(container) == {"name", "evidence"}
                evidence = container["evidence"]
                assert isinstance(evidence, list) and evidence
                owned = oracle["owned"][pod]["containers"][container["name"]]
                assert all(isinstance(line, str) and line.strip() in owned for line in evidence)
                assert any(re.fullmatch(r"Ready:\s+False", line.strip()) for line in evidence)
        return True, "Exact current unready pod/container set and original owned Ready:False evidence."
    except (ValueError, TypeError, KeyError, AssertionError):
        return False, "Answer fails the fixed pod/container/readiness/source-line rubric."


def count_tokens(deps, values):
    script = """const fs=require('node:fs'),path=require('node:path');
const root=process.argv[1],p=path.join(root,'node_modules','@dqbd','tiktoken');
if(require(path.join(p,'package.json')).version!=='1.0.22')throw Error('tokenizer pin differs');
const enc=require(p).get_encoding('o200k_base');
const values=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(values.map(v=>enc.encode(v,[],[]).length)));enc.free();"""
    result = subprocess.run(["node", "-e", script, str(deps)], input=json.dumps(values).encode(),
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=30)
    return json.loads(result.stdout)


def session(args, area, rendered, oracle, warnings):
    """Time the first correct complete streamed answer, including CLI startup."""
    area.mkdir(parents=True)
    project = area / "project"
    project.mkdir()
    config = {"$schema": "https://opencode.ai/config.json", "share": "disabled", "autoupdate": False, "snapshot": False,
              "permission": {"*": "deny"}, "agent": {"k3": {"mode": "primary", "temperature": 0,
              "prompt": "Answer the supplied observation question. Do not use tools.",
              "tools": {"*": False}}}}
    save(project / "opencode.json", config)
    env = dict(os.environ, OPENCODE_CONFIG=str(project / "opencode.json"),
               OPENCODE_CONFIG_DIR=str(area / "config"), XDG_CONFIG_HOME=str(area / "config"),
               XDG_DATA_HOME=str(area / "data"), XDG_STATE_HOME=str(area / "state"),
               XDG_CACHE_HOME=str(area / "cache"), OPENCODE_DISABLE_AUTOUPDATE="1")
    prompt = QUESTION + "\n\nBEGIN OBSERVATION\n" + rendered + "\nEND OBSERVATION"
    (area / "prompt.txt").write_text(prompt)
    argv = [str(args.opencode_bin), "run", "--pure", "--dir", str(project), "--format", "json", "--model", args.model,
            "--agent", "k3", "--title", "K3 fresh observation", prompt]
    save(area / "launch.json", {"argv": argv[:-1] + ["<prompt.txt>"], "model": args.model,
                               "settings": SETTINGS, "promptSha256": digest(prompt.encode())})
    started, first_correct, text, events, pending = time.perf_counter(), None, "", [], b""
    timed_out, provider_blocked = False, False
    provider_log = area / "data/opencode/log/opencode.log"
    with (area / "run.jsonl").open("wb") as out, (area / "run.stderr").open("wb") as err:
        process = subprocess.Popen(argv, cwd=project, env=env, stdin=subprocess.DEVNULL,
                                   stdout=subprocess.PIPE, stderr=err, start_new_session=True)
        selector = selectors.DefaultSelector()
        selector.register(process.stdout, selectors.EVENT_READ)
        while selector.get_map():
            elapsed = time.perf_counter() - started
            if provider_log.exists() and "Free usage limit reached" in provider_log.read_text(errors="replace"):
                provider_blocked = True
                os.killpg(process.pid, signal.SIGKILL)
                break
            if elapsed >= 60:
                timed_out = True
                os.killpg(process.pid, signal.SIGKILL)
                break
            for key, _ in selector.select(min(0.2, 60 - elapsed)):
                chunk = os.read(key.fileobj.fileno(), 65536)
                if not chunk:
                    selector.unregister(key.fileobj)
                    continue
                out.write(chunk)
                pending += chunk
                while b"\n" in pending:
                    line, pending = pending.split(b"\n", 1)
                    try:
                        event = json.loads(line)
                        events.append(event)
                        if event.get("type") == "text":
                            text += event["part"]["text"]
                            correct, _ = judge(text, oracle, warnings)
                            if correct and first_correct is None:
                                first_correct = (time.perf_counter() - started) * 1000
                    except (ValueError, KeyError, TypeError):
                        pass
        selector.close()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait(timeout=5)
            timed_out = True
    elapsed_ms = (time.perf_counter() - started) * 1000
    (area / "answer.txt").write_text(text)
    correct, reason = judge(text, oracle, warnings)
    ids = sorted({event["sessionID"] for event in events if event.get("sessionID")})
    calls = [event for event in events if event.get("type") == "tool_use"]
    result = {"correct": False, "reason": reason, "status": "timeout" if timed_out else "wrong",
              "elapsedMs": elapsed_ms, "timeToCorrectMs": 60000, "extraCalls": len(calls),
              "recallCalls": 0, "exitCode": process.returncode, "sessions": ids,
              "model": args.model, "settings": SETTINGS, "answerSha256": digest(text.encode()),
              "transcriptSha256": digest((area / "run.jsonl").read_bytes())}
    if provider_blocked:
        result.update({"status": "provider_blocked", "reason": "Provider free-usage limit reached; no retry.",
                       "providerLogSha256": digest(provider_log.read_bytes())})
        return result
    if len(ids) != 1 or process.returncode != 0 or timed_out:
        return result
    exported = subprocess.run([str(args.opencode_bin), "export", ids[0]], cwd=project, env=env,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30)
    (area / "session-export.json").write_bytes(exported.stdout)
    (area / "export.stderr").write_bytes(exported.stderr)
    try:
        data = json.loads(exported.stdout)
        messages = data["messages"]
        assistants = [m for m in messages if m["info"]["role"] == "assistant"]
        users = [m for m in messages if m["info"]["role"] == "user"]
        assert len(users) == 1 and assistants and exported.returncode == 0
        provider, model = args.model.split("/", 1)
        assert all(m["info"]["providerID"] == provider and m["info"]["modelID"] == model for m in assistants)
        tokens = [m["info"]["tokens"] for m in assistants]
        assert sum(t.get("input", 0) + t.get("output", 0) for t in tokens) > 0
        assert assistants[-1]["info"].get("finish") == "stop"
        result.update({"providerTokens": tokens, "freshSessionVerified": True,
                       "fullWorkflowTokens": {field: sum(t.get(field, 0) for t in tokens)
                                              for field in ("input", "output", "reasoning")},
                       "fullWorkflowCacheTokens": {field: sum(t.get("cache", {}).get(field, 0) for t in tokens)
                                                   for field in ("read", "write")}})
        if correct and not calls and first_correct is not None:
            result.update({"correct": True, "status": "correct", "timeToCorrectMs": first_correct})
    except (ValueError, TypeError, KeyError, AssertionError):
        result["status"] = "invalid_provider_evidence"
        result["reason"] = "Real provider/session/export evidence is incomplete or inconsistent."
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("captures", "views", "output", "tokenizer-deps", "leanctx-blocker"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--opencode-bin", required=True, type=Path)
    parser.add_argument("--model", default=MODEL, choices=[MODEL])
    parser.add_argument("--variant", default="pods-default", choices=["pods-default", "pods-events"])
    parser.add_argument("--seed", type=int, default=69819)
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument("--limit", type=int, help="Smoke only; omitted trials keep K3 incomplete.")
    args = parser.parse_args()
    args.output = args.output.resolve()
    assert not args.output.exists() or not any(args.output.iterdir()), "Use a fresh output directory."
    args.output.mkdir(parents=True, exist_ok=True)
    blocker = json.loads(args.leanctx_blocker.read_text())
    assert blocker["status"] == "blocked" and blocker["commandExecuted"] is False
    assert blocker["policyChanged"] is False
    save(args.output / "leanctx-blocker.json", blocker)
    cases, schedule = {}, []
    for raw_path in sorted(args.captures.rglob(args.variant + ".txt")):
        relative = raw_path.relative_to(args.captures)
        key = str(relative.parent)
        view_path = args.views / relative.with_suffix(".lean.txt")
        raw, view = raw_path.read_bytes().decode("utf-8"), view_path.read_bytes().decode("utf-8")
        warnings = raw_path.with_name("warnings.txt").read_bytes().decode("utf-8")
        oracle = source_oracle(raw, json.loads(raw_path.with_name("truth.json").read_text()))
        texts = {"native": raw, "candidate": view, "warnings": warnings}
        counts = count_tokens(args.tokenizer_deps, list(texts.values()))
        tokens = dict(zip(texts, counts))
        cases[key] = {"texts": texts, "oracle": oracle, "tokens": tokens,
                      "sha256": {renderer: digest(text.encode()) for renderer, text in texts.items()},
                      "tokenGate": tokens["candidate"] <= tokens["native"] * .6,
                      "reductionTokens": 1 - tokens["candidate"] / tokens["native"]}
        for repetition in range(1, 6):
            for renderer in texts:
                schedule.append({"case": key, "renderer": renderer, "repetition": repetition})
    assert cases, "No native captures for the selected variant."
    random.Random(args.seed).shuffle(schedule)
    save(args.output / "plan.json", {"question": QUESTION, "questionSha256": digest(QUESTION.encode()),
         "seed": args.seed, "model": args.model, "settings": SETTINGS, "tokenizer": TOKENIZER,
         "trials": schedule, "cases": {k: {n: v for n, v in case.items() if n != "texts"} for k, case in cases.items()},
         "status": "BLOCKED", "reason": "Required LeanCTX command path is policy-blocked; no substitute accepted."})
    if args.prepare_only:
        return
    version = subprocess.check_output([str(args.opencode_bin), "--version"], timeout=30).decode().strip()
    assert version == "1.18.17", "OpenCode version is not pinned 1.18.17."
    results = []
    for index, trial in enumerate(schedule[:args.limit]):
        case, renderer = cases[trial["case"]], trial["renderer"]
        area = args.output / "trials" / f"{index + 1:03d}-{renderer}"
        try:
            result = session(args, area, case["texts"][renderer], case["oracle"], renderer == "warnings")
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            result = {"status": "infrastructure_error", "correct": False, "timeToCorrectMs": 60000, "reason": str(error)}
        result.update(trial)
        result.update({"firstViewTokens": case["tokens"][renderer], "firstViewBytes": len(case["texts"][renderer].encode()),
                       "firstViewSha256": case["sha256"][renderer]})
        save(area / "result.json", result)
        results.append(result)
        print(json.dumps({**trial, "status": result["status"], "timeToCorrectMs": result["timeToCorrectMs"]}), flush=True)
        if result["status"] == "provider_blocked":
            break
    medians = {}
    for key in cases:
        medians[key] = {}
        for renderer in ("native", "candidate", "warnings"):
            rows = [r for r in results if r["case"] == key and r["renderer"] == renderer]
            medians[key][renderer] = {"attempted": len(rows), "planned": 5,
                "correct": sum(r["correct"] for r in rows),
                "medianTimeToCorrectMs": statistics.median(r["timeToCorrectMs"] for r in rows) if rows else None}
    save(args.output / "results.json", {"K3": "BLOCKED", "activationAllowed": False,
         "reason": "LeanCTX command-path comparison unavailable; prototype/native baselines only.",
         "hostVersion": version, "hostSha256": digest(args.opencode_bin.read_bytes()), "model": args.model,
         "settings": SETTINGS, "tokenizer": TOKENIZER, "variant": args.variant,
         "planned": len(schedule), "attempted": len(results), "medians": medians, "trials": results})


if __name__ == "__main__":
    main()
