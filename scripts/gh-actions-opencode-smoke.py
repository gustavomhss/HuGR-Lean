"""Observe native OpenCode after one Lean activation, without a host adapter.

Usage: NODE INSTALLED_LEAN --opencode-bin PATH --model opencode/big-pickle
EVIDENCE_DIR receives only an allowlisted receipt. Session exports, raw logs and
exec traces remain in a private temporary directory and are deleted afterwards.
OpenCode's ordinary non-PTY bash route remains native; compact harness support
is explicitly pending, independently of this native-tool safety proof.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shlex
import shutil
import subprocess
import tempfile
import time

VERSION = "1.18.17"
SOURCE = "02546dfc2e4515a4f90aaf9ceb3890df2ac2b479"
ARGV = ["run", "view", "--job", "145738785274", "--repo", "cli/cli", "--log"]
COMMAND = "gh " + shlex.join(ARGV)
SHA = lambda data: hashlib.sha256(data).hexdigest()


class ProviderUnavailable(Exception):
    pass


def execute(argv, env, cwd, timeout=120):
    return subprocess.run(argv, env=env, cwd=cwd, stdin=subprocess.DEVNULL,
                          capture_output=True, timeout=timeout)


def successful_execs(trace):
    # Adapted from this repository's MIT scripts/gh-actions-native-smoke.py at
    # 26c492d8ef8162286b2b6cf6d9b337297c5dd42b. Preserve unfinished/resumed execve
    # handling. Keep host trace content private; publish only verified counts/hashes.
    found, unfinished = [], {}
    pattern = re.compile(r'execve\(("(?:\\.|[^"\\])*")\s*,\s*(\[.*\])\s*,\s*(?:0x[0-9a-f]+|NULL)(?: /\* \d+ vars \*/)?\s*\)\s+= 0')
    for line in trace.read_text().splitlines():
        tagged = re.match(r"\s*(\d+)\s+(.*)", line)
        pid = None
        if tagged:
            pid, line = tagged.groups()
            if line.endswith("<unfinished ...>"):
                assert pid not in unfinished, "overlapping native execve trace"
                unfinished[pid] = line[:-len("<unfinished ...>")]
                continue
            if line.startswith("<... execve resumed>"):
                assert pid in unfinished, "unmatched resumed native execve trace"
                line = unfinished.pop(pid) + line[len("<... execve resumed>"):]
        if not line.startswith("execve(") or not re.search(r"\)\s+= 0$", line):
            continue
        event = pattern.fullmatch(line)
        assert event and pid, "unrecognized successful execve trace"
        try:
            executable, argv = json.loads(event[1]), json.loads(event[2])
        except json.JSONDecodeError:
            raise AssertionError("truncated or unknown execve arguments") from None
        assert isinstance(executable, str) and isinstance(argv, list) and all(isinstance(arg, str) for arg in argv)
        found.append({"pid": int(pid), "executable": Path(executable).resolve(), "argv": argv})
    assert not unfinished, "incomplete native execve trace"
    return found


def successful_calls(trace, native):
    return [event["argv"] for event in successful_execs(trace) if event["executable"] == native.resolve()]


def activation_proof(trace, native, node, lean, global_root):
    """Require gh's own shim -> installed CLI -> native exec chain, in one PID."""
    events = successful_execs(trace)
    shim, entry, enabled = global_root / "bin/gh", lean.with_name("global-run.js"), global_root / "enabled"
    shims = [(index, event) for index, event in enumerate(events) if event["executable"] == shim.resolve()]
    assert len(shims) == 1, "activated gh shim was not executed exactly once"
    collectors = [(index, event) for index, event in enumerate(events)
                  if event["executable"] == Path(node).resolve() and len(event["argv"]) >= 4
                  and event["argv"][1] == str(entry) and event["argv"][3] == "gh"]
    assert len(collectors) == 1, "installed gh CLI was not executed exactly once"
    calls = [(index, event) for index, event in enumerate(events) if event["executable"] == native.resolve()]
    assert len(calls) == 1, "native gh was not executed exactly once"
    (shim_index, shim_event), (cli_index, cli_event), (native_index, native_event) = shims[0], collectors[0], calls[0]
    assert shim_index < cli_index < native_index, "activation exec order differs"
    assert shim_event["pid"] == cli_event["pid"] == native_event["pid"], "activation is unrelated to the native gh process"
    args = cli_event["argv"]
    assert len(args) == 5 + len(ARGV) and args[2] == str(enabled) and Path(args[4]).resolve() == native.resolve()
    assert args[5:] == shim_event["argv"][1:] == native_event["argv"][1:] == ARGV, "activation argv differs"
    assert enabled.is_file(), "observed global activation is not enabled"
    return {"shimExecutions": 1, "installedGhCliExecutions": 1, "sameProcessActivationChain": True,
            "shimSHA256": SHA(shim.read_bytes()), "installedGlobalRunSHA256": SHA(entry.read_bytes())}


def consumption(export, live, expected, model):
    assert isinstance(export, dict) and isinstance(export.get("messages"), list), "unknown export schema"
    assert export["info"]["id"] == live["sessionID"], "session identity differs"
    messages = export["messages"]
    tools = [(i, message, part) for i, message in enumerate(messages)
             for part in message.get("parts", []) if part.get("type") == "tool"]
    assert len(tools) == 1, "expected exactly one native tool invocation"
    index, holder, tool = tools[0]
    state = tool["state"]
    assert tool["tool"] == "bash" and state["status"] == "completed", "native bash did not complete"
    assert state["input"]["command"] == COMMAND, "model changed command"
    assert state["metadata"]["exit"] == 0 and state["metadata"]["truncated"] is False, "host truncated or command failed"
    assert not state.get("time", {}).get("compacted"), "host compacted the tool state"
    assert state["output"] == live["part"]["state"]["output"], "live/export output differs"
    assert tool["callID"] == live["part"]["callID"], "tool identity differs"
    provider, model_id = model.split("/", 1)
    assert holder["info"]["role"] == "assistant", "tool has no assistant origin"
    assert (holder["info"]["providerID"], holder["info"]["modelID"]) == (provider, model_id), "calling model differs"
    subsequent = [message for message in messages[index + 1:] if message.get("info", {}).get("role") == "assistant"]
    assert subsequent, "no distinct subsequent model inference"
    final = subsequent[-1]
    info = final["info"]
    assert info["id"] != holder["info"]["id"] and not info.get("error"), "final inference missing or failed"
    assert (info["providerID"], info["modelID"]) == (provider, model_id), "answer model differs"
    assert info.get("finish") == "stop" and info.get("time", {}).get("completed"), "final inference incomplete"
    assert all(part.get("type") in ("text", "reasoning", "step-start", "step-finish") for part in final["parts"])
    answer = "".join(part["text"] for part in final["parts"] if part.get("type") == "text")
    assert json.loads(answer.strip()) == expected, "model answer did not reproduce native observed values"
    usage = info.get("tokens")
    assert isinstance(usage, dict) and usage.get("input", 0) + usage.get("output", 0) > 0, "real model usage absent"
    tokens = {key: usage[key] for key in ("input", "output", "reasoning") if isinstance(usage.get(key), (int, float))}
    cache = usage.get("cache", {})
    if isinstance(cache, dict):
        tokens["cache"] = {key: cache[key] for key in ("read", "write") if isinstance(cache.get(key), (int, float))}
    return {"sessionID": live["sessionID"], "toolCallID": tool["callID"], "toolMessageID": holder["info"]["id"],
            "finalMessageID": info["id"], "tokens": tokens, "answer": expected,
            "modelVisibleProof": "distinct subsequent real assistant reproduced job, step and runner version from native output",
            "liveExportEqual": True, "providerWireCaptured": False}


def prove(args, receipt, area):
    native_path = shutil.which("gh")
    tracer = shutil.which("strace")
    assert native_path and tracer, "native gh and strace are required"
    native = Path(native_path).resolve()
    old_home = Path(os.environ.get("HOME", str(Path.home())))
    home, project, config = area / "home", area / "project", area / "config"
    for path in (home, project, config, area / "data", area / "cache", area / "state"):
        path.mkdir(mode=0o700)
    env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(config), XDG_DATA_HOME=str(area / "data"),
               XDG_CACHE_HOME=str(area / "cache"), XDG_STATE_HOME=str(area / "state"),
               GH_CONFIG_DIR=os.environ.get("GH_CONFIG_DIR", str(old_home / ".config/gh")))
    # SHELL, provider credentials, model selection and native tool implementation
    # are not overridden. This is only the standard permission setting.
    (config / "opencode").mkdir(mode=0o700)
    (config / "opencode/opencode.json").write_text(json.dumps({"$schema": "https://opencode.ai/config.json",
        "permission": {"bash": "allow"}, "share": "disabled"}) + "\n")
    (home / ".profile").write_text("export PATH=" + shlex.quote(env["PATH"]) + "\n")
    version = execute([str(args.opencode_bin), "--version"], env, project)
    assert version.returncode == 0 and version.stdout.decode().strip() == VERSION, "unqualified OpenCode version"
    receipt["hostVersion"] = VERSION
    receipt["hostBinarySHA256"] = SHA(args.opencode_bin.read_bytes())
    receipt["ghVersion"] = execute([str(native), "--version"], env, project).stdout.decode().splitlines()[0]
    receipt["nodeVersion"] = execute([args.node, "--version"], env, project).stdout.decode().strip()
    receipt["stage"] = "native baseline"
    original = execute([str(native), *ARGV], env, project)
    assert original.returncode == 0 and original.stderr == b"", "public native gh log unavailable or warned"
    first = original.stdout.decode("utf-8").splitlines()[0].lstrip("\ufeff").split("\t", 2)
    assert len(first) == 3, "native job/step frame absent"
    runner = re.search(r"Current runner version: '([^']+)'", first[2])
    assert runner, "first native row has no runner version"
    expected = {"job_label": first[0], "step_label": first[1], "runner_version": runner[1]}
    receipt["nativeBytes"] = len(original.stdout)
    receipt["nativeSHA256"] = SHA(original.stdout)
    pipeline = "set -o pipefail; " + COMMAND + " | cat"
    redirected = area / "redirect.log"
    redirect = COMMAND + " > " + shlex.quote(str(redirected))
    controls = []
    for command in (pipeline, redirect):
        result = execute(["/bin/bash", "-lc", command], env, project)
        output = redirected.read_bytes() if command == redirect else result.stdout
        assert (result.returncode, output, result.stderr) == (0, original.stdout, b""), "native pipeline baseline differs"
        controls.append((output, result.stderr, result.returncode))
    activation = execute([args.node, str(args.lean), "on"], env, project)
    assert (activation.returncode, activation.stdout) == (0, b"on\n"), "global activation failed"
    receipt["activationCount"] = 1
    for index, command in enumerate((pipeline, redirect)):
        result = execute(["/bin/bash", "-lc", command], env, project)
        output = redirected.read_bytes() if command == redirect else result.stdout
        assert (output, result.stderr, result.returncode) == controls[index], "active pipeline boundary differs"
    receipt["ordinaryPipeAndRedirect"] = {"byteExact": True, "stdoutSHA256": SHA(original.stdout), "stderrSHA256": SHA(b""), "status": 0}
    prompt = ("Use your built-in bash tool exactly once to execute this literal command. Do not add wrappers, "
              "flags, pipes, redirects, prefixes or other commands. Do not use any other tool or run it twice.\n\n" + COMMAND +
              "\n\nAfter receiving the tool result, reply with ONLY JSON with exactly these keys: job_label, step_label, "
              "runner_version. Read the job and step labels and Current runner version from the FIRST log line. "
              "Use exact observed values. Do not infer or invent them. No Markdown.")
    launch = [str(args.opencode_bin), "run", "--format", "json", "--model", args.model, "--title", "Lean native GitHub log proof", prompt]
    trace = area / "native-exec.trace"
    traced = [tracer, "--kill-on-exit", "-qq", "-f", "-s", "65536", "-e", "trace=execve", "-o", str(trace),
              "/bin/bash", "-lc", shlex.join(launch)]
    receipt["stage"] = "native OpenCode model invocation"
    started = time.monotonic()
    try:
        observed = execute(traced, env, project, timeout=240)
    except subprocess.TimeoutExpired as error:
        raise ProviderUnavailable("harness or provider timed out") from error
    receipt["elapsedMs"] = (time.monotonic() - started) * 1000
    native_calls = successful_calls(trace, native)
    receipt["nativeExecutions"] = len(native_calls)
    assert len(native_calls) <= 1, "native gh executed more than once"
    events = [json.loads(line) for line in observed.stdout.decode().splitlines() if line.startswith("{")]
    if observed.returncode != 0 or any(event.get("type") == "error" for event in events):
        raise ProviderUnavailable("native harness/provider did not finish successfully")
    calls = [event for event in events if event.get("type") == "tool_use"]
    assert len(calls) == 1 and calls[0]["part"]["tool"] == "bash", "model did not use one native bash tool"
    assert len(native_calls) == 1 and native_calls[0][1:] == ARGV, "native argv differs"
    receipt.update(activation_proof(trace, native, args.node, args.lean, config / "hugr-lean/global"))
    live = calls[0]
    state = live["part"]["state"]
    assert state["status"] == "completed" and state["input"]["command"] == COMMAND, "native tool call differs"
    canonical = state["output"].encode("utf-8")
    receipt["toolOutputBytes"] = len(canonical)
    receipt["toolOutputSHA256"] = SHA(canonical)
    assert canonical == original.stdout, "ordinary native tool output differs from independent native baseline"
    receipt["stage"] = "distinct subsequent model consumption"
    exported = execute(["/bin/bash", "-lc", shlex.join([str(args.opencode_bin), "export", live["sessionID"]])], env, project, timeout=90)
    assert exported.returncode == 0, "session export failed"
    receipt.update(consumption(json.loads(exported.stdout), live, expected, args.model))
    receipt.update({"status": "passed_native_boundary", "nativeArgv": native_calls[0], "nativeToolByteExact": True,
                    "first512BytesUTF8": canonical[:512].decode("utf-8", "replace"), "rawUploaded": False})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--opencode-bin", required=True, type=Path)
    parser.add_argument("--model", default="opencode/big-pickle")
    args = parser.parse_args()
    args.lean, args.opencode_bin = args.lean.resolve(), args.opencode_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"]).resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    candidate = os.environ.get("CANDIDATE_SHA", "")
    assert re.fullmatch(r"[a-f0-9]{40}", candidate), "exact candidate SHA is required"
    receipt = {"schema": "hugr-lean/gh-actions-native-harness/1", "candidateSha": candidate,
               "status": "running", "command": COMMAND, "model": args.model, "hostSource": SOURCE,
               "platform": platform.platform(), "activationCount": 0, "shellOverride": False,
               "adapterOrPlugin": False, "providerConfigurationChanged": False, "rawUploaded": False,
               "installedCliSHA256": SHA(args.lean.read_bytes()),
               "compactHarnessSupport": "pending: the ordinary non-PTY tool route intentionally stays native"}
    code = 0
    try:
        with tempfile.TemporaryDirectory(prefix="lean-gh-opencode-") as scratch:
            prove(args, receipt, Path(scratch))
    except ProviderUnavailable as error:
        receipt.update({"status": "pending_provider", "reason": str(error), "nativeToolByteExact": False})
        code = 1
    except Exception as error:
        receipt.update({"status": "failed", "reason": type(error).__name__, "detail": str(error)[:500], "nativeToolByteExact": False})
        code = 1
    (evidence / "opencode-native-receipt.json").write_text(json.dumps(receipt, indent=2, ensure_ascii=True) + "\n")
    print(json.dumps(receipt, ensure_ascii=True))
    raise SystemExit(code)


if __name__ == "__main__":
    main()
