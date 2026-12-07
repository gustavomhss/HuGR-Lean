#!/usr/bin/env python3
"""Controlled local API for real-client/process proofs, never a real cluster.

Ready-file and /_proof endpoints are the public test interface. Every Kubernetes
request is journaled before answering; Authorization values are never retained.
Cold caches and identical scenarios are the caller's responsibility.
"""
import argparse
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib
import json
import os
from pathlib import Path
import re
import signal
import sys
import threading
import urllib.parse

sys.dont_write_bytecode = True
fixtures = importlib.import_module("kubectl-native-fixtures")


class API:
    def __init__(self, directory, output):
        self.manifest = fixtures.verify(directory)
        self.bodies = {case: (directory / f"{case}.json").read_bytes() for case in ("cart", "dispatch")}
        self.output = output
        self.lock = threading.Lock()
        self.release = threading.Event()
        self.waiting = threading.Event()
        self.blocked = threading.Event()
        self.sequence = 0
        self.requests = []
        self.case, self.mode, self.hold = "cart", "success", False
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), self.handler())
        self.server.daemon_threads = True

    def configure(self, value):
        assert value["case"] in self.bodies
        assert value.get("mode", "success") in ("success", "warning", "forbidden", "partial")
        assert isinstance(value.get("hold", False), bool)
        assert not self.blocked.is_set(), "prior request is still blocked"
        with self.lock:
            self.sequence += 1
            self.case, self.mode, self.hold = value["case"], value.get("mode", "success"), value.get("hold", False)
            self.requests = []
            self.release.clear()
            self.waiting.clear()
            fixtures.write_json(self.output / f"scenario-{self.sequence}.json", {
                "case": self.case, "mode": self.mode, "hold": self.hold,
                "fixtureSha256": fixtures.digest(self.bodies[self.case])})
        return {"sequence": self.sequence}

    def snapshot(self):
        with self.lock:
            return {"sequence": self.sequence, "case": self.case, "mode": self.mode,
                    "waiting": self.waiting.is_set(), "blocked": self.blocked.is_set(), "released": self.release.is_set(),
                    "requests": list(self.requests)}

    def log(self, handler):
        parsed = urllib.parse.urlsplit(handler.path)
        record = {"method": handler.command, "path": parsed.path, "query": parsed.query,
                  "headers": {"accept": handler.headers.get("Accept"),
                              "userAgent": handler.headers.get("User-Agent"),
                              "authorizationPresent": "Authorization" in handler.headers}}
        with self.lock:
            self.requests.append(record)
            # Append and fsync before answering. Never retain the full headers.
            with (self.output / f"requests-{self.sequence}.jsonl").open("a") as stream:
                stream.write(json.dumps(record, sort_keys=True) + "\n")
                stream.flush()
                os.fsync(stream.fileno())

    def handler(self):
        api = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def respond(self, value, status=200, warning=False, partial=False):
                body = value if isinstance(value, bytes) else json.dumps(value).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                if warning:
                    self.send_header("Warning", '299 - "controlled native client warning"')
                self.end_headers()
                with contextlib.suppress(BrokenPipeError, ConnectionResetError):
                    self.wfile.write(body[:len(body) // 2] if partial else body)
                    self.wfile.flush()
                if partial:
                    self.close_connection = True

            def do_POST(self):
                if not self.path.startswith("/_proof/"):
                    self.unsupported()
                    return
                length = int(self.headers.get("Content-Length", "0"))
                assert 0 <= length <= 4096
                value = json.loads(self.rfile.read(length) or b"{}")
                if self.path == "/_proof/configure":
                    self.respond(api.configure(value))
                elif self.path == "/_proof/release":
                    api.release.set()
                    self.respond({"released": True})
                elif self.path == "/_proof/stop":
                    api.release.set()
                    self.respond({"stopped": True})
                    threading.Thread(target=api.server.shutdown, daemon=True).start()
                else:
                    self.respond({"error": "unknown control"}, 404)

            def unsupported(self):
                api.log(self)
                self.respond({"error": "unsupported controlled API method"}, 405)

            def __getattr__(self, name):
                # BaseHTTPRequestHandler otherwise returns 501 without a journal
                # entry. Include every syntactically valid HTTP method, even an
                # unknown one, before refusing it.
                if name.startswith("do_"):
                    return self.unsupported
                raise AttributeError(name)

            def do_GET(self):
                if self.path in ("/_proof/journal", "/_proof/state"):
                    self.respond(api.snapshot())
                    return
                api.log(self)
                path = urllib.parse.urlsplit(self.path).path.rstrip("/")
                if path == "/api":
                    self.respond({"kind": "APIVersions", "apiVersion": "v1", "versions": ["v1"],
                                  "serverAddressByClientCIDRs": []})
                elif path == "/apis":
                    self.respond({"kind": "APIGroupList", "apiVersion": "v1", "groups": []})
                elif path == "/api/v1":
                    self.respond({"kind": "APIResourceList", "apiVersion": "v1", "groupVersion": "v1",
                                  "resources": [{"name": "pods", "singularName": "pod", "namespaced": True,
                                                 "kind": "Pod", "verbs": ["get", "list", "watch"], "shortNames": ["po"]}]})
                elif re.fullmatch(r"/api/v1/namespaces/[a-z0-9-]+/pods", path):
                    api.waiting.set()
                    if api.hold:
                        api.blocked.set()
                        try:
                            if not api.release.wait(25):
                                self.respond({"error": "proof controller did not release the response"}, 503)
                                return
                        finally:
                            api.blocked.clear()
                    if api.mode == "forbidden":
                        self.respond({"kind": "Status", "apiVersion": "v1", "status": "Failure",
                                      "reason": "Forbidden", "message": "controlled API denial", "code": 403}, 403)
                    else:
                        # These historical captures use kind=List, the kubectl client
                        # output shape. The wire API uses PodList; only that envelope
                        # changes, and the fixture's complete items remain intact.
                        value = json.loads(api.bodies[api.case])
                        value["kind"], value["apiVersion"] = "PodList", "v1"
                        self.respond(value, warning=api.mode == "warning", partial=api.mode == "partial")
                elif path == "/version":
                    self.respond({"major": "1", "minor": "37", "gitVersion": "v1.37.0-controlled-api"})
                else:
                    self.respond({"kind": "Status", "apiVersion": "v1", "status": "Failure",
                                  "reason": "NotFound", "message": "unsupported controlled API path", "code": 404}, 404)

        return Handler

    def start(self, ready):
        base = f"http://127.0.0.1:{self.server.server_port}"
        kubeconfig = self.output / "kubeconfig.json"
        fixtures.write_json(kubeconfig, {"apiVersion": "v1", "kind": "Config", "current-context": "proof",
            "clusters": [{"name": "proof", "cluster": {"server": base}}], "users": [{"name": "proof", "user": {}}],
            "contexts": [{"name": "proof", "context": {"cluster": "proof", "user": "proof"}}]})
        receipt = {"schema": "hugr-lean/kubectl-native-controlled-api/1", "baseURL": base,
                   "kubeconfig": str(kubeconfig.resolve()), "pid": os.getpid(),
                   "fixtureManifestSha256": fixtures.digest(json.dumps(self.manifest, sort_keys=True).encode()),
                   "scope": "controlled local API and real client; not a real cluster or new holdout"}
        fixtures.write_json(ready, receipt)
        return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fixtures", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--ready", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    api = API(args.fixtures, args.output)
    api.start(args.ready)
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=api.server.shutdown, daemon=True).start())
    try:
        api.server.serve_forever(poll_interval=0.05)
    finally:
        api.release.set()
        api.server.server_close()
        fixtures.write_json(args.output / "closed.json", api.snapshot())


if __name__ == "__main__":
    main()
