"""Observe the unmodified OpenCode 1.18.17 CLI and its real provider.

No host plugin, command prefix, shell override, mock endpoint, or request proxy.
Session export plus a subsequent real model response proves consumption; this
does not claim to capture the provider's HTTP request body.
"""
import hashlib
import json
import pathlib
import shlex
import shutil
import subprocess
import tempfile

from docker_ps_trace import docker_executions, events, executable

VERSION = "1.18.17"
SOURCE = "02546dfc2e4515a4f90aaf9ceb3890df2ac2b479"


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def text_only(content):
    assert isinstance(content, list) and content, "Missing assistant text"
    assert all(part.get("type") in ("text", "reasoning", "step-start", "step-finish") for part in content), content
    return "".join(part["text"] for part in content if part.get("type") == "text")


def validate_export(export, live, command, model, expected_ids, columns):
    assert isinstance(export, dict) and isinstance(export.get("messages"), list), "Unknown OpenCode export schema"
    session_id = export["info"]["id"]
    assert session_id == live["sessionID"], "Export belongs to another session"
    messages = export["messages"]
    tools = [(index, message, part) for index, message in enumerate(messages)
             for part in message.get("parts", []) if part.get("type") == "tool"]
    assert len(tools) == 1, "The real model must use exactly one native tool"
    position, holder, tool = tools[0]
    assert holder["info"]["role"] == "assistant" and tool["tool"] == "bash"
    state = tool["state"]
    assert state["status"] == "completed" and state["input"]["command"] == command
    assert not state.get("time", {}).get("compacted"), "Tool result was compacted by the host"
    assert state["metadata"]["exit"] == 0 and state["metadata"]["truncated"] is False
    assert state["output"] == live["part"]["state"]["output"], "Live/export canonical output differs"
    assert tool["callID"] == live["part"]["callID"], "Tool call identity changed"
    provider, model_id = model.split("/", 1)
    assert holder["info"]["providerID"] == provider and holder["info"]["modelID"] == model_id, "Unexpected tool-calling model"
    subsequent = [message for message in messages[position + 1:] if message.get("info", {}).get("role") == "assistant"]
    assert subsequent, "No second model inference after the native tool result"
    final = subsequent[-1]
    info = final["info"]
    assert info["id"] != holder["info"]["id"] and not info.get("error")
    assert info["providerID"] == provider and info["modelID"] == model_id, "Unexpected final model"
    assert info.get("finish") == "stop", ("Model did not finish normally", info.get("finish"))
    assert info.get("time", {}).get("completed"), "Final assistant message is incomplete"
    tokens = info.get("tokens")
    assert isinstance(tokens, dict), "Missing required native model token usage"
    assert tokens.get("input", 0) + tokens.get("output", 0) > 0, "No real model token usage"
    answer = text_only(final["parts"])
    structured = json.loads(answer.strip())
    assert structured == {"columns": columns, "container_ids": expected_ids}, ("Model did not report the actual random container IDs", structured)
    return {"sessionID": session_id, "toolCallID": tool["callID"], "toolMessageID": holder["info"]["id"],
            "finalMessageID": info["id"], "model": model, "tokens": tokens, "answer": answer,
            "modelConsumption": "distinct subsequent real assistant message reproduced the observed random container IDs",
            "canonicalBoundary": "native live tool state.output equals exported un-compacted tool state.output"}


def retain_native(prefix, docker, area):
    launch_events = []
    for event in events(prefix):
        launched = executable(event)
        if launched and pathlib.Path(launched[0].decode()).name in ("bash", "sh", "docker"):
            launch_events.append({"pid": event["pid"], "executable": launched[0].decode(),
                                  "argv": [item.decode() for item in launched[1]]})
    write_json(area / "native-launches.json", launch_events)
    native = docker_executions(prefix, pathlib.Path(docker))
    for number, source in enumerate(native):
        for stream in ("stdout", "stderr"):
            (area / ("native-" + str(number) + "." + stream)).write_bytes(source[stream])
        for pid in source["threads"]:
            shutil.copyfile(pathlib.Path(str(prefix) + "." + str(pid)), area / ("native.strace." + str(pid)))
    write_json(area / "native-processes.json", [
        {key: value for key, value in source.items() if key not in ("stdout", "stderr")}
        for source in native
    ])
    return native


def run(opencode, model, command, cwd, env, output, label, docker, oracle, fields, active, activations, timeout=240):
    area = output / label
    area.mkdir()
    columns = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"]
    prompt = (
        "Use your built-in bash tool exactly once to execute the literal command below. "
        "Do not use any other tool. Do not add a prefix, flags, pipes, redirects, shell wrappers, "
        "or commands before or after it. Do not run it a second time.\n\n" + command + "\n\n"
        "After you receive the tool result, respond with ONLY a JSON object, no markdown or prose. "
        "It must have exactly these keys: columns (the seven displayed header labels as an array), "
        "container_ids (all displayed container IDs as an array, in their displayed row order). "
        "Read the IDs from the tool result; do not infer or invent them."
    )
    argv = [str(opencode), "run", "--format", "json", "--model", model, "--title", "Lean native Docker proof", prompt]
    write_json(area / "launch.json", {"argv": argv, "launcher": ["/bin/bash", "-lc"],
               "cwd": str(cwd), "inheritedSHELL": env.get("SHELL"), "shellOverride": False,
               "pluginOrAdapter": False, "candidateSHA": env.get("CANDIDATE_SHA") or env.get("GITHUB_SHA")})
    trace_root = pathlib.Path(tempfile.mkdtemp(prefix="lean-opencode-trace-"))
    prefix = trace_root / "host"
    tracer = shutil.which("strace")
    assert tracer, "The native proof requires strace"
    trace_argv = [tracer, "--kill-on-exit", "-qq", "-ff", "-ttt", "-s", "1048576", "-xx", "-e",
                 "trace=execve,write,writev,exit_group,clone,clone3", "-o", str(prefix),
                 "/bin/bash", "-lc", shlex.join(argv)]
    try:
        with (area / "run.jsonl").open("wb") as stdout, (area / "run.stderr").open("wb") as stderr:
            child = subprocess.run(trace_argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                   stdout=stdout, stderr=stderr, timeout=timeout)
        raw = (area / "run.jsonl").read_bytes()
        write_json(area / "process.json", {"returncode": child.returncode})
        # Capture the original native evidence before judging the model/host.
        # A failed model response must not erase an executed Docker observation.
        native = retain_native(prefix, docker, area)
        assert child.returncode == 0, "OpenCode run failed; inspect run.stderr/run.jsonl"
        host_events = [json.loads(line) for line in raw.decode().splitlines() if line.startswith("{")]
        assert not [event for event in host_events if event.get("type") == "error"], "OpenCode emitted an error event"
        calls = [event for event in host_events if event.get("type") == "tool_use"]
        assert len(calls) == 1 and calls[0]["part"]["tool"] == "bash", "Missing unique native bash completion"
        live = calls[0]
        assert live["part"]["state"]["status"] == "completed"
        assert live["part"]["state"]["input"]["command"] == command, "Model changed the literal native command"
        canonical = live["part"]["state"]["output"].encode("utf-8")
        (area / "tool-output.txt").write_bytes(canonical)
        assert len(native) == 1, ("Native Docker execution count differs", len(native))
        source = native[0]
        assert source["argv"] == command.split(" "), ("Native argv changed", source["argv"])
        assert source["status"] == 0 and source["stderr"] == b"", "Native Docker success boundary differs"
        for stream in ("stdout", "stderr"):
            (area / ("native." + stream)).write_bytes(source[stream])
        # Retain only the original Docker process/thread traces. Host traces can
        # contain ephemeral daemon capabilities or provider data and are not artifacts.
        expected = oracle(source["stdout"]) if active else source["stdout"]
        expected_ids = [row[0].decode() for row in fields(source["stdout"])[1:]]
        export_argv = [str(opencode), "export", live["sessionID"]]
        with (area / "session-export.json").open("wb") as stdout, (area / "export.stderr").open("wb") as stderr:
            exported = subprocess.run(["/bin/bash", "-lc", shlex.join(export_argv)], cwd=cwd, env=env,
                                      stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr, timeout=90)
        assert exported.returncode == 0, "Native session export failed"
        transfer = json.loads((area / "session-export.json").read_text())
        consumption = validate_export(transfer, live, command, model, expected_ids, columns)
        (area / "model-answer.txt").write_text(consumption.pop("answer"), encoding="utf-8")
        result = {"name": label, "command": command, "active": active, "onActivations": activations,
                  "nativeArgv": source["argv"], "nativePid": source["pid"], "nativeThreads": source["threads"],
                  "executions": 1, "nativeStatus": source["status"], "inputBytes": len(source["stdout"]),
                  "outputBytes": len(canonical), "matchedExpected": canonical == expected,
                  "fieldEquivalence": canonical == expected,
                  "reduced": len(canonical) < len(source["stdout"]),
                  "nativeSHA256": hashlib.sha256(source["stdout"]).hexdigest(),
                  "toolOutputSHA256": hashlib.sha256(canonical).hexdigest(),
                  "expectedSHA256": hashlib.sha256(expected).hexdigest(),
                  "hostVersion": VERSION, "hostSource": SOURCE, **consumption,
                  "measurementBoundary": "producer syscall stdout bytes vs exact native tool/export UTF-8 bytes; no normalization",
                  "wireRequestCaptured": False}
        write_json(area / "result.json", result)
        return result
    except BaseException as error:
        # A real provider can time out after Docker has already completed.
        # Retain that completed source boundary without treating the run as passed.
        try:
            retain_native(prefix, docker, area)
        except Exception as trace_error:
            write_json(area / "trace-retention-failure.json", {
                "type": type(trace_error).__name__, "message": str(trace_error),
            })
        write_json(area / "failure.json", {"type": type(error).__name__, "message": str(error)})
        raise
    finally:
        shutil.rmtree(trace_root)
