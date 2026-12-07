"""Installed deterministic replay and stream contracts, never a native kubectl claim."""
import importlib
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys

common = importlib.import_module("kubectl-native-common")
cases = importlib.import_module("kubectl-native-cases")
fixtures = importlib.import_module("kubectl-native-fixtures")


def configure(config, area, fixture, mode):
    area.mkdir(parents=True, exist_ok=False)
    common.save(config, {"area": str(area), "fixture": str(fixture), "fixtureSha256": common.sha(fixture.read_bytes()), "mode": mode})


def journal(area, expected):
    path = area / "emitter.jsonl"
    values = [json.loads(line) for line in path.read_text().splitlines()] if path.is_file() else []
    starts = [value for value in values if value["event"] == "start"]
    assert len(starts) == expected, ("replay invocation count changed", starts)
    return values


def terminal_pass(lean, env, matrix, directory, fixture, active):
    rows = {}
    with common.Session(env["SHELL"], env) as terminal:
        for case in matrix:
            area = directory / case["id"]
            configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, case["mode"])
            if case.get("before"):
                output, status = terminal.command(case["before"])
                assert not output and status == 0, (case["id"], output, status)
            output, status = terminal.command(case["command"])
            if case.get("after"):
                after, cleanup = terminal.command(case["after"])
                assert not after and cleanup == 0, (case["id"], after, cleanup)
            values = journal(area, case.get("emissions", 1))
            rows[case["id"]] = {"command": case["command"], "status": status,
                "visible": common.record(area / "terminal.bin", output), "journal": values,
                "mode": case["mode"], "active": active}
            common.save(area / "receipt.json", rows[case["id"]])
    return rows


def stream_case(env, shell, directory, fixture, mode, kind, active):
    ordinary = cases.positive("cart")[0][1]
    # The shell may include this literal path in its signal diagnostic. Use the
    # same command in both phases; preserve each result in its own case area.
    redirect = directory.parent / "stream-redirect.stdout"
    area = directory / f"{mode}-{kind}"
    configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, mode)
    target = shlex.quote(str(redirect))
    command = {"pipe": "set -o pipefail; " + ordinary + " | cat",
               "redirect": ordinary + " > " + target,
               "nested-bash-pipe": "set -o pipefail; bash -c " + shlex.quote(ordinary) + " | cat",
               "stdout-closed": ordinary + " 1>&-",
               "stderr-closed": ordinary + " 2>&-"}[kind]
    result = common.run([shell, "-lc", command], env)
    out = redirect.read_bytes() if kind == "redirect" else result.stdout
    row = {"command": command, "status": result.returncode, "active": active,
           "stdout": common.record(area / "stdout.bin", out),
           "stderr": common.record(area / "stderr.bin", result.stderr),
           "journal": journal(area, 1)}
    common.save(area / "receipt.json", row)
    return row


def streams(lean, env, shell, directory, fixture, active):
    rows = {}
    for mode in ("success", "warning", "partial-failure", "signal-int", "signal-term"):
        for kind in ("pipe", "redirect", "nested-bash-pipe", "stdout-closed", "stderr-closed"):
            rows[f"{mode}-{kind}"] = stream_case(env, shell, directory, fixture, mode, kind, active)
    # A downstream that closes early is compared with native pipefail semantics.
    area = directory / "early-reader"
    configure(Path(env["KUBECTL_NATIVE_REPLAY_CONFIG"]), area, fixture, "success")
    command = "set -o pipefail; " + cases.positive("cart")[0][1] + " | head -c 0"
    result = common.run([shell, "-lc", command], env)
    rows["early-reader"] = {"command": command, "status": result.returncode, "stdout": common.record(area / "stdout.bin", result.stdout),
                            "stderr": common.record(area / "stderr.bin", result.stderr), "journal": journal(area, 1)}
    return rows


def compare_streams(before, after):
    assert before.keys() == after.keys()
    for key in before:
        assert before[key]["command"] == after[key]["command"], (key, "comparison command changed")
        assert before[key]["status"] == after[key]["status"], (key, "native exit changed", before[key], after[key])
        for stream in ("stdout", "stderr"):
            assert before[key][stream]["sha256"] == after[key][stream]["sha256"], (key, stream, "bytes changed")
        assert before[key]["journal"][0]["argv"][1:] == after[key]["journal"][0]["argv"][1:], (key, "argv changed")


def prove(lean, fixture_dir, shell, directory):
    manifest = fixtures.verify(fixture_dir)
    fixture = (fixture_dir / "cart.json").resolve()
    native = directory / "native"
    native.mkdir(parents=True)
    emitter = Path(__file__).with_name("kubectl-native-emitter.py")
    target = native / "kubectl"
    source = emitter.read_text().replace("#!/usr/bin/env python3", "#!" + sys.executable, 1)
    target.write_text(source)
    target.chmod(0o755)
    env = common.environment(directory, shell, native)
    env["KUBECTL_NATIVE_REPLAY_CONFIG"] = str(directory / "replay.json")
    matrix = cases.replay(directory, fixture)
    before = terminal_pass(lean, env, matrix, directory / "before", fixture, False)
    before_streams = streams(lean, env, shell, directory / "streams-before", fixture, False)
    entry = common.activate(lean, env, directory)
    after = terminal_pass(lean, env, matrix, directory / "after", fixture, True)
    after_streams = streams(lean, env, shell, directory / "streams-after", fixture, True)
    compare_streams(before_streams, after_streams)
    rows = []
    for case in matrix:
        key = case["id"]
        assert before[key]["status"] == after[key]["status"], (key, "terminal status changed")
        baseline = (directory / "before" / key / "terminal.bin").read_bytes()
        visible = (directory / "after" / key / "terminal.bin").read_bytes()
        recovery = common.recover(lean, env, baseline, visible, directory / "after" / key) if case["reduce"] else None
        if not case["reduce"]:
            assert baseline == visible, (key, "native terminal output changed")
        if case.get("emissions", 1):
            assert before[key]["journal"][0]["argv"][1:] == after[key]["journal"][0]["argv"][1:], (key, "argv changed")
        rows.append({"id": key, "reduce": case["reduce"], "status": after[key]["status"], "recovery": recovery})
    activated = common.loaded_environment(shell, env)
    common.save(directory / "activated-environment.json", activated)
    pipes = importlib.import_module("kubectl-native-pipes").prove(lean, shell, entry, activated, fixture, directory / "shell-tool")
    faults = importlib.import_module("kubectl-native-faults").prove(lean, activated, target, fixture, directory / "faults")
    result = {"schema": "hugr-lean/kubectl-native-replay/1", "scope": "deterministic installed replay; not native kubectl",
              "fixtureClient": manifest["clientVersion"], "shell": shell, "onActivations": 1,
              "activationSha256": common.verify_activation(directory),
              "terminal": rows, "streamCases": len(after_streams), "streamResults": after_streams,
              "shellTool": pipes, "faults": faults, "configuredShell": str(entry), "emitterSha256": common.sha(target.read_bytes())}
    common.save(directory / "replay-proof.json", result)
    return result
