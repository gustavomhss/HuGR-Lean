#!/usr/bin/env python3
"""Bounded CI controller for the unchanged official Inspector 2.18.0 client.

Preparing this module does not execute LeanCTX. It has no mailbox reader,
automatic answer, policy-setting command or human-identity assertion. A caller
must display the actual pending form and obtain the person's explicit response
before calling respond(); this module cannot authenticate that human origin.

Inspector source: modelcontextprotocol/inspector@20660ba5501e9a2637f46301782fdb4c595cad7e
(MIT), clients/mcpdo and core/config. requestTimeout is a per-server Inspector
configuration field, not response metadata. In this release mcpdo does not pass
that setting to InspectorClient's timeout option: legacy requests retain the
SDK's 60-second default. The configured 130 seconds are NOT an effective-timeout
claim. The conservative reply window is 55 seconds from the tool call; neither
it nor the 120-second respond subprocess extends the original RPC's lifetime.
No client name is spoofed. Always use try/finally to call close().
Only one form may be answered per tool call; a second form is retained and refused.
"""
import copy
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
PIN_FILE = ROOT / "scripts/kubectl-pods-mcp-client-smoke.py"
spec = importlib.util.spec_from_file_location("kubectl_mcp_client_pins", PIN_FILE)
pins = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pins)
PRIVATE_KEYS = {"MCP_INSPECTOR_DAEMON_DIR", "MCP_INSPECTOR_DAEMON_TOKEN"}
SAFE_PENDING_WINDOW_SECONDS = 55


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def text(value, label):
    require(isinstance(value, str) and bool(value) and "\0" not in value, "Invalid " + label)
    value.encode("utf-8", errors="strict")
    return value


def safe_environment(path, kubeconfig=None, ambient=None):
    """Select, never merge, environment values. HOME retains its original value."""
    ambient = os.environ if ambient is None else ambient
    result = {k: v for k, v in ambient.items() if k in ("HOME", "TMPDIR", "LANG", "LC_ALL")}
    result["PATH"] = text(path, "PATH")
    if kubeconfig is not None:
        result["KUBECONFIG"] = text(str(kubeconfig), "KUBECONFIG")
    result["MCP_INSPECTOR_SECRET_STORE"] = "memory"
    return result


def pending_form(value, name, tool):
    """Return an unchanged deep copy of the complete official parked payload."""
    require(isinstance(value, dict) and set(value) == {"elicitationPending"}, "Expected one parked response")
    form = value["elicitationPending"]
    require(isinstance(form, dict) and form.get("connection") == name and form.get("method") == "tools/call"
            and form.get("toolName") == tool and form.get("mode") == "form", "Unexpected elicitation origin")
    text(form.get("elicitationId"), "elicitation id")
    text(form.get("message"), "elicitation message")
    require(isinstance(form.get("requestedSchema"), dict), "Missing actual form schema")
    require(type(form.get("expiresAt")) is int and form["expiresAt"] > 0, "Missing client expiry")
    return copy.deepcopy(form)


def response_arguments(form, elicitation_id, decision):
    """Translate one explicit choice; there is deliberately no default answer."""
    require(isinstance(form, dict) and elicitation_id == form.get("elicitationId"), "No matching pending request")
    require(decision in ("once", "decline", "cancel"), "Only once, decline or cancel are supported")
    if decision != "once":
        return ["elicitation/respond", elicitation_id, "--" + decision]
    schema = form["requestedSchema"]
    require(isinstance(schema.get("properties"), dict), "Missing actual form properties")
    field = schema.get("properties", {}).get("decision", {})
    require(isinstance(field, dict), "Invalid actual decision field")
    choices = field.get("enum", [])
    if not choices:
        alternatives = field.get("oneOf", [])
        require(isinstance(alternatives, list), "Invalid actual decision choices")
        choices = [entry.get("const") for entry in alternatives if isinstance(entry, dict)]
    required = schema.get("required", [])
    require(isinstance(choices, list) and isinstance(required, list) and field.get("type") == "string"
            and "decision" in required and "once" in choices,
            "The actual form does not offer an explicit once decision")
    return ["elicitation/respond", elicitation_id, json.dumps({"decision": "once"}, separators=(",", ":"))]


class OfficialMcpClient:
    def __init__(self, mcpdo, output, *, name, command, args=(), cwd, path, kubeconfig=None,
                 request_timeout_ms=130000):
        require(re.fullmatch(r"[A-Za-z0-9_.-]+", name or "") is not None, "Invalid local connection name")
        require(type(request_timeout_ms) is int and request_timeout_ms in (120000, 130000), "Invalid request timeout")
        self.name, self.request_timeout_ms = name, request_timeout_ms
        self.cwd = Path(cwd).resolve(strict=True)
        self.command = Path(command).resolve(strict=True)
        require(self.cwd.is_dir() and self.command.is_file() and os.access(self.command, os.X_OK),
                "Server requires a real cwd and executable")
        require(isinstance(args, (list, tuple)), "Server args must be a list or tuple")
        self.args = [text(arg, "server argument") for arg in args]
        self.output = Path(output).resolve()
        require(not self.output.is_relative_to(ROOT), "MCP evidence must stay outside the repository")
        self.mcpdo = Path(mcpdo).resolve(strict=True)
        package = self.mcpdo.parents[3]
        require(self.mcpdo == package / "clients/mcpdo/build/mcp-bin.js", "Unexpected official client layout")
        for relative, expected in pins.PACKAGE_HASHES.items():
            require(digest((package / relative).read_bytes()) == expected, "Inspector pin differs: " + relative)
        self._env = safe_environment(path, kubeconfig)
        self.node = shutil.which("node", path=path)
        require(self.node is not None, "Node is required on the supplied PATH")
        self.output.mkdir(parents=True, exist_ok=False, mode=0o700)
        self._pending, self._pending_deadline, self._pending_tool = None, None, None
        self._pending_raw, self._last_stdout = None, None
        self._private_started = self._connected = self._failed = self._closed = False
        self._counter, self._commands = 0, []
        self.config = self.output / "server-config.json"
        server_env = {"PATH": path}
        if kubeconfig is not None:
            server_env["KUBECONFIG"] = str(kubeconfig)
        self._json(self.config, {"mcpServers": {name: {
            "command": str(self.command), "args": self.args, "cwd": str(self.cwd), "env": server_env,
            "requestTimeout": request_timeout_ms, "connectionTimeout": 15000, "elicitCapability": "form"}}})
        self._provenance = {"client": "@modelcontextprotocol/inspector", "version": "2.18.0",
            "sourceCommit": pins.SOURCE_COMMIT, "packageIntegrity": pins.INTEGRITY,
            "packageHashesVerified": pins.PACKAGE_HASHES, "clientIdentityOverride": False,
            "configuredRequestTimeoutMs": request_timeout_ms, "requestTimeoutConfigurationHonored": False,
            "legacyRequestTimeoutMsFromSource": 60000, "timeoutEvidence": "static; not a runtime measurement",
            "safePendingWindowSeconds": SAFE_PENDING_WINDOW_SECONDS, "serverElicitationLimitSeconds": 110,
            "node": {"path": self.node, "sha256": digest(Path(self.node).read_bytes())},
            "python": {"path": sys.executable, "version": sys.version,
                       "sha256": digest(Path(sys.executable).read_bytes())},
            "server": {"path": str(self.command), "sha256": digest(self.command.read_bytes()), "args": self.args},
            "sourceHashes": {p.name: digest(p.read_bytes()) for p in (Path(__file__), PIN_FILE)},
            "serverConfigSha256": digest(self.config.read_bytes()),
            "environmentKeys": sorted(self._env), "homeRelocated": False,
            "humanOriginAuthenticatedByModule": False, "credentialsInArtifacts": False}
        self._json(self.output / "client-provenance.json", self._provenance)

    @property
    def pending(self):
        return copy.deepcopy(self._pending)

    @property
    def pending_raw(self):
        return self._pending_raw

    @property
    def pending_deadline(self):
        return self._pending_deadline

    def _safe(self, data):
        token = self._env.get("MCP_INSPECTOR_DAEMON_TOKEN")
        require(token is None or token.encode() not in data, "Private client credential cannot enter an artifact")
        return data

    def _write(self, path, data):
        self._safe(data)
        with path.open("xb") as stream:
            os.chmod(path, 0o600)
            stream.write(data)

    def _json(self, path, value):
        self._write(path, (json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode())

    def _record(self, value):
        data = self._safe((json.dumps(value, ensure_ascii=False) + "\n").encode())
        self._commands.append(value)
        path = self.output / "commands.jsonl"
        with path.open("ab") as stream:
            os.chmod(path, 0o600)
            stream.write(data)

    def _invoke(self, label, arguments, timeout=30, cleanup=False):
        require(not self._closed and (cleanup or not self._failed), "Client is closed or failed; no retry")
        self._counter += 1
        label = f"{self._counter:03d}-" + label
        argv = [self.node, str(self.mcpdo), "--format", "json", *arguments]
        self._safe(json.dumps(argv, ensure_ascii=False).encode())
        start = time.monotonic_ns()
        try:
            result = subprocess.run(argv, cwd=self.cwd, env=self._env, stdin=subprocess.DEVNULL,
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout)
        except subprocess.TimeoutExpired as error:
            self._failed = True
            self._write(self.output / (label + ".stdout.json"), error.stdout or b"")
            self._write(self.output / (label + ".stderr"), error.stderr or b"")
            self._record({"label": label, "argv": argv, "status": "timeout", "timeoutSeconds": timeout,
                          "elapsedMs": (time.monotonic_ns() - start) / 1_000_000,
                          "stdoutSha256": digest(error.stdout or b""), "stderrSha256": digest(error.stderr or b"")})
            raise RuntimeError("MCP client timeout; request is not retried") from None
        except OSError:
            self._failed = True
            self._record({"label": label, "argv": argv, "status": "spawn-failed",
                          "elapsedMs": (time.monotonic_ns() - start) / 1_000_000})
            raise RuntimeError("MCP client could not start; request is not retried") from None
        receipt = {"label": label, "argv": argv, "exitCode": result.returncode,
                   "elapsedMs": (time.monotonic_ns() - start) / 1_000_000}
        for stream in ("stdout", "stderr"):
            data = getattr(result, stream)
            suffix = ".stdout.json" if stream == "stdout" else ".stderr"
            self._write(self.output / (label + suffix), data)
            receipt[stream] = {"bytes": len(data), "sha256": digest(data)}
        self._record(receipt)
        self._last_stdout = result.stdout
        if result.returncode:
            self._failed = True
            raise RuntimeError("MCP client failed; inspect " + label + ".stderr")
        try:
            return json.loads(result.stdout)
        except (ValueError, UnicodeError):
            self._failed = True
            raise RuntimeError("Official client returned invalid JSON; retained without retry") from None

    def _private(self):
        require(os.environ.get("GITHUB_ACTIONS") == "true", "This prepared MCP controller runs only in authorized CI")
        require(not self._private_started, "A private client is already started")
        argv = [self.node, "--version"]
        start = time.monotonic_ns()
        runtime = subprocess.run(argv, cwd=self.cwd, env=self._env, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=5)
        self._write(self.output / "node-version.stdout", runtime.stdout)
        self._write(self.output / "node-version.stderr", runtime.stderr)
        self._record({"label": "node-version", "argv": argv, "exitCode": runtime.returncode,
                      "elapsedMs": (time.monotonic_ns() - start) / 1_000_000})
        match = re.fullmatch(rb"v(\d+)\.(\d+)\.(\d+)\s*", runtime.stdout)
        require(runtime.returncode == 0 and match is not None, "Cannot identify Node runtime")
        version = tuple(map(int, match.groups()))
        require(version >= (26, 12, 1) or version[0] == 24 and version >= (24, 22, 1)
                or version[0] == 22 and version >= (22, 23, 4), "Node does not meet official client engines")
        start = time.monotonic_ns()
        argv = [self.node, str(self.mcpdo), "private"]
        result = subprocess.run(argv, cwd=self.cwd, env=self._env,
                                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)
        require(result.returncode == 0, "Official private-client setup failed")
        for line in result.stdout.decode().splitlines():
            fields = shlex.split(line)
            require(len(fields) == 2 and fields[0] == "export", "Unexpected private-client export")
            key, value = fields[1].split("=", 1)
            require(key in PRIVATE_KEYS and key not in self._env and bool(value), "Unexpected private-client environment")
            self._env[key] = value
        require(PRIVATE_KEYS.issubset(self._env), "Incomplete private client")
        require(not Path(self._env["MCP_INSPECTOR_DAEMON_DIR"]).resolve().is_relative_to(self.output),
                "Private credentials must stay outside the artifact")
        self._private_started = True
        self._write(self.output / "private.stderr", result.stderr)
        self._record({"label": "private", "argv": argv, "exitCode": result.returncode, "stdoutRetained": False,
                      "exports": sorted(PRIVATE_KEYS), "elapsedMs": (time.monotonic_ns() - start) / 1_000_000})

    def connect(self):
        require(not self._closed and not self._failed and not self._connected, "Connection is not fresh")
        self._private()
        result = self._invoke("connect", ["--config", str(self.config), "connect", self.name, "--elicit", "form"])
        require(isinstance(result, dict) and not result.get("pendingAuth"), "Stdio connection unexpectedly needs sign-in")
        self._connected = True
        return self._invoke("connection", ["--connection", self.name, "connections/show"])

    def tools_list(self):
        require(self._connected and self._pending is None, "Client is not ready for another request")
        return self._invoke("tools-list", ["--connection", self.name, "tools/list"])

    def _capture_pending(self, result, tool, started):
        if isinstance(result, dict) and "elicitationPending" in result:
            try:
                require(started is not None, "Second elicitation refused; original response retained without another answer")
                self._pending = pending_form(result, self.name, tool)
            except ValueError:
                self._failed = True
                raise
            self._pending_raw = self._last_stdout
            self._pending_tool = tool
            client_remaining = (self._pending["expiresAt"] - time.time() * 1000) / 1000
            self._pending_deadline = min(started + SAFE_PENDING_WINDOW_SECONDS,
                                         time.monotonic() + client_remaining)
        elif isinstance(result, dict) and result.get("isError") is True:
            self._failed = True
        return result

    def call(self, tool, arguments):
        require(self._connected and self._pending is None, "Client is not ready for a tool call")
        text(tool, "tool name")
        require(isinstance(arguments, dict), "Tool arguments must be an object")
        started = time.monotonic()
        result = self._invoke("tool-call", ["--connection", self.name, "tools/call", tool,
                              json.dumps(arguments, ensure_ascii=False, separators=(",", ":"), allow_nan=False)])
        return self._capture_pending(result, tool, started)

    def respond(self, elicitation_id, decision):
        require(self._pending is not None, "There is no pending form")
        arguments = response_arguments(self._pending, elicitation_id, decision)
        require(time.monotonic() < self._pending_deadline, "Pending form expired; no response is sent")
        tool = self._pending_tool
        self._pending = self._pending_deadline = self._pending_tool = None
        self._pending_raw = None
        # Consume before sending: a failed or uncertain delivery must not repeat.
        result = self._invoke("respond", arguments, timeout=120)
        return self._capture_pending(result, tool, None)

    def disconnect(self):
        if self._connected and not self._closed:
            self._connected = False
            return self._invoke("disconnect", ["disconnect", self.name], cleanup=True)

    def close(self):
        if self._closed:
            return
        try:
            try:
                self.disconnect()
            finally:
                if self._private_started:
                    self._invoke("daemon-stop", ["daemon", "stop"], cleanup=True)
        finally:
            self._pending = self._pending_deadline = self._pending_tool = None
            self._pending_raw = None
            self._env.pop("MCP_INSPECTOR_DAEMON_TOKEN", None)
            self._closed = True

