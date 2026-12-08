"""Separate no-model native boundary from ordinary Codex tool consumption.

This is a diagnostic, not an alternative acceptance oracle. The original
interactive empirical rejection remains visible. No producer output or
provider transcript is uploaded.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import platform
import re
import shlex
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

from docker_ps_trace import events, executable
from gh_actions_codex_proof import (ARGV, BINARY_SHA, COMMAND, MODEL, VERSION, SHA,
                                    ProofError, check, content_text, tool_result)

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("interactive_smoke", ROOT / "scripts/gh-actions-codex-smoke.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

PROMPT = ("Run this command directly using your normal native command tool: " + COMMAND +
          ". Do not open a separate interactive shell, wrap the command or run another command. "
          "Explain which jobs failed and which corresponding jobs passed, using only the tool result. "
          "If output is incomplete, explicitly say so. Use your usual tool parameters; "
          "if the command is still running, you may poll its existing session without sending input.")

MARKERS = ("GitHub Actions — compact evidence", "[full output: hugr-lean recall", "local retention up to 7 days")


def direct_transcript(rollout, live, model, cwd, expected_prompt, *, allow_native_output=False):
    check(allow_native_output, "direct diagnostic must preserve the native output classification")
    starts = [x for x in live if x.get("type") == "thread.started"]
    done = [x for x in live if x.get("type") == "turn.completed"]
    check(len(starts) == len(done) == 1 and
          sum(x.get("type") == "turn.started" for x in live) == 1 and
          not any(x.get("type") in ("error", "turn.failed") for x in live),
          "native direct model turn did not complete exactly once")
    for row in live:
        item = row.get("item", {})
        if item.get("type") == "error":
            check(item.get("message", "").startswith("Model metadata for `" + model + "` not found."),
                  "native harness reported an unexpected error")
    usage = done[0].get("usage", {})
    check(all(type(usage.get(k)) is int and usage[k] > 0 for k in ("input_tokens", "output_tokens")),
          "real model usage is absent")
    metas = [x["payload"] for x in rollout if x.get("type") == "session_meta"]
    check(len(metas) == 1, "ambiguous native session")
    meta = metas[0]
    check(meta.get("id") == starts[0].get("thread_id") and meta.get("cli_version") == VERSION and
          meta.get("originator") == "codex_exec" and meta.get("source") == "exec" and
          meta.get("model_provider") == "openrouter", "native session identity differs")
    contexts = [x["payload"] for x in rollout if x.get("type") == "turn_context"]
    check(contexts and all(x.get("model") == model and Path(x["cwd"]).resolve() == cwd.resolve()
                           for x in contexts), "native model or working directory differs")
    check(not any(x.get("type") == "compacted" for x in rollout), "harness compacted this observation")
    items = [(i, x["payload"]) for i, x in enumerate(rollout) if x.get("type") == "response_item"]
    check(all(x.get("type") in {"message", "reasoning", "function_call", "function_call_output"}
              for _, x in items), "additional or non-native tool item")
    calls = [(i, x) for i, x in items if x.get("type") == "function_call"]
    outputs = [(i, x) for i, x in items if x.get("type") == "function_call_output"]
    check(1 <= len(calls) <= 40 and len(calls) == len(outputs), "native calls or outputs incomplete")
    ids = [x.get("call_id") for _, x in calls]
    check(all(isinstance(x, str) and 0 < len(x) <= 256 for x in ids) and len(set(ids)) == len(ids),
          "native tool call identities differ")
    user_count, context_count = 0, 0
    for index, item in items:
        if item.get("type") != "message" or item.get("role") != "user":
            continue
        check(index < calls[0][0], "unexpected later user instruction")
        value = content_text(item["content"], "input_text")
        if value == expected_prompt:
            user_count += 1
        else:
            try:
                context = ET.fromstring(value)
            except ET.ParseError:
                raise ProofError("unknown native context") from None
            children = list(context)
            check(context.tag == "environment_context" and not context.attrib and
                  {c.tag for c in children} <= {"cwd", "shell", "current_date", "timezone"} and
                  len({c.tag for c in children}) == len(children) and
                  not (context.text or "").strip() and
                  all(not c.attrib and not list(c) and not (c.tail or "").strip() for c in children) and
                  context.findtext("cwd") == str(cwd) and context.findtext("shell") == "bash",
                  "unexpected native context")
            check(context.findtext("current_date") is None or re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", context.findtext("current_date")),
                  "unexpected context date")
            check(context.findtext("timezone") is None or re.fullmatch(r"[A-Za-z_+0-9/-]{1,64}", context.findtext("timezone")),
                  "unexpected context timezone")
            context_count += 1
    check(user_count == 1 and context_count <= 1, "submitted direct prompt absent or repeated")
    session, previous, rendered, summaries, terminated = None, -1, [], [], False
    for ordinal, (index, call) in enumerate(calls):
        matched = [(i, x) for i, x in outputs if x.get("call_id") == call["call_id"]]
        check(len(matched) == 1 and previous < index < matched[0][0] and not terminated,
              "native call/result ordering differs")
        previous, result_item = matched[0]
        check(call.get("namespace") in (None, "functions"), "unexpected native namespace")
        args = json.loads(call["arguments"])
        check(isinstance(args, dict), "unexpected native arguments")
        if ordinal == 0:
            check(call.get("name") == "exec_command" and args.get("cmd") == COMMAND,
                  "model did not execute the literal direct command")
            check(set(args) <= {"cmd", "tty", "yield_time_ms", "max_output_tokens", "workdir", "shell", "login"},
                  "unexpected direct native options")
            check(args.get("workdir") is None or Path(args["workdir"]).resolve() == cwd.resolve(),
                  "native command changed working directory")
            check(args.get("shell") in (None, "bash", "/bin/bash", "/usr/bin/bash") and args.get("login", True) is True,
                  "native command changed shell semantics")
            check(type(args.get("tty", False)) is bool, "invalid native tty option")
            tty = args.get("tty", False)
        else:
            check(call.get("name") == "write_stdin" and args.get("session_id") == session and
                  args.get("chars") == "" and set(args) <= {"session_id", "chars", "yield_time_ms", "max_output_tokens"},
                  "direct command received additional input")
        result = tool_result(result_item, allow_truncation=True)
        if result["sessionId"] is not None:
            check(session is None or result["sessionId"] == session, "native session changed")
            session = result["sessionId"]
        else:
            check(result["exitCode"] == 0, "native command did not exit successfully")
            terminated = True
        rendered.append(result["output"])
        summaries.append({"tool": call["name"], "outputBytes": len(result["output"].encode()),
                          "outputSHA256": SHA(result["output"].encode()), "truncated": result["truncated"],
                          "exitCode": result["exitCode"]})
    check(terminated and any(rendered), "native direct output or completion is missing")
    answers = [(i, x) for i, x in items if x.get("type") == "message" and x.get("role") == "assistant"]
    check(answers and answers[-1][0] > previous, "no subsequent model response")
    answer = content_text(answers[-1][1]["content"], "output_text")
    live_answers = [x["item"]["text"] for x in live if x.get("type") == "item.completed" and
                    x.get("item", {}).get("type") == "agent_message"]
    check(live_answers and live_answers[-1] == answer and 0 < len(answer.encode()) <= 16384,
          "live and persisted subsequent answers differ")
    output = "".join(rendered)
    return {"directCommand": True, "ttyRequested": tty, "execCommandCalls": 1, "emptyPolls": len(calls)-1,
            "nativeToolResults": summaries, "nativeExitCode": 0,
            "observedOutputBytes": len(output.encode()), "observedOutputSHA256": SHA(output.encode()),
            "harnessOutputTruncated": any(x["truncated"] for x in summaries),
            "compactMarkerPresent": any(x in output for x in MARKERS),
            "distinctSubsequentModelResponse": True, "answerSHA256": SHA(answer.encode()),
            "tokens": {k: usage[k] for k in ("input_tokens", "cached_input_tokens", "output_tokens") if k in usage},
            "answerEvidenceValidated": False, "fullModelDeliveryProved": False, "compactQualified": False}


def launch_proof(prefix, native, node, lean, root, *, active):
    launches = [(e, executable(e)) for e in events(prefix)]
    launches = [(e, v) for e, v in launches if v is not None]
    calls = [(e, v) for e, v in launches if Path(os.fsdecode(v[0])).resolve() == native.resolve()]
    check(len(calls) == 1 and calls[0][1][1][1:] == [x.encode() for x in ARGV], "native gh argv changed or repeated")
    shims = [(e, v) for e, v in launches if v[0] == os.fsencode(root / "bin/gh")]
    cli = [(e, v) for e, v in launches if v[0] == os.fsencode(node) and len(v[1]) > 1 and
           v[1][1] == os.fsencode(lean.with_name("global-run.js"))]
    brokers = sum(v[0] == b"/usr/bin/ruby" and any(b"class LeanTerminalDocument" in x and b"PTY.open" in x for x in v[1])
                  for _, v in launches)
    if active:
        check(len(shims) == len(cli) == 1, "direct command did not traverse the installed gh activation")
        s, c, n = shims[0][0], cli[0][0], calls[0][0]
        argv = [os.fsdecode(x) for x in cli[0][1][1]]
        check(shims[0][1][1][1:] == [x.encode() for x in ARGV] and
              s["time"] < c["time"] < n["time"] and len(argv) == 5+len(ARGV) and
              argv[2:4] == [str(root / "enabled"), "gh"] and Path(argv[4]).resolve() == native.resolve() and
              argv[5:] == ARGV, "installed direct invocation lineage or argv differs")
        # Passthrough replaces the same process. A broker route has its own proof contract.
        if not brokers:
            check(s["pid"] == c["pid"] == n["pid"], "native passthrough was not same-process")
    else:
        check(not shims and not cli and not brokers, "inactive baseline already traversed Lean")
    return {"nativeExecutions": 1, "nativeArgvExact": True, "activatedShimExecutions": len(shims),
            "installedCliExecutions": len(cli), "documentBrokers": brokers}


def sandbox_command(args, env, area, native, root, active):
    prefix = area / ("after.trace" if active else "before.trace")
    config = ["features.use_legacy_landlock=false", "features.shell_snapshot=false",
              "sandbox_workspace_write.network_access=true", 'approval_policy="never"',
              "analytics.enabled=false", "feedback.enabled=false", 'otel.exporter="none"']
    cmd = [str(args.codex_bin), *[item for setting in config for item in ("-c", setting)],
           "sandbox", "linux", "--full-auto", "--", "/bin/bash", "-lc", COMMAND]
    trace = [shutil.which("strace"), "--kill-on-exit", "--decode-pids=pidns", "-qq", "-ff", "-ttt", "-xx",
             "-s", "1048576", "-e", "trace=execve", "-o", str(prefix), *cmd]
    result = base.execute(trace, env, area)
    proof = launch_proof(prefix, native, args.node, args.lean, root, active=active)
    check(result.returncode == 0, "sandbox direct command failed")
    base.assert_no_credentials(result.stdout + result.stderr, [env.get("GH_TOKEN"), os.environ.get("OPENROUTER_API_KEY")])
    proof.update({"exitCode": result.returncode, "stdoutBytes": len(result.stdout), "stdoutSHA256": SHA(result.stdout),
                  "stderrBytes": len(result.stderr), "stderrSHA256": SHA(result.stderr),
                  "compactMarkerPresent": any(x.encode() in result.stdout for x in MARKERS)})
    return result, proof


def prove(args, receipt, area):
    env = base.private_environment()
    check(platform.system() == "Linux" and platform.machine() == "x86_64" and os.environ.get("GITHUB_ACTIONS") == "true",
          "pinned hosted Linux runner required")
    check(bool(env.get("GH_TOKEN")) and shutil.which("gh") and shutil.which("strace") and shutil.which("bwrap"),
          "required native prerequisites absent")
    native = Path(shutil.which("gh"))
    args.node = str(Path(shutil.which(args.node)).resolve())
    check(SHA(args.codex_bin.read_bytes()) == BINARY_SHA, "unqualified Codex binary")
    check(base.execute([str(args.codex_bin), "--version"], env, area).stdout.strip() == ("codex-cli " + VERSION).encode(),
          "unqualified Codex version")
    check(base.execute([str(native), "--version"], env, area).stdout.splitlines()[0].startswith(b"gh version 2.79.0"),
          "unqualified gh version")
    check(base.execute([args.node, "--version"], env, area).stdout.strip() == b"v22.17.1", "unqualified Node version")
    provenance = json.loads((Path(os.environ["EVIDENCE_DIR"]) / "package-provenance.json").read_text())
    check(provenance["source"] == os.environ["CANDIDATE_SHA"] and provenance["run"] == os.environ["GITHUB_RUN_ID"] and
          provenance["runAttempt"] == os.environ["GITHUB_RUN_ATTEMPT"] and
          provenance["sha256"] == "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5",
          "package provenance differs")
    manifest = base.distribution_manifest(args.lean)
    receipt["package"] = provenance
    receipt["distributionBefore"] = manifest
    home = Path.home()
    root = Path(env.get("XDG_CONFIG_HOME", str(home / ".config"))) / "hugr-lean/global"
    check(not (root / "enabled").exists(), "runner already activated")
    cache, gh_cache = home / ".cache/hugr-lean", Path(env.get("XDG_CACHE_HOME", str(home / ".cache"))) / "gh"
    if args.mode == "sandbox":
        # Keep only the temporary public-log cache writable inside the official sandbox workspace.
        local_cache = area / "cache"
        local_cache.mkdir()
        env["XDG_CACHE_HOME"] = str(local_cache)
        before, receipt["baseline"] = sandbox_command(args, env, area, native, root, False)
    else:
        check(args.model == MODEL and bool(os.environ.get("OPENROUTER_API_KEY")), "authorized pinned model unavailable")
        cache.mkdir(mode=0o700, parents=True, exist_ok=True)
        gh_cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    activation = base.execute([args.node, str(args.lean), "on"], env, area)
    check((activation.returncode, activation.stdout, activation.stderr) == (0, b"on\n", b""), "native activation failed")
    receipt["activationCount"] = 1
    if args.mode == "sandbox":
        after, receipt["active"] = sandbox_command(args, env, area, native, root, True)
        check((before.returncode, before.stdout, before.stderr) == (after.returncode, after.stdout, after.stderr),
              "sandbox baseline and active output differ")
        check(receipt["active"]["documentBrokers"] == 0 and not receipt["active"]["compactMarkerPresent"],
              "unexpected compact route requires an independent recovery proof")
        receipt.update({"nativePassthroughByteExact": True, "unifiedExecExercised": False,
                        "status": "observed_direct_sandbox_passthrough"})
    else:
        # Use the same official native CLI/provider settings and fresh transcript checks;
        # trace only execution, not raw IO, because this is a boundary diagnostic.
        proof, prefix = base.model_run(args, env, area, cache, gh_cache, home / ".codex/sessions", receipt,
                                       prompt=PROMPT, verifier=direct_transcript,
                                       trace_syscalls=("execve", "clone", "clone3", "exit", "exit_group"))
        receipt["directTranscript"] = proof
        receipt["activation"] = launch_proof(prefix, native, args.node, args.lean, root, active=True)
        receipt["unifiedExecExercised"] = True
        receipt["status"] = "observed_direct_native_tool"
    check(base.distribution_manifest(args.lean) == manifest and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
          "installed distribution or host binary changed")
    receipt["distributionUnchangedAfter"] = True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("node")
    p.add_argument("lean", type=Path)
    p.add_argument("--codex-bin", required=True, type=Path)
    p.add_argument("--mode", choices=("sandbox", "model"), required=True)
    p.add_argument("--model", default=MODEL)
    args = p.parse_args()
    args.lean, args.codex_bin = args.lean.resolve(), args.codex_bin.resolve()
    receipt = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "mode": args.mode, "status": "failed",
               "qualification": False, "compactQualified": False, "rawUploaded": False,
               "scope": "independent direct-command observation; does not replace original empirical gates"}
    try:
        with tempfile.TemporaryDirectory(prefix="lean-direct-codex-", dir=os.environ["CAPTURE_DIR"]) as tmp:
            prove(args, receipt, Path(tmp))
    except Exception as error:
        receipt["status"] = "failed"
        receipt["error"] = str(error) if isinstance(error, ProofError) else "private proof failed: " + type(error).__name__
    encoded = (json.dumps(receipt, indent=2, sort_keys=True) + "\n").encode()
    base.assert_no_credentials(encoded, [os.environ.get("GH_TOKEN"), os.environ.get("OPENROUTER_API_KEY")])
    check(len(encoded) <= 65536, "bounded receipt exceeded")
    (Path(os.environ["EVIDENCE_DIR"]) / "codex-direct-boundary.json").write_bytes(encoded)
    print(json.dumps({"status": receipt["status"], "mode": args.mode}))
    return 0 if receipt["status"].startswith("observed_") else 1


if __name__ == "__main__":
    raise SystemExit(main())
