#!/usr/bin/env python3
"""CI-only official Inspector smoke against a fixed synthetic ack-only server.

No LeanCTX, kubectl, model, real approval, policy configuration or retry. The
official client is used unchanged, not copied as donor code. Pin: Inspector
2.18.0 (MIT), modelcontextprotocol/inspector@20660ba5501e9a2637f46301782fdb4c595cad7e,
clients/mcpdo; published package integrity and source hashes are retained below.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parent.parent
FIXTURE = ROOT / "scripts/kubectl-pods-mcp-synthetic-server.py"
PACKAGE_HASHES = {
    "package.json": "a373d408e05a6e3a2d39abf5240013e6c8a4e6696e0494c06e3cd1fe9f48ed95",
    "clients/mcpdo/build/mcp-bin.js": "0fed111754d5fa01af3a334cf8326bc7164002860063a853cf19949c69d3eca9",
    "clients/mcpdo/build/mcpdod.js": "c38c9f6b48aaa5fb5e1c530233f390fb097900e4678ce227e16889ffb8d7928d",
    "clients/mcpdo/build/server-BHI4vGS6.js": "016d9bc00467dce42a2b4a8f448e9f08fedfd96050dc5f253c70fa5571bd8818",
}
SOURCE_COMMIT = "20660ba5501e9a2637f46301782fdb4c595cad7e"
INTEGRITY = "sha512-LUjXAQ+lzHUEYakbs8gYwKHbo8DiEO/gkT0yZxtC1LVDPX/3KgprBQpPvyneyZVflYDhAy+dX6/1A/UX3xDB/w=="
PRIVATE_KEYS = {"MCP_INSPECTOR_DAEMON_DIR", "MCP_INSPECTOR_DAEMON_TOKEN"}
EXPECTED_ANSWERS = [{"action": "accept", "content": {"decision": "ack"}},
                    {"action": "decline"}, {"action": "cancel"}]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n")


def fixture_module():
    spec = importlib.util.spec_from_file_location("synthetic_mcp_fixture", FIXTURE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def check_pending(value, fixture):
    require(isinstance(value, dict) and set(value) == {"elicitationPending"}, "Expected one parked form")
    form = value["elicitationPending"]
    require(isinstance(form, dict), "Invalid parked payload")
    require(form.get("connection") == "synthetic-transport" and form.get("method") == "tools/call"
            and form.get("toolName") == "synthetic_ack" and form.get("mode") == "form", "Wrong form origin")
    require(form.get("message") == fixture.MESSAGE and form.get("requestedSchema") == fixture.SCHEMA,
            "Synthetic message/schema was altered")
    require(isinstance(form.get("elicitationId"), str) and bool(form["elicitationId"]), "Missing pending id")
    require(type(form.get("expiresAt")) is int and form["expiresAt"] > 0, "Missing client parking expiry")
    return form


def check_wire(wire):
    requests = [r["message"] for r in wire if r["direction"] == "server_to_client"
                and r["message"].get("method") == "elicitation/create"]
    answers = [r["message"] for r in wire if r["direction"] == "client_to_server"
               and str(r["message"].get("id", "")).startswith("synthetic-transport-")]
    require(len(requests) == len(answers) == 3, "Missing or duplicate synthetic exchange")
    require([a.get("result") for a in answers] == EXPECTED_ANSWERS, "Unexpected action/content or metadata")
    require(all(set(a) == {"jsonrpc", "id", "result"} for a in answers), "Added wire response metadata")
    require([r["id"] for r in requests] == [a["id"] for a in answers], "Unmatched elicitation ids")


class Smoke:
    def __init__(self, args):
        require(os.environ.get("GITHUB_ACTIONS") == "true", "This socket smoke runs only in authorized CI")
        self.output = Path(args.output).resolve()
        require(not self.output.is_relative_to(ROOT), "Evidence must be outside the repository")
        self.output.mkdir(parents=True, exist_ok=False, mode=0o700)
        self.mcpdo = Path(args.mcpdo).resolve(strict=True)
        package = self.mcpdo.parents[3]
        require(self.mcpdo == package / "clients/mcpdo/build/mcp-bin.js", "Unexpected mcpdo binary layout")
        for relative, expected in PACKAGE_HASHES.items():
            require(digest((package / relative).read_bytes()) == expected, "Inspector pin differs: " + relative)
        manifest = json.loads((package / "package.json").read_text())
        require(manifest["name"] == "@modelcontextprotocol/inspector" and manifest["version"] == "2.18.0",
                "Wrong official package identity")
        self.node = shutil.which("node")
        require(self.node is not None, "Node is required")
        self.env = {k: v for k, v in os.environ.items() if k in ("PATH", "HOME", "TMPDIR", "LANG")}
        # The fixed stdio fixture has no OAuth flow. Use the official client's
        # memory store so this test never consults an existing OAuth secret file.
        self.env["MCP_INSPECTOR_SECRET_STORE"] = "memory"
        self.commands, self.outcomes, self.private_started = [], [], False
        self.fixture = fixture_module()
        self.config = self.output / "synthetic-mcp.json"
        write_json(self.config, {"mcpServers": {"synthetic-transport": {
            "command": sys.executable, "args": [str(FIXTURE), str(self.output / "wire.jsonl")], "cwd": str(ROOT)}}})
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
        require(re.fullmatch(r"[a-f0-9]{40}", head) is not None and head == os.environ.get("GITHUB_SHA"),
                "CI checkout is not the workflow candidate")
        if "CANDIDATE_SHA" in os.environ:
            require(head == os.environ["CANDIDATE_SHA"], "Candidate differs from checkout")
        write_json(self.output / "provenance.json", {
            "scope": "SYNTHETIC client transport only; no LeanCTX/kubectl/model/authorization",
            "candidateSha": head, "runId": os.environ.get("GITHUB_RUN_ID"),
            "runAttempt": os.environ.get("GITHUB_RUN_ATTEMPT"), "client": manifest["name"],
            "version": manifest["version"], "sourceCommit": SOURCE_COMMIT, "license": manifest["license"],
            "packageIntegrity": INTEGRITY,
            "tarballSha256": "5fbd86948895e66282d4ea685835ffcdbbce0ff8d4abdcc2e4c722fc66f66e6c",
            "packageHashesVerified": PACKAGE_HASHES,
            "node": {"path": self.node, "sha256": digest(Path(self.node).read_bytes()),
                     "version": subprocess.check_output([self.node, "--version"], text=True).strip()},
            "python": {"path": sys.executable, "version": sys.version,
                       "sha256": digest(Path(sys.executable).read_bytes())},
            "sources": {p.name: digest(p.read_bytes()) for p in (Path(__file__), FIXTURE)},
            "oauthSecretStore": "memory; synthetic stdio has no OAuth", "privateCredentialUmask": "0077",
            "credentialsInEvidence": False})

    def save_stream(self, label, stream, data):
        token = self.env.get("MCP_INSPECTOR_DAEMON_TOKEN")
        require(token is None or token.encode() not in data, "Client unexpectedly exposed its private token")
        suffix = ".stdout.json" if stream == "stdout" else ".stderr"
        (self.output / (label + suffix)).write_bytes(data)

    def call(self, label, *arguments):
        argv = [self.node, str(self.mcpdo), "--format", "json", *arguments]
        start = time.monotonic_ns()
        try:
            result = subprocess.run(argv, cwd=ROOT, env=self.env, stdin=subprocess.DEVNULL,
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30)
        except subprocess.TimeoutExpired as error:
            for stream in ("stdout", "stderr"):
                self.save_stream(label, stream, getattr(error, stream) or b"")
            self.commands.append({"label": label, "argv": argv, "status": "timeout", "timeoutSeconds": 30})
            raise RuntimeError("Synthetic client timeout: " + label) from None
        elapsed = (time.monotonic_ns() - start) / 1_000_000
        receipt = {"label": label, "argv": argv, "exitCode": result.returncode, "elapsedMs": elapsed}
        for stream in ("stdout", "stderr"):
            data = getattr(result, stream)
            self.save_stream(label, stream, data)
            receipt[stream] = {"bytes": len(data), "sha256": digest(data)}
        self.commands.append(receipt)
        require(result.returncode == 0, "Synthetic client failed; inspect " + label + ".stderr")
        value = json.loads(result.stdout)
        print(json.dumps({"label": label, "elapsedMs": elapsed, "result": value}), flush=True)
        return value

    def private(self):
        start = time.monotonic_ns()
        result = subprocess.run([self.node, str(self.mcpdo), "private"], cwd=ROOT, env=self.env,
                                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                timeout=10, check=True)
        for line in result.stdout.decode().splitlines():
            fields = shlex.split(line)
            require(len(fields) == 2 and fields[0] == "export", "Unexpected private export")
            key, value = fields[1].split("=", 1)
            require(key in PRIVATE_KEYS and key not in self.env, "Unexpected private environment key")
            self.env[key] = value
        require(PRIVATE_KEYS.issubset(self.env), "Incomplete private daemon binding")
        require(not Path(self.env["MCP_INSPECTOR_DAEMON_DIR"]).resolve().is_relative_to(self.output),
                "Private credentials must stay outside the evidence directory")
        self.private_started = True
        self.save_stream("private", "stderr", result.stderr)
        self.commands.append({"label": "private", "exitCode": result.returncode,
                              "elapsedMs": (time.monotonic_ns() - start) / 1_000_000,
                              "exports": sorted(PRIVATE_KEYS), "stdoutRetained": False})

    def execute(self):
        self.private()
        connection = self.call("connect", "--config", str(self.config), "connect", "synthetic-transport",
                               "--elicit", "form")
        require(not connection.get("pendingAuth"), "Synthetic stdio unexpectedly asked for sign-in")
        self.call("connection", "--connection", "synthetic-transport", "connections/show")
        self.call("tools-list", "--connection", "synthetic-transport", "tools/list")
        for label, fields in (("ack", ["decision:=ack"]), ("decline", ["--decline"]), ("cancel", ["--cancel"])):
            pending = self.call(label + "-pending", "--connection", "synthetic-transport", "tools/call",
                                "synthetic_ack", "label:=" + label)
            form = check_pending(pending, self.fixture)
            result = self.call(label + "-result", "elicitation/respond", form["elicitationId"], *fields)
            expected = {"synthetic": True, "label": label, "transportAcknowledged": label == "ack",
                        "receivedAction": "accept" if label == "ack" else label,
                        "commandsExecuted": 0, "authorizationGranted": False}
            require(result.get("structuredContent") == expected and result.get("isError") is False,
                    "Synthetic result has unexpected meaning")
            require(len(result.get("content", [])) == 1 and result["content"][0].get("type") == "text"
                    and json.loads(result["content"][0]["text"]) == expected, "Synthetic text/result mismatch")
            self.outcomes.append({"case": label, "pending": pending, "result": result})
        self.call("disconnect", "disconnect", "synthetic-transport")
        wire = [json.loads(line) for line in (self.output / "wire.jsonl").read_text().splitlines()]
        check_wire(wire)
        initializes = [r["message"] for r in wire if r["direction"] == "client_to_server"
                       and r["message"].get("method") == "initialize"]
        require(len(initializes) == 1, "Unexpected reconnect or missing initialize")
        require("form" in initializes[0]["params"]["capabilities"].get("elicitation", {}),
                "Official client did not advertise form support")
        write_json(self.output / "initial-client-info.json", initializes[0]["params"])
        initialized = [r["message"].get("result") for r in wire if r["direction"] == "server_to_client"
                       and r["message"].get("id") == initializes[0]["id"]]
        require(len(initialized) == 1 and initialized[0].get("serverInfo") == {
            "name": self.fixture.SERVER_NAME, "version": "1.0.0"}, "Unexpected initial server identity")
        write_json(self.output / "initial-server-info.json", initialized[0])

    def close(self):
        try:
            if self.private_started:
                self.call("daemon-stop", "daemon", "stop")
        finally:
            self.env.pop("MCP_INSPECTOR_DAEMON_TOKEN", None)
            write_json(self.output / "commands.json", self.commands)
            write_json(self.output / "outcomes.json", self.outcomes)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mcpdo", required=True, help="Verified Inspector 2.18.0 mcpdo binary or JS entrypoint")
    parser.add_argument("--output", required=True, help="New evidence directory outside the repository")
    args = parser.parse_args()
    os.umask(0o077)
    sys.dont_write_bytecode = True
    smoke = Smoke(args)
    failure = None
    try:
        smoke.execute()
    except Exception as error:
        failure = {"type": type(error).__name__, "message": str(error)}
        write_json(smoke.output / "failure.json", failure)
    finally:
        try:
            smoke.close()
        except Exception as error:
            failure = failure or {"type": type(error).__name__, "message": str(error)}
            write_json(smoke.output / "cleanup-failure.json", {"type": type(error).__name__, "message": str(error)})
    summary = {"schema": "hugr-lean/mcp-synthetic-client/1", "status": "FAIL" if failure else "PASS",
               "scope": "SYNTHETIC official-client transport; no real authorization or comparator",
               "plannedForms": 3, "completedForms": len(smoke.outcomes), "leanctxCalls": 0,
               "kubectlCalls": 0, "modelCalls": 0, "humanApprovals": 0, "policyChanges": 0,
               "retryAfterFailure": False, "K3": "BLOCKED", "activationAllowed": False}
    write_json(smoke.output / "summary.json", summary)
    write_json(smoke.output / "hashes.json", [{"path": p.name, "bytes": p.stat().st_size,
               "sha256": digest(p.read_bytes())} for p in sorted(smoke.output.iterdir()) if p.is_file()])
    print(json.dumps(summary, indent=2), flush=True)
    return 1 if failure else 0


if __name__ == "__main__":
    raise SystemExit(main())
