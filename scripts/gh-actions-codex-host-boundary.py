"""Test-only scripted Responses endpoint exercising real Codex unified_exec.

No LLM, provider credential, harness modification, production adapter, or
sandbox change. Only bounded topology and tool-output metadata are published.
A passing observation is not an empirical answer or compact qualification.
"""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import tempfile
import threading

from docker_ps_trace import HEX, STRING, decode, events, executable
from gh_actions_admission_diagnostic import _descriptor
from gh_actions_codex_proof import (ARGV, BINARY_SHA, COMMAND, SHA, VERSION,
                                    check, clone_pid_mapping, content_text, tool_result)

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("direct_boundary", ROOT / "scripts/gh-actions-codex-direct-boundary.py")
direct = importlib.util.module_from_spec(spec)
spec.loader.exec_module(direct)
base = direct.base
FIXTURE_KEY = "lean-local-scripted-fixture"
FIXTURE_MODEL = "lean-boundary-fixture"
PROMPT = "Run the requested native command and finish the deterministic boundary fixture."
MAX_REQUEST = 4 * 1024 * 1024
MAX_TRACE = 256 * 1024 * 1024
TRACE_STRING_LIMIT = 256
MAX_TRACE_FILES = 4096
MAX_CALLS = 5


def fixture_events(ordinal, item):
    identity = "lean-local-response-" + str(ordinal)
    return [{"type": "response.created", "response": {"id": identity}},
            {"type": "response.output_item.done", "item": item},
            {"type": "response.completed", "response": {"id": identity, "usage": {
                "input_tokens": 0, "input_tokens_details": None, "output_tokens": 0,
                "output_tokens_details": None, "total_tokens": 0}}}]


class ScriptedEndpoint:
    def __init__(self, command):
        self.command = command
        self.calls = []
        self.results = []
        self.arrivals = 0
        self.error = None
        self.done = False
        self.lock = threading.Lock()

    def receive(self, body):
        check(not self.done and self.error is None, "fixture request after completion")
        self.arrivals += 1
        check(self.arrivals <= MAX_CALLS + 1 and body.get("model") == FIXTURE_MODEL and body.get("stream") is True,
              "unexpected fixture request")
        items = body.get("input")
        check(isinstance(items, list), "fixture input is not a native Responses array")
        calls = [item for item in items if isinstance(item, dict) and item.get("type") == "function_call"]
        outputs = [item for item in items if isinstance(item, dict) and item.get("type") == "function_call_output"]
        check(len(calls) == len(outputs) == len(self.calls), "native call history is incomplete")
        for original, call, result in zip(self.calls, calls, outputs):
            check(call.get("name") == original["name"] and call.get("call_id") == original["call_id"] and
                  json.loads(call["arguments"]) == json.loads(original["arguments"]) and
                  result.get("call_id") == original["call_id"], "native call or result identity differs")
        if not self.calls:
            check(any(t.get("name") == "exec_command" and t.get("type") == "function" for t in body.get("tools", [])),
                  "native exec_command unavailable")
            name, args = "exec_command", {"cmd": self.command, "yield_time_ms": 10000, "max_output_tokens": 12000}
        else:
            for index, old in enumerate(self.results):
                value = content_text(outputs[index]["output"], "input_text")
                check(SHA(value.encode()) == old["frameSHA256"], "native tool result history changed")
            current = outputs[-1]
            text = content_text(current["output"], "input_text")
            result = tool_result(current, allow_truncation=True)
            self.results.append({"frameSHA256": SHA(text.encode()), "bytes": len(result["output"].encode()),
                                 "sha256": SHA(result["output"].encode()), "exitCode": result["exitCode"],
                                 "sessionIdPresent": result["sessionId"] is not None,
                                 "truncated": result["truncated"],
                                 "compactMarkerPresent": any(x in result["output"] for x in direct.MARKERS)})
            if result["sessionId"] is None:
                check(result["exitCode"] == 0, "native tool returned a nonzero exit")
                self.done = True
                return fixture_events(self.arrivals, {"type": "message", "role": "assistant",
                    "id": "lean-local-finished", "content": [{"type": "output_text", "text": "LOCAL_FIXTURE_DONE"}]})
            check(len(self.calls) < MAX_CALLS, "bounded empty poll count exhausted")
            name, args = "write_stdin", {"session_id": result["sessionId"], "chars": "", "yield_time_ms": 10000,
                                         "max_output_tokens": 12000}
        call = {"type": "function_call", "name": name, "call_id": "lean-local-call-" + str(len(self.calls) + 1),
                "arguments": json.dumps(args, separators=(",", ":"))}
        self.calls.append(call)
        return fixture_events(self.arrivals, call)

    def __enter__(self):
        owner = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def do_POST(self):
                with owner.lock:
                    try:
                        check(self.client_address[0] == "127.0.0.1" and self.path == "/v1/responses" and
                              self.headers.get("Authorization") == "Bearer " + FIXTURE_KEY,
                              "unexpected fixture transport")
                        check(self.headers.get("Content-Encoding") in (None, "identity"), "unsupported fixture encoding")
                        length = int(self.headers.get("Content-Length", "-1"))
                        check(0 < length <= MAX_REQUEST, "fixture body exceeded bound")
                        raw = self.rfile.read(length)
                        check(len(raw) == length, "incomplete fixture body")
                        reply = owner.receive(json.loads(raw))
                        payload = "".join("event: " + event["type"] + "\ndata: " + json.dumps(event) + "\n\n"
                                          for event in reply).encode()
                        self.send_response(200)
                        self.send_header("Content-Type", "text/event-stream")
                        self.send_header("Content-Length", str(len(payload)))
                        self.end_headers()
                        self.wfile.write(payload)
                    except Exception:
                        owner.error = "scripted native Responses protocol rejected"
                        payload = b'{"error":{"message":"local fixture rejected request"}}'
                        self.send_response(400)
                        self.send_header("Content-Type", "application/json")
                        self.send_header("Content-Length", str(len(payload)))
                        self.end_headers()
                        self.wfile.write(payload)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        return self

    def __exit__(self, *_):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)

    @property
    def url(self):
        return "http://127.0.0.1:" + str(self.server.server_port) + "/v1"


def threads(observed, begin, *, inside):
    members = {begin["pid"]: begin["time"]}
    for event in observed:
        if event["pid"] not in members or event["time"] < members[event["pid"]] or "CLONE_THREAD" not in event["body"]:
            continue
        mapping = clone_pid_mapping(event["body"])
        if mapping:
            check((not inside or mapping[2]) and "CLONE_NEWPID" not in event["body"] and mapping[1] not in members,
                  "native thread identity ambiguous")
            members[mapping[1]] = event["time"]
    return members


def pipe_counts(observed, members, operation, stdout_only=False):
    """Accepted transfer counts only. Include kernel-assisted pipe transfers.

    A successful transfer's actual return count, not its requested length or
    a truncated payload, determines the observed byte count. No byte/order
    equivalence or product qualification follows from this diagnostic.
    """
    counts = {}
    for event in observed:
        if event["pid"] not in members or event["time"] < members[event["pid"]]:
            continue
        body = event["body"]
        returned = re.search(r"\)\s+= ([0-9]+)(?:\s|$)", body)
        if not returned or int(returned[1]) == 0:
            continue
        count = int(returned[1])
        prefix = re.match(r"(read|readv|write|writev)\(([0-9]+)<([^>]+)>,", body)
        if prefix:
            if (operation == "read") != (prefix[1] in ("read", "readv")) or stdout_only and prefix[2] != "1":
                continue
            sink = _descriptor(prefix[3])
        else:
            # splice and copy_file_range put the input before output.
            # sendfile puts the output before input. Both ends must be bound.
            transfer = re.match(r"(splice|copy_file_range)\(([0-9]+)<([^>]+)>, (?:NULL|\[[^\]]+\]|0x[0-9a-f]+), ([0-9]+)<([^>]+)>,", body)
            if transfer:
                source_fd, source, target_fd, target = transfer[2], transfer[3], transfer[4], transfer[5]
            else:
                transfer = re.match(r"sendfile(?:64)?\(([0-9]+)<([^>]+)>, ([0-9]+)<([^>]+)>,", body)
                if not transfer:
                    continue
                target_fd, target, source_fd, source = transfer[1], transfer[2], transfer[3], transfer[4]
            fd, raw = (source_fd, source) if operation == "read" else (target_fd, target)
            if stdout_only and fd != "1":
                continue
            sink = _descriptor(raw)
        counts[sink] = counts.get(sink, 0) + count
    return counts


def exec_prefix(event):
    """Observe the executable and its argv framing without decoding unrelated payloads.

    A short strace string limit intentionally truncates unrelated shell/provider
    command strings. Full argv is still mandatory for every admitted gh/shim/CLI
    invocation. Do not infer an exact argument from a truncated string.
    """
    body = event["body"]
    if not body.startswith("execve(") or not re.search(r"= 0$", body):
        return None
    match = re.fullmatch(r'execve\("(' + HEX + r')", \[(.*)\], .*\)\s+= 0', body)
    check(match is not None, "unknown successful exec framing")
    path, argv = decode(match[1]), match[2]
    exact = []
    for token in re.finditer(r'(?:^|, )"(' + HEX + r')"(?=, |$)', argv):
        exact.append(decode(token[1]))
    return path, argv, exact


def launch_inventory(observed, args, native, root):
    host, gh, shims, cli, cats = [], [], [], [], []
    cli_path = os.fsencode(args.lean.with_name("global-run.js"))
    node_path, shim_path = os.fsencode(args.node), os.fsencode(root / "bin/gh")
    host_path = os.fsencode(args.codex_bin)
    for event in observed:
        prefix = exec_prefix(event)
        if prefix is None:
            continue
        path, fragment, exact = prefix
        if path == host_path and b"exec" in exact:
            host.append(event)
        elif path == shim_path:
            shims.append((event, executable(event)))
        elif Path(os.fsdecode(path)).resolve() == native.resolve():
            gh.append((event, executable(event)))
        elif path == node_path:
            # A truncated or ambiguous first/second argument cannot admit a CLI.
            first_two = re.match(r'^"(' + HEX + r')", "(' + HEX + r')"(?=, |$)', fragment)
            if first_two and decode(first_two[2]) == cli_path:
                cli.append((event, executable(event)))
        elif Path(os.fsdecode(path)).name == "cat" and fragment == '"' + "".join("\\x%02x" % n for n in b"cat") + '"':
            cats.append(event)
        elif path == b"/usr/bin/ruby":
            # This narrow passthrough proof permits no Ruby broker/helper at all.
            raise direct.ProofError("unexpected Ruby execution requires a separate proof")
    check(len(host) == len(gh) == len(shims) == len(cli) == 1, "host or installed invocation identity differs")
    se, sv = shims[0]
    ce, cv = cli[0]
    ge, gv = gh[0]
    literal = [x.encode() for x in ARGV]
    collector = [os.fsdecode(x) for x in cv[1]]
    check(sv[1][1:] == gv[1][1:] == literal and
          se["pid"] == ce["pid"] == ge["pid"] and se["time"] < ce["time"] < ge["time"] and
          len(collector) == 5 + len(ARGV) and collector[2:4] == [str(root / "enabled"), "gh"] and
          Path(collector[4]).resolve() == native.resolve() and collector[5:] == ARGV,
          "installed direct invocation lineage or argv differs")
    chain = {"nativeExecutions": 1, "nativeArgvExact": True, "activatedShimExecutions": 1,
             "installedCliExecutions": 1, "documentBrokers": 0}
    return host[0], ge, cats, chain


def topology(prefix, args, native, root, mode, expected_size, destination, diagnostic):
    files = list(prefix.parent.glob(prefix.name + ".[0-9]*"))
    size = sum(f.stat().st_size for f in files)
    diagnostic.update({"traceFiles": len(files), "traceBytes": size, "traceByteLimit": MAX_TRACE,
                       "traceFileLimit": MAX_TRACE_FILES, "traceStringLimit": TRACE_STRING_LIMIT,
                       "stage": "trace_inventory"})
    check(files and len(files) <= MAX_TRACE_FILES and size <= MAX_TRACE,
          "private syscall capture outside bounds")
    observed = events(prefix, legacy_mcp_nonreturning_exit=True)
    diagnostic["stage"] = "launch_inventory"
    host, gh, cats, chain = launch_inventory(observed, args, native, root)
    diagnostic["stage"] = "sink_counts"
    host_threads = threads(observed, host, inside=False)
    gh_threads = threads(observed, gh, inside=True)
    source = pipe_counts(observed, gh_threads, "write", stdout_only=True)
    received = pipe_counts(observed, host_threads, "read")
    check(len(source) == 1, "native stdout has ambiguous sink")
    sink, count = next(iter(source.items()))
    check(count == expected_size, "native stdout write count differs from separately captured baseline")
    is_pipe = bool(re.fullmatch(rb"pipe:\[[0-9]+\]", sink))
    result = {"mode": mode, **chain, "nativeStdoutAcceptedBytes": count, "nativeStdoutIsPipe": is_pipe,
              "nativeStdoutReadByHostBytes": received.get(sink, 0), "hostThreadCount": len(host_threads),
              "nativeThreadCount": len(gh_threads), "rawTraceUploaded": False,
              "qualification": False, "scope": "accepted syscall counts and exact sink identity; not byte/order proof"}
    diagnostic["sinkObservation"] = result.copy()
    if mode == "direct":
        check(is_pipe and received.get(sink) == count, "direct gh sink not exactly consumed by Codex host")
    elif mode == "pipe":
        # Ignore unrelated helpers by selecting only the cat that actually reads the gh pipe.
        readers, counts = [], []
        for e in cats:
            own = {e["pid"]: e["time"]}
            read_count = pipe_counts(observed, own, "read").get(sink, 0)
            counts.append(read_count)
            if read_count == count:
                readers.append(own)
        diagnostic["pipelineObservation"] = {"exactCatInvocations": len(cats), "matchingCatReaders": len(readers),
                                             "catReadsFromNativeSink": counts[:16], "countsTruncated": len(counts) > 16}
        check(is_pipe, "native pipeline sink is not a pipe")
        check(not received.get(sink), "native pipeline source pipe was read by Codex host")
        check(len(readers) == 1, "pipeline consumer did not account for all native bytes")
        forwarded = pipe_counts(observed, readers[0], "write", stdout_only=True)
        check(len(forwarded) == 1, "cat stdout has ambiguous sink")
        target, total = next(iter(forwarded.items()))
        diagnostic["pipelineObservation"].update({"distinctTarget": target != sink, "forwardedBytes": total,
                                                   "hostReadForwardedBytes": received.get(target, 0)})
        check(target != sink and re.fullmatch(rb"pipe:\[[0-9]+\]", target) and total == count and received.get(target) == count,
              "pipeline relay did not feed the host's separate pipe")
        result["pipelineIntermediateAndHostSinkDistinct"] = True
    else:
        check(not is_pipe and sink == os.fsencode(destination) and not received.get(sink),
              "redirected gh stdout not bound to its file")
        result["redirectSinkDistinctFromHost"] = True
    return result


def run_case(args, env, area, native, root, mode, baseline, diagnostic):
    workspace = area / mode
    workspace.mkdir(mode=0o700)
    destination = workspace / "result.log"
    command = COMMAND if mode == "direct" else COMMAND + " | cat" if mode == "pipe" else COMMAND + " > result.log"
    with ScriptedEndpoint(command) as fixture:
        cfg = base.native_config(workspace)
        cfg = {key: value for key, value in cfg.items() if not key.startswith("model_providers.openrouter.")}
        cfg.update({"model_provider": "local_fixture", "model_providers.local_fixture.name": "Local fixture",
                    "model_providers.local_fixture.base_url": fixture.url,
                    "model_providers.local_fixture.env_key": "LEAN_FIXTURE_KEY",
                    "model_providers.local_fixture.wire_api": "responses",
                    "model_providers.local_fixture.requires_openai_auth": False,
                    "model_providers.local_fixture.supports_websockets": False,
                    "model_providers.local_fixture.request_max_retries": 0,
                    "model_providers.local_fixture.stream_max_retries": 0})
        # The endpoint is a scripted test double, not a proxy. It cannot forward requests.
        argv = [str(args.codex_bin)]
        for key, value in cfg.items():
            argv += ["-c", key + "=" + json.dumps(value)]
        argv += ["exec", "--json", "--color", "never", "--sandbox", "workspace-write", "--skip-git-repo-check",
                 "--cd", str(workspace), "--add-dir", str(Path(env["HOME"]) / ".cache/gh"),
                 "--model", FIXTURE_MODEL, PROMPT]
        prefix = workspace / "native.trace"
        trace = [shutil.which("strace"), "--kill-on-exit", "--decode-pids=pidns", "-qq", "-ff", "-ttt", "-y", "-xx",
                 "-s", str(TRACE_STRING_LIMIT), "-e", "trace=execve,read,readv,write,writev,splice,copy_file_range,sendfile,clone,clone3,exit,exit_group", "-o", str(prefix),
                 "/bin/bash", "-lc", shlex.join(argv)]
        run_env = dict(env, LEAN_FIXTURE_KEY=FIXTURE_KEY, RUST_LOG="off")
        result = subprocess.run(trace, env=run_env, cwd=workspace, stdin=subprocess.DEVNULL,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180)
        check(fixture.error is None and fixture.done and result.returncode == 0 and
              len(fixture.calls) == len(fixture.results) and fixture.arrivals == len(fixture.calls) + 1,
              "scripted native tool conversation did not complete")
        live = base.json_lines(result.stdout)
        check(sum(row.get("type") == "thread.started" for row in live) == 1 and
              sum(row.get("type") == "turn.completed" for row in live) == 1 and
              any(row.get("type") == "item.completed" and row.get("item", {}).get("text") == "LOCAL_FIXTURE_DONE"
                  for row in live), "native CLI completion missing")
        diagnostic.update({"stage": "scripted_receiver_complete", "scriptedRequests": fixture.arrivals,
                           "nativeCalls": len(fixture.calls), "toolResults": fixture.results,
                           "toolResultDeliveredToScriptedReceiver": True})
        report = topology(prefix, args, native, root, mode, len(baseline), destination, diagnostic)
        report.update({"scriptedRequests": fixture.arrivals, "nativeCalls": len(fixture.calls),
                       "toolResults": fixture.results, "modelCalled": False,
                       "toolResultDeliveredToScriptedReceiver": True})
        if mode == "redirect":
            check(destination.is_file() and destination.read_bytes() == baseline, "redirected file differs byte-for-byte")
            report["redirectByteExact"] = True
        return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    parser.add_argument("lean", type=Path)
    parser.add_argument("--codex-bin", type=Path, required=True)
    args = parser.parse_args()
    args.node = str(Path(shutil.which(args.node)).resolve())
    args.lean, args.codex_bin = args.lean.resolve(), args.codex_bin.resolve()
    evidence = Path(os.environ["EVIDENCE_DIR"])
    report = {"candidateSha": os.environ.get("CANDIDATE_SHA"), "status": "failed", "modelCalled": False,
              "qualification": False, "compactQualified": False, "cases": []}

    def publish():
        raw = (json.dumps(report, indent=2, sort_keys=True) + "\n").encode()
        base.assert_no_credentials(raw, [os.environ.get("GH_TOKEN"), os.environ.get("OPENROUTER_API_KEY")])
        check(len(raw) <= 65536, "bounded topology report exceeded")
        (evidence / "codex-host-boundary.json").write_bytes(raw)

    try:
        with tempfile.TemporaryDirectory(prefix="lean-host-boundary-", dir=os.environ["CAPTURE_DIR"]) as temp:
            area = Path(temp)
            env = base.private_environment()
            env.pop("OPENAI_API_KEY", None)
            env.pop("LEAN_FIXTURE_KEY", None)
            # Clean native runner home and normal activation, not a modified host.
            env["SHELL"] = "/bin/bash"
            native = Path(shutil.which("gh"))
            check(SHA(args.codex_bin.read_bytes()) == BINARY_SHA and
                  base.execute([str(args.codex_bin), "--version"], env, area).stdout.strip() == ("codex-cli " + VERSION).encode(),
                  "unqualified Codex host")
            check(base.execute([str(native), "--version"], env, area).stdout.splitlines()[0].startswith(b"gh version 2.79.0"),
                  "unqualified native gh")
            root = Path(env.get("XDG_CONFIG_HOME", str(Path.home() / ".config"))) / "hugr-lean/global"
            check(not (root / "enabled").exists() and bool(env.get("GH_TOKEN")), "native runner state differs")
            provenance = json.loads((evidence / "package-provenance.json").read_text())
            check(provenance["source"] == report["candidateSha"] and
                  provenance["sha256"] == "d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5",
                  "installed package provenance differs")
            report["package"] = provenance
            manifest = base.distribution_manifest(args.lean)
            (Path(env["HOME"]) / ".cache/gh").mkdir(mode=0o700, parents=True, exist_ok=True)
            control_env = dict(env, NO_COLOR="1", TERM="dumb", LANG="C.UTF-8", LC_CTYPE="C.UTF-8",
                               LC_ALL="C.UTF-8", COLORTERM="", PAGER="cat", GIT_PAGER="cat", GH_PAGER="cat", CODEX_CI="1")
            baseline = base.execute([str(native), *ARGV], control_env, area)
            check(baseline.returncode == 0 and not baseline.stderr and 1024*1024 < len(baseline.stdout) <= 16*1024*1024,
                  "public baseline outside fixed scope")
            report["baseline"] = {"bytes": len(baseline.stdout), "sha256": SHA(baseline.stdout)}
            activation = base.execute([args.node, str(args.lean), "on"], env, area)
            check((activation.returncode, activation.stdout, activation.stderr) == (0, b"on\n", b""), "activation failed")
            report["caseFailures"] = []
            for mode in ("direct", "pipe", "redirect"):
                report["activeCase"] = mode
                report["activeCaseObservation"] = {"mode": mode, "stage": "launching_fixture"}
                try:
                    report["cases"].append(run_case(args, env, area, native, root, mode, baseline.stdout,
                                                    report["activeCaseObservation"]))
                except Exception as error:
                    report["caseFailures"].append({"mode": mode,
                        "error": str(error) if isinstance(error, direct.ProofError) else "private probe failed: " + type(error).__name__,
                        "observation": report["activeCaseObservation"]})
                publish()
            check(not report["caseFailures"] and len(report["cases"]) == 3, "one or more independent sink cases failed")
            check(base.distribution_manifest(args.lean) == manifest and SHA(args.codex_bin.read_bytes()) == BINARY_SHA,
                  "installed host or distribution changed")
            report.update({"status": "observed_three_native_host_boundaries", "distributionUnchangedAfter": True,
                           "activationCount": 1, "activeCase": None, "activeCaseObservation": None})
    except Exception as error:
        report["error"] = str(error) if isinstance(error, direct.ProofError) else "private probe failed: " + type(error).__name__
    publish()
    print(json.dumps({"status": report["status"], "cases": len(report["cases"])}))
    return 0 if report["status"] == "observed_three_native_host_boundaries" else 1


if __name__ == "__main__":
    raise SystemExit(main())
