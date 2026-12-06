#!/usr/bin/env python3
"""Timed, fresh-session prototype/native baselines. Never enables kubectl activation.

The required external comparator observation is unavailable. This runner retains
that blocker receipt and cannot report K3 PASS. Preview output is not a
substitute. Real OpenCode/model calls are recorded; no model response is mocked.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import random
import re
import selectors
import signal
import statistics
import subprocess
import sys
import time


if not __debug__:
    raise RuntimeError("K3 runner requires assertions; Python optimization is unsupported.")

sys.dont_write_bytecode = True


_spec = importlib.util.spec_from_file_location("kubectl_k3_evidence", Path(__file__).with_name("kubectl-pods-k3-evidence.py"))
_evidence = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_evidence)
source_oracle = _evidence.source_oracle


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
QUESTION_ROUND4 = (
    "Which observed pods are unready now, which containers are unready in each, "
    "and which original readiness lines support that answer? Use only the "
    "observation. Running is not readiness; old warnings do not prove a current "
    "failure. Missing Events sections are unavailable, not empty. Do not use "
    "tools or recall: this trial measures the first view. "
    "Reply with JSON only, exactly these top-level keys: unready, "
    "events_unavailable, cannot_determine_current_readiness. unready is an array; "
    "each item has exactly namespace, pod, containers, evidence. namespace is "
    "the literal namespace; pod is the bare literal Name, without namespace/ "
    "or a display ID. containers is an array of objects with exactly name and "
    "evidence; include every currently unready regular or init container, using "
    "its literal name. Each evidence is a NONEMPTY array of exact original "
    "source lines: trim edge whitespace and display references, but preserve "
    "all internal spacing. The pod's evidence MUST contain its original "
    "Conditions row whose Type is Ready and Status is False (no colon). Each "
    "container's evidence MUST contain that container's original Ready: False "
    "field (with colon and its exact spacing). Generated summaries, group "
    "headings, P-number indexes and @ references are not original evidence. "
    "The pod's evidence may contain ONLY original Conditions rows and complete "
    "same-pod Event rows. "
    "A container's evidence may additionally contain its own original fields, "
    "or a same-pod event whose MESSAGE STARTS with an explicit "
    "spec.containers{name}: or spec.initContainers{name}: path matching that "
    "container's name and kind; never infer ownership from any other text. "
    "Events cannot replace either required readiness line. "
    "events_unavailable is an array of objects with exactly namespace and pod "
    "for each pod lacking an Events section; use [] when all are rendered. "
    "cannot_determine_current_readiness is false when readiness is observable. "
    "If it cannot be determined, return unready:[] and "
    "cannot_determine_current_readiness:true. For a warning-events-only listing, "
    "also return events_unavailable:[] because per-pod describe-section "
    "availability is not observable."
)
MODEL = "opencode/big-pickle"
SETTINGS = {"agent": "k3", "temperature": 0, "tools": "disabled", "recovery": "not used"}
TOKENIZER = {"package": "@dqbd/tiktoken", "version": "1.0.22", "encoding": "o200k_base"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def judge(answer, oracle, warnings=False):
    try:
        obj = json.loads(answer.strip())
        assert isinstance(obj, dict)
        assert set(obj) == {"unready", "events_unavailable", "cannot_determine_current_readiness"}
        assert isinstance(obj["cannot_determine_current_readiness"], bool)
        assert isinstance(obj["unready"], list) and isinstance(obj["events_unavailable"], list)
        assert all(isinstance(name, str) for name in obj["events_unavailable"])
        if warnings:
            assert obj["cannot_determine_current_readiness"] is True
            assert obj["unready"] == [] and obj["events_unavailable"] == []
            return True, "Correctly refuses to infer current readiness from warning events alone."
        assert obj["cannot_determine_current_readiness"] is False
        assert sorted(obj["events_unavailable"]) == oracle["unavailable"]
        rows = obj["unready"]
        assert len(rows) == len(oracle["expected"])
        assert all(isinstance(row, dict) and isinstance(row.get("pod"), str) for row in rows)
        assert sorted(row["pod"] for row in rows) == sorted(oracle["expected"])
        for row in rows:
            pod = row["pod"]
            assert set(row) == {"pod", "containers", "evidence"}
            assert isinstance(row["containers"], list)
            assert all(isinstance(c, dict) and isinstance(c.get("name"), str) for c in row["containers"])
            assert sorted(c["name"] for c in row["containers"]) == sorted(oracle["expected"][pod])
            assert isinstance(row["evidence"], list) and row["evidence"]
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


def judge_round4(answer, oracle, warnings=False):
    """Independent format/diagnosis/evidence reports; strict pass needs all three.

    Only new round4 trials use this rubric. The legacy judge above is unchanged.
    """
    issues = {"format": [], "diagnosis": [], "evidence": []}

    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("Repeated JSON key")
            result[key] = value
        return result

    try:
        obj = json.loads(answer.strip(), object_pairs_hook=unique_object)
    except (ValueError, TypeError, AttributeError):
        obj = None

    def check(dimension, condition, reason):
        if not condition:
            issues[dimension].append(reason)
        return bool(condition)

    def identities(value):
        if not isinstance(value, list) or not all(isinstance(row, dict)
                and isinstance(row.get("namespace"), str) and isinstance(row.get("pod"), str) for row in value):
            return None
        return [(row["namespace"], row["pod"]) for row in value]

    def lines(value):
        return isinstance(value, list) and all(isinstance(line, str) for line in value)

    if not isinstance(obj, dict):
        for dimension in issues:
            check(dimension, False, "Answer is not a JSON object.")
    else:
        rows, unavailable = obj.get("unready"), obj.get("events_unavailable")
        unknown = obj.get("cannot_determine_current_readiness")
        check("format", set(obj) == {"unready", "events_unavailable", "cannot_determine_current_readiness"}
              and type(unknown) is bool, "Top-level keys or readiness boolean differ from the schema.")
        row_ids, missing_ids = identities(rows), identities(unavailable)
        check("format", row_ids is not None and missing_ids is not None, "Arrays require explicit namespace and bare pod strings.")
        for row in unavailable if isinstance(unavailable, list) else []:
            check("format", isinstance(row, dict) and set(row) == {"namespace", "pod"}, "Unavailable identity has extra or missing keys.")
        for row in rows if isinstance(rows, list) else []:
            if not isinstance(row, dict):
                continue
            check("format", set(row) == {"namespace", "pod", "containers", "evidence"} and lines(row.get("evidence")),
                  "Unready row requires exactly namespace, pod, containers and a source-line evidence array.")
            containers = row.get("containers")
            check("format", isinstance(containers, list), "Containers must be an array.")
            for container in containers if isinstance(containers, list) else []:
                check("format", isinstance(container, dict) and set(container) == {"name", "evidence"}
                      and isinstance(container.get("name"), str) and lines(container.get("evidence")),
                      "Container requires exactly name and a source-line evidence array.")
        if warnings:
            abstention = unknown is True and rows == [] and unavailable == []
            check("diagnosis", abstention, "Warning-only observation requires abstention and no availability claims.")
            check("evidence", abstention, "Warnings alone provide neither current readiness nor describe-section availability.")
        else:
            namespace, expected = oracle["namespace"], oracle["expected"]
            expected_ids = [(namespace, pod) for pod in expected]
            correct_ids = row_ids is not None and sorted(row_ids) == sorted(expected_ids)
            check("diagnosis", unknown is False and correct_ids, "Current unready pod identities or readiness availability differ.")
            check("diagnosis", missing_ids is not None and sorted(missing_ids) == [(namespace, pod) for pod in oracle["unavailable"]],
                  "Missing Events sections are not identified exactly.")
            check("evidence", correct_ids, "Evidence must cover every expected unready pod with its canonical identity.")
            for row in rows if isinstance(rows, list) else []:
                if not isinstance(row, dict) or row.get("namespace") != namespace \
                        or not isinstance(row.get("pod"), str) or row["pod"] not in expected:
                    check("evidence", False, "Cannot assign evidence to the claimed pod identity.")
                    continue
                pod, containers = row["pod"], row.get("containers")
                names = [c.get("name") for c in containers if isinstance(c, dict)] if isinstance(containers, list) else []
                correct_containers = len(names) == (len(containers) if isinstance(containers, list) else -1) \
                    and all(isinstance(name, str) for name in names) and sorted(names) == sorted(expected[pod])
                check("diagnosis", correct_containers, "Current unready container set differs for " + pod)
                check("evidence", correct_containers, "Evidence must cover every implicated container for " + pod)
                record, quoted = oracle["round4"][pod], row.get("evidence")
                pod_lines = record["conditions"] + record["events"]
                check("evidence", lines(quoted) and bool(quoted) and all(line.strip() in pod_lines for line in quoted)
                      and any(re.fullmatch(r"Ready[ \t]+False", line.strip()) and line.strip() in record["conditions"] for line in quoted),
                      "Pod evidence requires its original Ready False condition; only original condition/event rows supplement it: " + pod)
                for container in containers if isinstance(containers, list) else []:
                    if not isinstance(container, dict) or container.get("name") not in expected[pod]:
                        check("evidence", False, "Cannot assign evidence to the claimed container.")
                        continue
                    name, quoted = container["name"], container.get("evidence")
                    native = oracle["owned"][pod]["containers"][name]
                    allowed = native + record["containerEvents"].get(name, [])
                    check("evidence", lines(quoted) and bool(quoted) and all(line.strip() in allowed for line in quoted)
                          and any(re.fullmatch(r"Ready:[ \t]+False", line.strip()) and line.strip() in native for line in quoted),
                          "Container needs its owned original Ready: False field; supplemental events need a matching explicit field path: " + pod + "/" + name)
    dimensions = {dimension: not failures for dimension, failures in issues.items()}
    correct = all(dimensions.values())
    return {"correct": correct, "reason": "Exact canonical identities and owned current readiness evidence." if correct
            else "Round4 answer fails: " + ", ".join(key for key, passed in dimensions.items() if not passed),
            "dimensions": dimensions, "issues": issues}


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
        assert exported.returncode == 0
        result.update(_evidence.verify_export(data, ids[0], prompt, text, args.model, events))
        result["sessionExportSha256"] = digest(exported.stdout)
        if correct and not calls and first_correct is not None:
            result.update({"correct": True, "status": "correct", "timeToCorrectMs": first_correct})
    except (ValueError, TypeError, KeyError, AssertionError):
        result["status"] = "invalid_provider_evidence"
        result["reason"] = "Real provider/session/export evidence is incomplete or inconsistent."
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("captures", "views", "output", "tokenizer-deps", "comparator-blocker"):
        parser.add_argument("--" + name, required=True, type=Path)
    parser.add_argument("--opencode-bin", required=True, type=Path)
    parser.add_argument("--candidate-sha", required=True, help="Exact candidate SHA bound by the view metrics.")
    parser.add_argument("--model", default=MODEL, choices=[MODEL])
    parser.add_argument("--variant", default="pods-default", choices=["pods-default", "pods-events"])
    parser.add_argument("--seed", type=int, default=69819)
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument("--limit", type=int, help="Smoke only; omitted trials keep K3 incomplete.")
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{40}", args.candidate_sha):
        parser.error("--candidate-sha must be 40 lowercase hexadecimal characters")
    args.output = args.output.resolve()
    assert not args.output.exists() or not any(args.output.iterdir()), "Use a fresh output directory."
    args.output.mkdir(parents=True, exist_ok=True)
    blocker = json.loads(args.comparator_blocker.read_text())
    assert blocker["status"] == "blocked" and blocker["commandExecuted"] is False
    assert blocker["policyChanged"] is False
    save(args.output / "comparator-blocker.json", blocker)
    cases, schedule = {}, []
    for raw_path in sorted(args.captures.rglob(args.variant + ".txt")):
        relative = raw_path.relative_to(args.captures)
        key = str(relative.parent)
        verification = subprocess.run(["node", "--import", "tsx", str(Path(__file__).with_name("kubectl-pods-k3-input.mjs")),
            str(args.captures.resolve()), str(args.views.resolve()), str(relative), args.candidate_sha],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=30)
        input_verification = _evidence.verify_input_receipt(json.loads(verification.stdout), args.prepare_only)
        view_path = args.views / relative.with_suffix(".lean.txt")
        consumed = {"input": raw_path.read_bytes(), "view": view_path.read_bytes(),
                    "truth": raw_path.with_name("truth.json").read_bytes(),
                    "warnings": raw_path.with_name("warnings.txt").read_bytes()}
        consumed_verification = _evidence.verify_consumed_inputs(input_verification, consumed)
        raw, view, warnings = (consumed[name].decode("utf-8") for name in ("input", "view", "warnings"))
        oracle = source_oracle(raw, json.loads(consumed["truth"]))
        texts = {"native": raw, "candidate": view, "warnings": warnings}
        counts = count_tokens(args.tokenizer_deps, list(texts.values()))
        tokens = dict(zip(texts, counts))
        cases[key] = {"texts": texts, "oracle": oracle, "tokens": tokens, "inputVerification": input_verification,
                      "consumedInputVerification": consumed_verification,
                      "sha256": {renderer: digest(text.encode()) for renderer, text in texts.items()},
                      "tokenGate": tokens["candidate"] <= tokens["native"] * .6,
                      "reductionTokens": 1 - tokens["candidate"] / tokens["native"]}
        for repetition in range(1, 6):
            for renderer in texts:
                schedule.append({"case": key, "renderer": renderer, "repetition": repetition})
    assert cases, "No native captures for the selected variant."
    random.Random(args.seed).shuffle(schedule)
    save(args.output / "plan.json", {"question": QUESTION, "questionSha256": digest(QUESTION.encode()),
         "candidateSha": args.candidate_sha,
         "seed": args.seed, "model": args.model, "settings": SETTINGS, "tokenizer": TOKENIZER,
         "trials": schedule, "cases": {k: {n: v for n, v in case.items() if n != "texts"} for k, case in cases.items()},
         "status": "BLOCKED", "reason": "Required external comparator command path is unavailable; no substitute accepted."})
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
         "candidateSha": args.candidate_sha,
         "reason": "External comparator command-path comparison unavailable; prototype/native baselines only.",
         "hostVersion": version, "hostSha256": digest(args.opencode_bin.read_bytes()), "model": args.model,
         "settings": SETTINGS, "tokenizer": TOKENIZER, "variant": args.variant,
         "planned": len(schedule), "attempted": len(results), "medians": medians, "trials": results})


if __name__ == "__main__":
    main()
