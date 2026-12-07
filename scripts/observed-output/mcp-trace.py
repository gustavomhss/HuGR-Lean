"""Proof-only observer of unchanged native MCP stdio; reuses the existing strict strace decoder.

No server/proxy/adapter. strace starts the original producer argv and records its syscalls.
Only disposable fixture data is used. This is not part of the Lean package or runtime.
"""
import hashlib
import json
import pathlib
import re
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from docker_ps_trace import HEX, TraceIncomplete, decode, events, executable, output_write


def prove(prefix, binary, endpoint, report_file, destination):
    observed = events(pathlib.Path(prefix), legacy_mcp_nonreturning_exit=True)
    binary = pathlib.Path(binary).resolve()
    launches = [(event, executable(event)) for event in observed if executable(event)]
    assert len(launches) == 1, "Expected exactly one producer exec"
    begin, launched = launches[0]
    assert pathlib.Path(launched[0].decode()).resolve() == binary
    argv = [part.decode() for part in launched[1]]
    assert argv == [str(binary), "--endpoint", endpoint], ("Producer argv changed", argv)
    members = {begin["pid"]}
    streams = {0: [], 1: [], 2: []}
    terminal, nonreturning_exits = {}, []
    for event in observed:
        if event["pid"] not in members or event["time"] < begin["time"]:
            continue
        body = event["body"]
        ended = re.fullmatch(r"\+\+\+ (?:exited with (\d+)|killed by (SIG[A-Z0-9]+)(?: \(core dumped\))?) \+\+\+", body)
        if ended:
            assert event["pid"] not in terminal, "Duplicate producer terminal record"
            terminal[event["pid"]] = {"code": int(ended[1]) if ended[1] else None, "signal": ended[2]}
            if "nonreturningExit" in event:
                nonreturning_exits.append({"pid": event["pid"], **event["nonreturningExit"]})
            continue
        if body.startswith(("clone(", "clone3(")):
            child = re.fullmatch(r"clone3?\(.*\)\s+= (\d+|-1 [A-Z0-9_]+ \(.*\))", body)
            assert child, ("Unknown thread creation", body)
            if child[1].isdigit():
                assert "CLONE_THREAD" in body, "Producer unexpectedly forked another process"
                members.add(int(child[1]))
        elif body.startswith("read(0,"):
            read = re.fullmatch(r'read\(0, "(' + HEX + r')", (\d+)\)\s+= (\d+)', body)
            if read:
                payload = decode(read[1])
                assert len(payload) == int(read[3]) <= int(read[2]), "Truncated native stdin"
                streams[0].append(payload)
            else:
                assert re.search(r"= -1 |\? ERESTART", body), ("Unknown native stdin read", body)
        elif body.startswith(("write(", "writev(")):
            write = output_write(body)
            if write[0] in (1, 2):
                streams[write[0]].append(write[1])
    if members != set(terminal):
        raise TraceIncomplete("Incomplete producer lifetime: every observed thread needs a terminal trace record")
    raw = {fd: b"".join(parts) for fd, parts in streams.items()}
    packets = {}
    for fd in (0, 1):
        assert raw[fd] and raw[fd].endswith(b"\n"), "Incomplete MCP stream"
        packets[fd] = [json.loads(line) for line in raw[fd].splitlines() if line.strip()]
    calls = [packet for packet in packets[0] if packet.get("method") == "tools/call"]
    assert len(calls) == 1, "Producer received extra tools/call operations"
    call = calls[0]
    responses = [packet for packet in packets[1] if packet.get("id") == call["id"]]
    assert len(responses) == 1 and "error" not in responses[0]
    report = json.loads(pathlib.Path(report_file).read_text())
    before = report["hooks"][0]
    method = before["input"]["tool"].removeprefix("kafka_")
    assert isinstance(call["params"], dict), "Invalid MCP parameters"
    params = dict(call["params"])
    transport_metadata = params.pop("_meta", None)
    # Pinned OpenCode adds this progress token to the MCP envelope, outside tool arguments.
    if "_meta" in call["params"]:
        assert transport_metadata == {"progressToken": call["id"]}, "Unknown MCP transport metadata"
    assert params == {"name": method, "arguments": before["input"]["args"]}, "Native tool arguments changed"
    assert responses[0]["result"] == before["output"], "Native producer packet differs from before-hook packet"
    audit = [json.loads(line) for line in raw[2].splitlines() if line.startswith(b"{")]
    audit_calls = [entry for entry in audit if entry.get("msg") == "tool call"]
    assert len(audit_calls) == 1 and audit_calls[0]["tool"] == method, "Native audit count differs"
    area = pathlib.Path(destination)
    for fd, name in [(0, "native.stdin.jsonl"), (1, "native.stdout.jsonl"), (2, "native.stderr.jsonl")]:
        (area / name).write_bytes(raw[fd])
    text = responses[0]["result"]["content"][0]["text"].encode()
    result = {"argv": argv, "producerPID": begin["pid"], "threads": sorted(members),
              "terminalBoundaries": terminal, "nonreturningExitBoundaries": nonreturning_exits,
              "completeObservedLifetime": True,
              "producerExecs": 1, "nativeToolCalls": 1, "method": method,
              "transportMetadata": transport_metadata,
              "argumentsUnchanged": True, "producerPacketEqualsBeforeHook": True,
              "nativeTextBytes": len(text), "nativeTextSHA256": hashlib.sha256(text).hexdigest(),
              "audit": audit_calls[0],
              "scope": "One original MCP call. Producer-internal Kafka reads/writes remain its native behavior; no claim that one MCP call is one broker operation."}
    (area / "native-execution.json").write_text(json.dumps(result, indent=2) + "\n")
    return result


if __name__ == "__main__":
    assert len(sys.argv) == 6, "usage: mcp-trace.py TRACE_PREFIX PRODUCER_BINARY ENDPOINT HOST_REPORT OUTPUT_DIRECTORY"
    # Read-only wait for the tracer's final flush; never rerun a producer or tool operation.
    deadline = time.monotonic() + 5
    while True:
        try:
            print(json.dumps(prove(*sys.argv[1:])))
            break
        except TraceIncomplete:
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.05)
