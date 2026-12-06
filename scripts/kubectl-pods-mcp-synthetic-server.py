#!/usr/bin/env python3
"""Authored, ack-only MCP fixture for a CI transport smoke test.

This is NOT LeanCTX. It executes no commands, grants no authorization and has
no credential or policy-setting operation. Never use its replies as K3 evidence.
"""
import json
from pathlib import Path
import sys
import time

SERVER_NAME = "hugr-synthetic-transport-no-authorization"
MESSAGE = ("SYNTHETIC TRANSPORT PROBE. This server is not LeanCTX. Choose ack only "
           "to verify transport; this executes no command and grants no authorization.")
SCHEMA = {"type": "object", "properties": {
    "decision": {"type": "string", "title": "Synthetic acknowledgement", "enum": ["ack"]}},
    "required": ["decision"]}


def serve(log_path):
    pending, sequence = {}, 0

    def record(direction, message):
        with log_path.open("a", encoding="utf-8") as log:
            log.write(json.dumps({"monotonicNs": time.monotonic_ns(),
                                  "direction": direction, "message": message}) + "\n")

    def emit(message):
        record("server_to_client", message)
        print(json.dumps(message), flush=True)

    def reply(request_id, result):
        emit({"jsonrpc": "2.0", "id": request_id, "result": result})

    for line in sys.stdin:
        message = json.loads(line)
        record("client_to_server", message)
        request_id, method = message.get("id"), message.get("method")
        if method == "initialize":
            reply(request_id, {
                "protocolVersion": message["params"]["protocolVersion"],
                "capabilities": {"tools": {}},
                "serverInfo": {"name": SERVER_NAME, "version": "1.0.0"},
                "instructions": "Synthetic communication only. No commands or real authorization.",
            })
        elif method == "ping":
            reply(request_id, {})
        elif method == "tools/list":
            reply(request_id, {"tools": [{
                "name": "synthetic_ack", "description": MESSAGE,
                "inputSchema": {"type": "object", "properties": {
                    "label": {"type": "string", "enum": ["ack", "decline", "cancel"]}},
                    "required": ["label"], "additionalProperties": False},
                "annotations": {"readOnlyHint": True, "destructiveHint": False, "openWorldHint": False},
            }]})
        elif method == "tools/call":
            params = message["params"]
            arguments = params.get("arguments", {})
            if (params.get("name") != "synthetic_ack" or set(arguments) != {"label"}
                    or arguments["label"] not in ("ack", "decline", "cancel") or pending):
                emit({"jsonrpc": "2.0", "id": request_id,
                      "error": {"code": -32602, "message": "Invalid synthetic call or another form is pending"}})
                continue
            sequence += 1
            elicitation_id = "synthetic-transport-" + str(sequence)
            pending[elicitation_id] = {"callId": request_id, "label": arguments["label"]}
            emit({"jsonrpc": "2.0", "id": elicitation_id, "method": "elicitation/create", "params": {
                "mode": "form", "message": MESSAGE, "requestedSchema": SCHEMA}})
        elif request_id in pending and method is None:
            original = pending.pop(request_id)
            result = message.get("result", {})
            accepted = result == {"action": "accept", "content": {"decision": "ack"}}
            outcome = {"synthetic": True, "label": original["label"], "transportAcknowledged": accepted,
                       "receivedAction": result.get("action"), "commandsExecuted": 0,
                       "authorizationGranted": False}
            reply(original["callId"], {"content": [{"type": "text", "text": json.dumps(outcome)}],
                                      "structuredContent": outcome, "isError": False})
        elif method and method.startswith("notifications/"):
            continue
        elif request_id is not None:
            emit({"jsonrpc": "2.0", "id": request_id,
                  "error": {"code": -32601, "message": "Synthetic fixture does not implement this method"}})


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: kubectl-pods-mcp-synthetic-server.py <new-wire-log>")
    target = Path(sys.argv[1])
    if target.exists():
        raise SystemExit("Refusing to overwrite an existing synthetic transcript")
    serve(target)
