"""Pinned real client against a controlled API: process/argv/requests, not a cluster."""
import datetime
import importlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import threading
import time

common = importlib.import_module("kubectl-native-common")
cases = importlib.import_module("kubectl-native-cases")
fixtures = importlib.import_module("kubectl-native-fixtures")
api_module = importlib.import_module("kubectl-native-api")

# The pinned client's klog header uses current local time and a seven-column
# PID field: kubernetes/kubernetes@v1.32.2, vendor/k8s.io/klog/v2/internal/buffer/buffer.go.
# TZ=UTC is fixed by the isolated environment. Never rewrite either raw record.
PARTIAL_HEADER = re.compile(rb"\AE(?P<stamp>[0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{6}) "
                            rb"(?P<pid>[ 0-9]{7}) request\.go:[0-9]+\] "
                            rb'(?:Unexpected error when reading response body: unexpected EOF|'
                            rb'"Unexpected error when reading response body" err="unexpected EOF")\n')


def partial_fields(raw, receipt):
    match = PARTIAL_HEADER.match(raw)
    assert match is not None, "partial error header is outside the observed native format"
    assert len(re.findall(rb"(?m)^[IWEF][0-9]{4} ", raw)) == 1, "additional native log header"
    pid = receipt["process"]["pid"]
    assert type(pid) is int and 0 < pid < 10_000_000
    assert match["pid"] == f"{pid:7d}".encode(), "partial error PID is not the observed producer"
    window = receipt["observationWindow"]
    start, finish = window["startedAtUnixUs"], window["finishedAtUnixUs"]
    assert window["timezone"] == "UTC" and type(start) is int and type(finish) is int
    assert 0 <= finish - start <= 60_000_000, "invalid native observation window"
    utc = datetime.timezone.utc
    years = {datetime.datetime.fromtimestamp(value // 1_000_000, utc).year for value in (start, finish)}
    valid = []
    for year in years:
        try:
            moment = datetime.datetime.strptime(str(year) + match["stamp"].decode(), "%Y%m%d %H:%M:%S.%f").replace(tzinfo=utc)
        except ValueError:
            continue
        delta = moment - datetime.datetime(1970, 1, 1, tzinfo=utc)
        micros = (delta.days * 86400 + delta.seconds) * 1_000_000 + delta.microseconds
        if start <= micros <= finish:
            valid.append(micros)
    assert len(valid) == 1, "partial error timestamp is not uniquely inside its invocation"
    fields = {name: {"start": match.start(name), "end": match.end(name), "rawHex": match[name].hex()}
              for name in ("stamp", "pid")}
    stable = (raw[:match.start("stamp")], raw[match.end("stamp"):match.start("pid")], raw[match.end("pid"):])
    return stable, {"fields": fields, "pid": pid, "timestampUnixUs": valid[0], "observationWindow": window}


def compare_native_output(old, new, original, visible):
    assert old["mode"] == new["mode"], "native error comparison modes differ"
    if old["mode"] != "partial" or not (PARTIAL_HEADER.match(original) or PARTIAL_HEADER.match(visible)):
        assert original == visible, (old["id"], "native error/warning bytes changed")
        return {"kind": "byte-exact", "rawBytesEqual": True}
    assert new["mode"] == "partial" and old["status"] == new["status"] != 0
    before, fields_before = partial_fields(original, old)
    after, fields_after = partial_fields(visible, new)
    assert before == after, "partial native output changed outside its bound timestamp/PID fields"
    return {"kind": "native-error-with-invocation-bound-fields", "rawBytesEqual": original == visible,
            "allOtherBytesEqual": True, "before": fields_before, "after": fields_after,
            "beforeSha256": common.sha(original), "afterSha256": common.sha(visible),
            "limit": "live reruns have distinct timestamp/PID fields; deterministic replay separately checks exact bytes"}


def request_set(journal):
    # Discovery can run concurrently. Preserve its observed order in the receipt,
    # and compare full records as a multiset (including every duplicate request).
    return sorted(json.dumps(row, sort_keys=True) for row in journal["requests"])


def observed(terminal, api, kubectl, command, case, mode, env):
    common.cold_cache(env)
    api.configure({"case": case, "mode": mode, "hold": True})
    identity, failures = [], []
    args = shlex.split(command)[1:]

    def observer():
        try:
            assert api.waiting.wait(20), "client did not request a PodList"
            identity.append(common.process_snapshot(terminal.pid, kubectl, args))
        except BaseException as error:
            failures.append(error)
        finally:
            api.release.set()

    worker = threading.Thread(target=observer)
    worker.start()
    started = time.time_ns() // 1000
    try:
        visible, status = terminal.command(command)
    finally:
        finished = time.time_ns() // 1000
        api.release.set()
        worker.join(timeout=25)
    assert not worker.is_alive(), "process observation did not settle"
    if failures:
        raise failures[0]
    assert len(identity) == 1
    journal = api.snapshot()
    pod_path = f"/api/v1/namespaces/{case}/pods"
    assert any(request["path"] == pod_path for request in journal["requests"])
    assert all(request["method"] == "GET" and request["path"] in ("/api", "/apis", "/api/v1", pod_path)
               for request in journal["requests"]), "unexpected controlled API query"
    return visible, status, identity[0], journal, {"startedAtUnixUs": started, "finishedAtUnixUs": finished, "timezone": "UTC"}


def terminal_pass(lean, env, api, kubectl, directory, active):
    rows = {}
    matrix = [("cart-" + key, "cart", "success", command, True) for key, command in cases.positive("cart")]
    matrix.append(("dispatch-short", "dispatch", "success", cases.positive("dispatch")[0][1], True))
    matrix.extend((mode, "cart", mode, cases.positive("cart")[0][1], False) for mode in ("warning", "forbidden", "partial"))
    with common.Session(env["SHELL"], env) as terminal:
        for key, case, mode, command, reduce in matrix:
            area = directory / key
            area.mkdir(parents=True)
            visible, status, identity, journal, window = observed(terminal, api, kubectl, command, case, mode, env)
            receipt = {"id": key, "case": case, "mode": mode, "command": command, "status": status,
                       "active": active, "reduce": reduce, "cache": "cold", "process": identity,
                       "visible": common.record(area / "terminal.bin", visible), "api": journal, "observationWindow": window}
            common.save(area / "receipt.json", receipt)
            rows[key] = receipt
    with common.Session(env["SHELL"], env, onlcr=True) as terminal:
        area = directory / "cart-onlcr"
        area.mkdir()
        command = cases.positive("cart")[0][1]
        visible, status, identity, journal, window = observed(terminal, api, kubectl, command, "cart", "success", env)
        rows["cart-onlcr"] = {"id": "cart-onlcr", "case": "cart", "mode": "success", "command": command,
            "status": status, "active": active, "reduce": True, "cache": "cold", "process": identity,
            "visible": common.record(area / "terminal.bin", visible), "api": journal, "transport": "OPOST+ONLCR",
            "observationWindow": window}
        common.save(area / "receipt.json", rows["cart-onlcr"])
    return rows


def native_streams(env, api, shell, directory):
    rows = {}
    for case in ("cart", "dispatch"):
        for route in ("direct", "pipe", "redirect"):
            area = directory / f"{case}-{route}"
            area.mkdir(parents=True)
            ordinary = cases.positive(case)[0][1]
            command = ordinary if route == "direct" else ordinary + (" | cat" if route == "pipe" else " > " + shlex.quote(str(area / "redirect.bin")))
            api.configure({"case": case, "mode": "success", "hold": False})
            common.cold_cache(env)
            result = common.run([shell, "-lc", command], env)
            out = (area / "redirect.bin").read_bytes() if route == "redirect" else result.stdout
            assert result.returncode == 0 and not result.stderr
            rows[f"{case}-{route}"] = {"status": result.returncode, "command": command,
                "stdout": common.record(area / "stdout.bin", out),
                "stderr": common.record(area / "stderr.bin", result.stderr), "api": api.snapshot()}
            common.save(area / "receipt.json", rows[f"{case}-{route}"])
    return rows


def host_input(lean, env, directory, api_receipt, opencode, dependencies, candidate):
    source = directory / "activated-environment.json"
    common.save(source, env)
    config = {"schema": "hugr-lean/kubectl-native-host-input/1", "lean": str(lean), "opencode": str(opencode),
              "dependencies": str(dependencies), "output": str(directory / "host"), "isolatedRoot": str(directory),
              "environment": env, "environmentSource": {"path": str(source), "sha256": common.sha(source.read_bytes())},
              "candidateSha": candidate, "apiBaseURL": api_receipt["baseURL"], "onActivations": 1,
              "cases": [{"id": case, "case": case, "command": cases.positive(case)[0][1],
                         "originalFile": str(directory / "streams-before" / f"{case}-direct" / "stdout.bin")}
                        for case in ("cart", "dispatch")]}
    common.save(directory / "host-input.json", config)
    return config


def prove(lean, kubectl, fixture_dir, shell, directory, opencode=None, dependencies=None, candidate=None):
    manifest = fixtures.verify(fixture_dir)
    client_sha = common.sha(kubectl.read_bytes())
    assert client_sha == fixtures.PINS[manifest["clientVersion"]]["kubectl"], "native client pin differs"
    native = directory / "native"
    native.mkdir(parents=True)
    (native / "kubectl").symlink_to(kubectl)
    if opencode:
        (native / "opencode").symlink_to(opencode)
    env = common.environment(directory, shell, native)
    api_directory = directory / "api"
    api_directory.mkdir()
    api = api_module.API(fixture_dir, api_directory)
    ready = api.start(directory / "api-ready.json")
    env["KUBECONFIG"] = ready["kubeconfig"]
    server = threading.Thread(target=api.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
    server.start()
    try:
        version = common.run([str(kubectl), "version", "--client", "-o", "json"], env)
        assert version.returncode == 0 and not version.stderr
        parsed = json.loads(version.stdout)
        assert parsed["clientVersion"]["gitVersion"] == manifest["clientVersion"]
        common.record(directory / "kubectl-version.json", version.stdout)
        before = terminal_pass(lean, env, api, kubectl, directory / "before", False)
        streams_before = native_streams(env, api, shell, directory / "streams-before")
        entry = common.activate(lean, env, directory)
        after = terminal_pass(lean, env, api, kubectl, directory / "after", True)
        streams_after = native_streams(env, api, shell, directory / "streams-after")
        rows = []
        for key in before:
            old, new = before[key], after[key]
            assert old["status"] == new["status"], (key, "native status changed")
            assert old["process"]["argv"] == new["process"]["argv"], (key, "native argv changed")
            assert old["process"]["executable"] == new["process"]["executable"]
            assert request_set(old["api"]) == request_set(new["api"]), (key, "native API requests changed")
            original = (directory / "before" / key / "terminal.bin").read_bytes()
            view = (directory / "after" / key / "terminal.bin").read_bytes()
            source = (directory / "streams-before/cart-direct/stdout.bin").read_bytes() if key == "cart-onlcr" else original
            recovery = common.recover(lean, env, source, view, directory / "after" / key) if new["reduce"] else None
            if key == "cart-onlcr":
                # Decode the bytes that were actually displayed, then let the
                # real terminal apply its normal output processing to recovery.
                # Neither captured record is normalized by the proof.
                with common.Session(shell, env, onlcr=True) as terminal:
                    restored, code = terminal.command(shlex.quote(str(lean)) + " recover kubectl-pods-json-v2 < " +
                        shlex.quote(str(directory / "after" / key / "terminal.bin")))
                assert code == 0 and restored == original, "default-terminal displayed recovery differs"
                common.record(directory / "after" / key / "recovered-terminal.bin", restored)
                recovery["displayedOriginalSha256"] = common.sha(original)
                recovery["displayedRecoverySha256"] = common.sha(restored)
                recovery["terminalMode"] = "OPOST+ONLCR"
            native_comparison = compare_native_output(old, new, original, view) if not new["reduce"] else None
            rows.append({"id": key, "status": new["status"], "sameArgv": True, "sameExecutable": True,
                         "sameCompleteRequestMultiset": True, "recovery": recovery, "nativeOutputComparison": native_comparison})
        for key in streams_before:
            old, new = streams_before[key], streams_after[key]
            assert old["status"] == new["status"]
            for name in ("stdout", "stderr"):
                assert old[name]["sha256"] == new[name]["sha256"], (key, name, "stream changed")
            assert request_set(old["api"]) == request_set(new["api"]), (key, "stream API requests changed")
        activated = common.loaded_environment(shell, env)
        common.save(directory / "activated-environment.json", activated)
        assert activated["SHELL"] == str(entry)
        host = {"status": "not-run", "reason": "host transport requires pinned OpenCode and configured Bash"}
        if opencode and dependencies and Path(shell).name == "bash":
            config = host_input(lean, activated, directory, ready, opencode, dependencies, candidate)
            script = Path(__file__).with_name("kubectl-native-host.mjs")
            result = common.run([shutil.which("node"), str(script), str(directory / "host-input.json")], activated, timeout=300)
            common.record(directory / "host.stdout", result.stdout)
            common.record(directory / "host.stderr", result.stderr)
            assert result.returncode == 0, ("real host transport failed", result.stderr)
            host = json.loads((directory / "host/receipt.json").read_text())
            assert host["status"] == "passed"
            for case in ("cart", "dispatch"):
                observed_api = json.loads((directory / "host" / case / "api-journal.json").read_text())
                assert request_set(observed_api) == request_set(streams_before[f"{case}-direct"]["api"]), "host API queries changed"
        result = {"schema": "hugr-lean/kubectl-native-client/1", "status": "passed",
                  "scope": "real pinned client against controlled local API; not a real cluster or new holdout",
                  "clientVersion": manifest["clientVersion"], "clientSha256": client_sha, "shell": shell,
                  "activationSha256": common.verify_activation(directory),
                  "onActivations": 1, "terminal": rows, "streamCases": len(streams_after), "host": host,
                  "processObservationLimit": "live /proc snapshot at blocked Pod request; not a complete exec trace",
                  "api": "all requests journaled, cold/cold compared including discovery and query, auth values omitted"}
        common.save(directory / "native-proof.json", result)
        return result
    finally:
        api.release.set()
        api.server.shutdown()
        server.join(5)
        api.server.server_close()
        common.save(api_directory / "closed.json", api.snapshot())
