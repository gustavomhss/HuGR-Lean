#!/usr/bin/env python3
"""Capture two genuinely elicited LeanCTX calls inside the existing kind hook.

No activation, inference, automatic choice, policy change or command retry.
The native arm is the stdout of the SAME kubectl exec observed under LeanCTX;
the LeanCTX first view is the complete literal official-mcpdo-json response.
This controlled fd1/fd2 observation is not a generic descriptor/K4/K5/K6 proof.
LeanCTX source: yvgude/lean-ctx@d47f9783f1c214b81bd0e2111d6db7edccdbb1ce,
rust/crates/lean-ctx-server/src/tools/registered/ctx_shell.rs (Apache-2.0).
Existing trace decoder: HuGR-Lean@2131d3a3cb0af984d1f57c454359055a9cb122fe,
scripts/docker_ps_trace.py (MIT); imported unchanged, using its strict limits.
"""
import argparse
import hashlib
import importlib.util
import json
import math
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / filename)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


mailbox = module("leanctx_mailbox", "kubectl-pods-mcp-mailbox.py")
capture = module("leanctx_native_capture", "kubectl-pods-capture.py")
trace = module("leanctx_trace", "docker_ps_trace.py")
evidence = module("leanctx_evidence", "kubectl-pods-k3-evidence.py")
require, digest, encoded = mailbox.require, mailbox.digest, mailbox.encoded
require(__debug__, "Strict native trace decoding requires Python assertions")
CASES = ("checkout", "billing")
BINDINGS = (*mailbox.BINDINGS, "case")
MAX_WIRE = 16 * 1024 * 1024
SCOPE = "Controlled comparator collection only; K3 and activation remain blocked; no K4/K5/K6 acceptance."


def save(path, value):
    mailbox.write_new(path, encoded(value))


def native_command(case):
    require(case in CASES, "Unknown controlled case")
    return f"kubectl describe pods -n {case} -l app={case} --show-events=true"


def shell_tool(result):
    require(type(result) is dict and type(result.get("tools")) is list, "Missing actual tools/list result")
    matches = [tool for tool in result["tools"] if type(tool) is dict and tool.get("name") == "ctx_shell"]
    require(len(matches) == 1, "Expected exactly one actual ctx_shell tool")
    tool = matches[0]
    schema = tool.get("inputSchema")
    require(type(schema) is dict and schema.get("type") == "object" and type(schema.get("properties")) is dict,
            "Unsupported actual ctx_shell schema")
    require(all(type(schema["properties"].get(key)) is dict and schema["properties"][key].get("type") == "string"
                for key in ("command", "cwd")), "Actual tool must accept command and cwd strings")
    required = schema.get("required", [])
    require(type(required) is list and all(key in ("command", "cwd") for key in required), "Unsupported required tool arguments")
    return tool


def relay_envelope(case, pending_raw, form, session_id, started_wall_ms, pending_deadline, *, clock=time.time, monotonic=time.monotonic):
    require(type(pending_raw) is bytes and len(pending_raw) <= MAX_WIRE, "Missing or oversized actual pending bytes")
    require(form.get("connection") == "leanctx-kubectl-" + case and form.get("toolName") == "ctx_shell", "Pending origin differs")
    command_lines = [line for line in form.get("message", "").splitlines() if line.startswith("Command:")]
    require(command_lines == ["Command: " + native_command(case)], "Actual approval command differs")
    pending = mailbox.decoded(pending_raw, MAX_WIRE)
    require(pending == {"elicitationPending": form}, "Pending bytes differ from actual form")
    left = pending_deadline - monotonic()
    require(left > 0, "Actual pending request already expired")
    deadline = min(started_wall_ms + 55_000, math.floor(clock() * 1000 + left * 1000))
    value = {"schema": "hugr-lean/mcp-human-request/1", "runId": os.environ["GITHUB_RUN_ID"],
             "runAttempt": os.environ["GITHUB_RUN_ATTEMPT"], "candidateSha": os.environ["CANDIDATE_SHA"],
             "sessionId": session_id, "requestId": form["elicitationId"], "nonce": secrets.token_hex(32),
             "requestSha256": digest(pending_raw), "case": case, "command": native_command(case), "cwd": str(ROOT),
             "createdAtUnixMs": started_wall_ms, "deadlineAtUnixMs": deadline, "choices": ["once", "decline", "cancel"]}
    require(all(type(value[key]) is str and value[key] for key in BINDINGS), "Missing relay binding")
    require(re.fullmatch(r"[a-f0-9]{40}", value["candidateSha"]) and 0 < deadline - started_wall_ms <= 55_000,
            "Invalid candidate or pending deadline")
    return value


def validate_choice(raw, envelope, now_ms):
    require(envelope["createdAtUnixMs"] <= now_ms < envelope["deadlineAtUnixMs"], "Original pending deadline expired")
    value = mailbox.decoded(raw, mailbox.MAX_RESPONSE)
    require(set(value) == {"schema", "choice", *BINDINGS} and value["schema"] == "hugr-lean/mcp-human-response/1",
            "Unexpected response fields; no metadata or origin assertions accepted")
    require(all(type(value[key]) is str and value[key] == envelope[key] for key in BINDINGS), "Response binding differs")
    require(type(value["choice"]) is str and value["choice"] in ("once", "decline", "cancel"), "Unsupported explicit choice")
    return value["choice"]


def validate_delivery(raw, delivery_raw, envelope, choice):
    delivery = mailbox.decoded(delivery_raw, mailbox.MAX_REQUEST)
    require(delivery.get("schema") == "hugr-lean/mcp-human-relay-receipt/1" and delivery.get("status") == "delivered"
            and delivery.get("choice") == choice and delivery.get("deadlineAtUnixMs") == envelope["deadlineAtUnixMs"]
            and all(delivery.get(key) == envelope[key] for key in BINDINGS), "Delivery receipt bindings differ")
    provenance = delivery.get("response")
    require(type(provenance) is dict and provenance.get("responseSha256") == digest(raw)
            and type(provenance.get("responseBytes")) is int and provenance["responseBytes"] == len(raw), "Delivered response bytes differ")
    blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
    require(provenance.get("gitBlobSha") == blob and type(provenance.get("gitCommitSha")) is str
            and re.fullmatch(r"[a-f0-9]{40}", provenance["gitCommitSha"]), "Delivered Git identity differs")
    delivered = delivery.get("deliveredAtUnixMs")
    require(type(delivered) is int and envelope["createdAtUnixMs"] <= delivered < envelope["deadlineAtUnixMs"], "Invalid delivery timestamp")


def await_choice(relay, envelope, deadline, *, clock=time.time, monotonic=time.monotonic, sleep=time.sleep):
    while True:
        require(monotonic() < deadline and clock() * 1000 < envelope["deadlineAtUnixMs"], "Original pending deadline expired")
        if (relay / "DELIVERED").exists():
            mailbox.read_bytes(relay / "DELIVERED", 1024)
            raw = mailbox.read_bytes(relay / "response.json", mailbox.MAX_RESPONSE)
            delivery = mailbox.read_bytes(relay / "delivery.json", mailbox.MAX_REQUEST)
            choice = validate_choice(raw, envelope, int(clock() * 1000))
            validate_delivery(raw, delivery, envelope, choice)
            require(monotonic() < deadline, "Original pending monotonic deadline expired")
            save(relay / "consumed.json", {"choice": choice, "responseSha256": digest(raw), "deliverySha256": digest(delivery),
                 "consumedAtUnixMs": int(clock() * 1000), "scope": "Relay transport retained; collector does not authenticate human origin"})
            return choice
        sleep(min(0.1, max(0, deadline - monotonic())))


def complete_result(raw):
    value = mailbox.decoded(raw, MAX_WIRE)
    require("error" not in value and "elicitationPending" not in value and value.get("isError", False) is False,
            "Comparator returned an error or another pending request")
    require(type(value.get("content")) is list and value["content"] and all(type(block) is dict and type(block.get("type")) is str
            for block in value["content"]), "Comparator has no valid content")
    return value  # The observation remains raw, including every unknown/structured/annotation field.


def native_started(prefix, kubectl):
    paths = {str(kubectl).encode(), str(kubectl.resolve()).encode()}
    return any((launch := trace.executable(event)) is not None and launch[0] in paths for event in trace.events(prefix))


def retain_native(prefix, kubectl, area):
    runs = trace.docker_executions(prefix, kubectl)
    observed = trace.events(prefix)
    paths = {str(kubectl).encode(), str(kubectl.resolve()).encode()}
    records = []
    for index, run in enumerate(runs):
        starts = [event["time"] for event in observed if event["pid"] == run["pid"]
                  and (launch := trace.executable(event)) is not None and launch[0] in paths]
        require(len(starts) == 1, "Ambiguous native execution timestamp")
        run["startedAtUnixNs"] = starts[0]
        record = {key: value for key, value in run.items() if key not in ("stdout", "stderr")}
        for stream in ("stdout", "stderr"):
            data = run[stream]
            mailbox.write_new(area / f"native-{index}.{stream}", data)
            record[stream] = {"sha256": digest(data), "bytes": len(data)}
        record["privateTraces"] = []
        for pid in run["threads"]:
            raw = Path(str(prefix) + "." + str(pid)).read_bytes()
            record["privateTraces"].append({"pid": pid, "sha256": digest(raw), "bytes": len(raw), "published": False})
        records.append(record)
    save(area / "native-processes.json", records)
    return runs


def native_source(runs, case):
    require(len(runs) == 1, "Expected exactly one native kubectl execution")
    source = runs[0]
    require(source["argv"] == native_command(case).split(" "), "Observed kubectl argv differs")
    require(source["status"] == 0 and source["stderr"] == b"", "Controlled native command must exit zero without stderr")
    require(type(source["stdout"]) is bytes and source["stdout"], "Empty native observation")
    source["stdout"].decode("utf-8", errors="strict")
    return source


def kubectl_read(kubectl, arguments, target, env, timeout=10):
    start, wall = time.monotonic_ns(), int(time.time() * 1000)
    argv = [str(kubectl), *arguments]
    result = subprocess.run(argv, env=env, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout, check=False)
    mailbox.write_new(target, result.stdout)
    mailbox.write_new(Path(str(target) + ".stderr"), result.stderr)
    save(Path(str(target) + ".receipt.json"), {"argv": argv, "exitCode": result.returncode, "startedAtUnixMs": wall,
         "finishedAtUnixMs": int(time.time() * 1000), "elapsedMs": (time.monotonic_ns() - start) / 1_000_000,
         "stdoutBytes": len(result.stdout), "stdoutSha256": digest(result.stdout),
         "stderrBytes": len(result.stderr), "stderrSha256": digest(result.stderr)})
    require(result.returncode == 0, "Out-of-band truth/Warning command failed; retained without retry")
    return result.stdout


def collect_case(args, case, client_module, env):
    area, cohort = args.output / case, args.output / "captures" / case
    area.mkdir(mode=0o700)
    cohort.mkdir(parents=True, mode=0o700)
    relay = area / "relay"
    relay.mkdir(mode=0o700)
    session_id = secrets.token_hex(16)
    before = after = raw_result = result = None
    runs, trace_error = [], None
    with tempfile.TemporaryDirectory(prefix="leanctx-native-trace-") as private:
        prefix = Path(private) / "server"
        trace_args = ["--kill-on-exit", "-qq", "-ff", "-ttt", "-s", "1048576", "-xx", "-e",
                      "trace=execve,write,writev,exit_group,clone,clone3", "-o", str(prefix), str(args.leanctx), "mcp"]
        client = client_module.OfficialMcpClient(args.mcpdo, area / "client", name="leanctx-kubectl-" + case,
                    command=args.strace, args=trace_args, cwd=ROOT, path=env["PATH"], kubeconfig=env["KUBECONFIG"])
        try:
            connection = client.connect()
            save(area / "connection.json", connection)
            save(area / "tool-definition.json", shell_tool(client.tools_list()))
            arguments = {"command": native_command(case), "cwd": str(ROOT)}
            save(area / "tool-arguments.json", arguments)
            started_wall = int(time.time() * 1000)
            client.call("ctx_shell", arguments)
            require(client.pending is not None, "No genuine pending request; stop without a response or another call")
            require(not native_started(prefix, args.kubectl), "kubectl executed before the human response; collection refused")
            form, pending_raw, deadline = client.pending, client.pending_raw, client.pending_deadline
            envelope = relay_envelope(case, pending_raw, form, session_id, started_wall, deadline)
            client_module.response_arguments(form, form["elicitationId"], "once")  # Validate the offered form, never submit.
            mailbox.write_new(relay / "pending.json", pending_raw)
            save(relay / "envelope.json", envelope)
            mailbox.write_new(relay / "READY", b"")
            choice = await_choice(relay, envelope, deadline)
            if choice == "once":
                timeout = min(5, deadline - time.monotonic())
                require(timeout > 0, "Original pending deadline expired before truth capture")
                before = json.loads(kubectl_read(args.kubectl, ["get", "pods", "-n", case, "-l", "app=" + case, "-o", "json"],
                                               cohort / "truth-before.json", env, timeout))
            consumed = mailbox.decoded(mailbox.read_bytes(relay / "consumed.json", mailbox.MAX_RESPONSE), mailbox.MAX_RESPONSE)
            response_raw = mailbox.read_bytes(relay / "response.json", mailbox.MAX_RESPONSE)
            delivery_raw = mailbox.read_bytes(relay / "delivery.json", mailbox.MAX_REQUEST)
            require(digest(response_raw) == consumed["responseSha256"] and digest(delivery_raw) == consumed["deliverySha256"],
                    "Consumed response or delivery changed before transmission")
            require(validate_choice(response_raw, envelope, int(time.time() * 1000)) == choice, "Explicit choice changed")
            validate_delivery(response_raw, delivery_raw, envelope, choice)
            require(time.monotonic() < deadline, "Original pending deadline expired before responding")
            sent_at = time.time_ns()
            save(area / "response-transmission.json", {"choice": choice, "requestId": form["elicitationId"],
                 "responseSha256": digest(response_raw), "startedAtUnixNs": sent_at})
            result = client.respond(form["elicitationId"], choice)
            responses = list((area / "client").glob("*-respond.stdout.json"))
            require(len(responses) == 1, "Missing unique literal respond output")
            raw_result = mailbox.read_bytes(responses[0], MAX_WIRE)
            mailbox.write_new(area / "leanctx-first-view.txt", raw_result)
            require(choice == "once", "Human chose " + choice + "; stop without retry")
            require(complete_result(raw_result) == result, "Consumed comparator JSON differs from recorded bytes")
            kubectl_read(args.kubectl, ["events", "-n", case, "--types=Warning"], cohort / "warnings.txt", env)
            kubectl_read(args.kubectl, ["get", "events", "-n", case, "-o", "json"], cohort / "events-truth.json", env)
            after = json.loads(kubectl_read(args.kubectl, ["get", "pods", "-n", case, "-l", "app=" + case, "-o", "json"],
                                          cohort / "truth.json", env))
        finally:
            try:
                client.close()
            finally:
                try:
                    runs = retain_native(prefix, args.kubectl, area)
                except BaseException as error:
                    trace_error = type(error).__name__
                    save(area / "trace-failure.json", {"type": trace_error, "scope": "Source boundary not established"})
    require(trace_error is None, "Native trace could not establish source bytes")
    source = native_source(runs, case)
    require(source["startedAtUnixNs"] >= sent_at, "Native command started before transmitting the explicit reply")
    material_equal = capture.material(before) == capture.material(after)
    save(cohort / "capture-validation.json", {"materialStateEqual": material_equal,
         "beforeMaterial": capture.material(before), "afterMaterial": capture.material(after)})
    require(material_equal, "Material state changed; retain the measurements and stop")
    oracle = evidence.source_oracle_round4(source["stdout"].decode("utf-8"), after)
    expected = json.loads(mailbox.read_bytes(args.capture_root / (case + "-expected.json"), mailbox.MAX_REQUEST))
    require(len(after["items"]) == expected["observedPods"] and sorted(oracle["expected"]) == expected["expectedUnreadyPods"],
            "Fresh cohort does not match the controlled workload")
    owners = {tuple((owner["kind"], owner["name"]) for owner in pod["metadata"].get("ownerReferences", [])) for pod in after["items"]}
    require(len(owners) == expected["expectedReplicaSets"], "Controlled ReplicaSet count changed")
    native = cohort / "pods-events.txt"
    mailbox.write_new(native, source["stdout"])
    mailbox.write_new(Path(str(native) + ".stderr"), source["stderr"])
    save(Path(str(native) + ".receipt.json"), {"argv": source["argv"], "exitCode": source["status"],
         "stdoutBytes": len(source["stdout"]), "stdoutSha256": digest(source["stdout"]),
         "stderrBytes": len(source["stderr"]), "stderrSha256": digest(source["stderr"]),
         "source": "same kubectl exec under LeanCTX, observed by strace", "pid": source["pid"], "threads": source["threads"]})
    receipt = {"case": case, "status": "captured", "renderer": "official-mcpdo-json", "scope": SCOPE,
               "command": native_command(case), "nativeSha256": digest(source["stdout"]), "nativeBytes": len(source["stdout"]),
               "leanctxSha256": digest(raw_result), "leanctxBytes": len(raw_result), "materialStateEqual": True,
               "requestSha256": envelope["requestSha256"], "nativeExecutions": 1}
    save(area / "capture-receipt.json", receipt)
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("mcpdo", "leanctx", "kubectl", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("capture_root", type=Path)
    args = parser.parse_args()
    summary = {"schema": "hugr-lean/kubectl-leanctx-capture/1", "status": "blocked", "scope": SCOPE,
               "cases": [], "K3": "BLOCKED", "activationAllowed": False, "modelRequests": 0}
    output_created = False
    try:
        args.output = args.output.resolve()
        require(not args.output.is_relative_to(ROOT), "Output must stay outside the repository")
        args.output.mkdir(parents=True, exist_ok=False, mode=0o700)
        output_created = True
        require(os.environ.get("GITHUB_ACTIONS") == "true", "Prepared collector runs only in authorized CI")
        args.capture_root = args.capture_root.resolve(strict=True)
        for name in ("mcpdo", "leanctx", "kubectl"):
            setattr(args, name, getattr(args, name).resolve(strict=True))
        strace = shutil.which("strace")
        require(strace is not None, "strace is required; no raw-source substitute")
        args.strace = Path(strace).resolve(strict=True)
        client_module = module("leanctx_official_client", "kubectl-pods-mcp-client.py")
        env = client_module.safe_environment(str(args.kubectl.parent) + os.pathsep + os.environ["PATH"], os.environ["KUBECONFIG"])
        provenance_raw = mailbox.read_bytes(args.capture_root / "provenance.json", mailbox.MAX_REQUEST)
        provenance = json.loads(provenance_raw)
        require(provenance.get("candidateSha") == os.environ["CANDIDATE_SHA"], "Native fixture candidate differs")
        identities = {name: {"path": str(getattr(args, name)), "sha256": digest(getattr(args, name).read_bytes())}
                      for name in ("leanctx", "kubectl", "strace")}
        save(args.output / "collector-provenance.json", {"candidateSha": os.environ["CANDIDATE_SHA"], "binaries": identities,
             "captureProvenanceSha256": digest(provenance_raw), "sourceSha256": digest(Path(__file__).read_bytes()),
             "nativeArm": "stdout from the SAME kubectl execution used by LeanCTX", "renderer": "official-mcpdo-json",
             "environmentKeys": sorted(env), "descriptorScope": "Strict imported Go exec/write decoder; no generic fd lifecycle proof"})
        for case in CASES:
            summary["cases"].append(collect_case(args, case, client_module, env))
        require(all(digest(Path(value["path"]).read_bytes()) == value["sha256"] for value in identities.values()), "Binary changed during capture")
        summary["status"] = "captured"
        return 0
    except BaseException as error:
        summary["error"] = {"type": type(error).__name__, "message": str(error) if isinstance(error, mailbox.MailboxError) else "Collection failed; inspect retained command/client evidence"}
        return 1
    finally:
        if output_created and not (args.output / "summary.json").exists():
            save(args.output / "summary.json", summary)
        print(encoded(summary).decode(), end="")


if __name__ == "__main__":
    raise SystemExit(main())
