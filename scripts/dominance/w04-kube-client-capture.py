#!/usr/bin/env python3
"""W04 controlled real-client capture. No external cluster or production activation."""
import contextlib
import hashlib
import http.server
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import urllib.parse
import urllib.request

PINS = {
    "v1.32.2": "4f6a959dcc5b702135f8354cc7109b542a2933c46b808b248a214c1f69f817ea",
    "v1.37.0": "6129359f4e1f3848a5572ccb0b26cf28b8ca08cef38c95a765b2f64a2c961a2f",
}
RESOURCES = {
    "Deployment": ("apps/v1", "deployments", True),
    "ReplicaSet": ("apps/v1", "replicasets", True),
    "Service": ("v1", "services", True),
    "Node": ("v1", "nodes", False),
}
LIMIT = 100_000_000


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def get_client(version, expected, directory):
    url = f"https://dl.k8s.io/release/{version}/bin/linux/amd64/kubectl"
    with urllib.request.urlopen(url, timeout=60) as response:
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT or digest(data) != expected:
        raise ValueError("client binary identity mismatch")
    path = directory / ("kubectl-" + version)
    path.write_bytes(data)
    path.chmod(0o700)
    return path


class ControlledAPI:
    def __init__(self, kind, fixture):
        self.kind = kind
        self.fixture = fixture
        self.requests = []
        self.lock = threading.Lock()
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), self.handler())
        self.server.daemon_threads = True
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)

    def handler(self):
        api = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def respond(self, obj, status=200):
                data = json.dumps(obj, separators=(",", ":")).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                with contextlib.suppress(BrokenPipeError, ConnectionResetError):
                    self.wfile.write(data)

            def record(self):
                url = urllib.parse.urlsplit(self.path)
                entry = {"method": self.command, "path": url.path,
                         "query": url.query, "authorizationPresent": "Authorization" in self.headers}
                with api.lock:
                    api.requests.append(entry)
                return entry

            def reject(self):
                self.record()
                self.respond({"kind": "Status", "apiVersion": "v1", "status": "Failure",
                              "reason": "MethodNotAllowed", "code": 405}, 405)

            do_POST = do_PUT = do_PATCH = do_DELETE = reject

            def do_GET(self):
                entry = self.record()
                path = entry["path"].rstrip("/")
                if entry["authorizationPresent"]:
                    self.respond({"kind": "Status", "apiVersion": "v1", "status": "Failure",
                                  "reason": "Unauthorized", "code": 401}, 401)
                    return
                group_version, resource, _ = RESOURCES[api.kind]
                resource_path = ("/api/v1/" if group_version == "v1" else "/apis/apps/v1/") + resource
                if path == resource_path:
                    if urllib.parse.parse_qs(entry["query"]).get("continue"):
                        self.respond({"kind": "Status", "apiVersion": "v1", "status": "Failure",
                                      "reason": "BadRequest", "code": 400}, 400)
                        return
                    body = dict(api.fixture)
                    body["kind"] = api.kind + "List"
                    body["apiVersion"] = group_version
                    self.respond(body)
                elif path == "/api":
                    self.respond({"kind": "APIVersions", "apiVersion": "v1", "versions": ["v1"],
                                  "serverAddressByClientCIDRs": []})
                elif path == "/apis":
                    version = {"groupVersion": "apps/v1", "version": "v1"}
                    self.respond({"kind": "APIGroupList", "apiVersion": "v1", "groups": [
                        {"name": "apps", "versions": [version], "preferredVersion": version}]})
                elif path in ("/api/v1", "/apis/apps/v1"):
                    gv = "v1" if path == "/api/v1" else "apps/v1"
                    resources = [{"name": plural, "singularName": kind.lower(), "namespaced": ns,
                                  "kind": kind, "verbs": ["get", "list"]}
                                 for kind, (group, plural, ns) in RESOURCES.items() if group == gv]
                    self.respond({"kind": "APIResourceList", "apiVersion": "v1",
                                  "groupVersion": gv, "resources": resources})
                elif path == "/version":
                    self.respond({"major": "1", "minor": "32", "gitVersion": "v1.32.2-controlled"})
                else:
                    self.respond({"kind": "Status", "apiVersion": "v1", "status": "Failure",
                                  "reason": "NotFound", "code": 404}, 404)

        return Handler

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *_):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)

    @property
    def base(self):
        return f"http://127.0.0.1:{self.server.server_port}"


def capture_case(version, client, client_hash, entry, fixtures, output):
    kind = entry["kind"]
    group, resource, namespaced = RESOURCES[kind]
    case = {"version": version, "id": entry["id"], "kind": kind, "clientSha256": client_hash,
            "state": "ERROR", "invocations": 0}
    try:
        if entry["apiVersion"] != group:
            raise ValueError("fixture group mismatch")
        source = (fixtures / entry["file"]).read_bytes()
        if digest(source) != entry["sha256"]:
            raise ValueError("fixture digest mismatch")
        value = json.loads(source)
        if len(value["items"]) != entry["count"]:
            raise ValueError("fixture item count mismatch")
        with tempfile.TemporaryDirectory(prefix="lean-kube-client-") as root:
            root = Path(root)
            with ControlledAPI(kind, value) as api:
                config = root / "kubeconfig.json"
                write_json(config, {"apiVersion": "v1", "kind": "Config", "current-context": "fixture",
                                    "clusters": [{"name": "fixture", "cluster": {"server": api.base}}],
                                    "users": [{"name": "fixture", "user": {}}],
                                    "contexts": [{"name": "fixture", "context": {
                                        "cluster": "fixture", "user": "fixture"}}]})
                argv = [str(client), "--cache-dir", str(root / "cache"), "--request-timeout=15s",
                        "get", resource]
                if namespaced:
                    argv.append("--all-namespaces")
                argv += ["-o", "json", "--chunk-size=0"]
                env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "HOME": str(root),
                       "KUBECONFIG": str(config), "LANG": "C", "LC_ALL": "C", "TZ": "UTC",
                       "NO_PROXY": "127.0.0.1,localhost"}
                case["argv"] = argv
                case["invocations"] = 1
                completed = subprocess.run(argv, env=env, cwd=root, stdin=subprocess.DEVNULL,
                                           capture_output=True, timeout=45, check=False)
                journal = list(api.requests)
        stem = version + "-" + entry["id"]
        stdout, stderr = stem + ".stdout.json", stem + ".stderr.txt"
        (output / stdout).write_bytes(completed.stdout)
        (output / stderr).write_bytes(completed.stderr)
        write_json(output / (stem + ".requests.json"), journal)
        expected_path = ("/api/v1/" if group == "v1" else "/apis/apps/v1/") + resource
        gets = [r for r in journal if r["path"] == expected_path and r["method"] == "GET"]
        case.update({"exit": completed.returncode, "stdout": stdout, "stderr": stderr,
                     "stdoutSha256": digest(completed.stdout), "stderrSha256": digest(completed.stderr),
                     "resourceGets": len(gets), "requests": journal})
        if completed.returncode != 0 or completed.stderr or len(gets) != 1:
            raise ValueError("native client exit/stderr/resource GET gate failed")
        if any(r["authorizationPresent"] or r["method"] != "GET" for r in journal):
            raise ValueError("unexpected authorization or non-GET")
        observed = json.loads(completed.stdout)
        if observed.get("kind") != "List" or observed.get("apiVersion") != "v1" or observed.get("items") != value["items"]:
            raise ValueError("captured resource identity/spec/status differs")
        case["state"] = "CAPTURED"
    except Exception as error:
        case["error"] = str(error)
    return case


def main():
    fixtures, output, binaries = [Path(p).resolve() for p in sys.argv[1:]]
    output.mkdir(parents=True, exist_ok=True)
    binaries.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((fixtures / "fixtures.json").read_text(encoding="utf-8"))
    if manifest["schema"] != "hugr-lean/dominance/w04-client-fixtures/1" or len(manifest["entries"]) != 8:
        raise ValueError("invalid fixture manifest")
    cases = []
    for version, pin in PINS.items():
        try:
            client = get_client(version, pin, binaries)
        except Exception as e:
            for entry in manifest["entries"]:
                cases.append({"version": version, "id": entry["id"], "kind": entry["kind"],
                              "state": "CLIENT_ERROR", "error": str(e), "invocations": 0})
            continue
        for entry in manifest["entries"]:
            cases.append(capture_case(version, client, pin, entry, fixtures, output))
    errors = sum(c["state"] != "CAPTURED" for c in cases)
    write_json(output / "captures.json", {"schema": "hugr-lean/dominance/w04-client-captures/1",
                                          "scope": "actual client, controlled loopback API", "cases": cases})
    print(json.dumps({"captures": len(cases), "errors": errors,
                      "dispositions": [{k: c.get(k) for k in ("version", "id", "state", "error")} for c in cases]}))
    return int(errors != 0 or len(cases) != 16)


if __name__ == "__main__":
    raise SystemExit(main())
