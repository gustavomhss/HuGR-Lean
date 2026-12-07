"""Bounded shape-only diagnosis of already rejected native model records.

No names outside a fixed public tool catalog, values, content hashes, paths or
buffers are returned. These observations never qualify a transcript or answer.
"""
from collections import Counter
import json

MAX_ARGUMENT_BYTES = 64 * 1024
MAX_RECORDS = 4096
MAX_ITEMS = 64
MAX_COMMAND_CHARACTERS = 64 * 1024
MAX_DIAGNOSTIC_BYTES = 2048
EXEC_ALLOWED = {"cmd", "tty", "yield_time_ms", "max_output_tokens"}
EXEC_OPTIONAL = ("workdir", "shell", "login", "sandbox_permissions", "additional_permissions", "justification", "prefix_rule")


def _base(kind, status="unavailable"):
    return {"schema": "native-model-structure-v1", "kind": kind, "qualification": False,
            "rawValuesUploaded": False, "contentHashesUploaded": False, "status": status}


def _bounded(value):
    if len(json.dumps(value, separators=(",", ":")).encode()) > MAX_DIAGNOSTIC_BYTES:
        return _base(value["kind"])
    return value


def codex_exec_options_diagnostic(rollout):
    """Inspect only the first call's keys after the fixed options guard failed."""
    result = _base("codex_first_exec_options")
    if not isinstance(rollout, list) or len(rollout) > MAX_RECORDS:
        return result
    for row in rollout:
        if not isinstance(row, dict):
            return result
        item = row.get("payload")
        if row.get("type") != "response_item" or not isinstance(item, dict) or item.get("type") != "function_call":
            continue
        text = item.get("arguments")
        if item.get("name") != "exec_command" or not isinstance(text, str) or len(text) > MAX_ARGUMENT_BYTES:
            return result
        try:
            if len(text.encode()) > MAX_ARGUMENT_BYTES:
                return result
            arguments = json.loads(text)
        except (ValueError, UnicodeError, RecursionError):
            return result
        if not isinstance(arguments, dict):
            return result
        unknown = sum(key not in EXEC_ALLOWED and key not in EXEC_OPTIONAL for key in arguments)
        result.update(status="observed", callOrdinal=0, tool="exec_command",
            knownOptionalArgumentPresence={key: key in arguments for key in EXEC_OPTIONAL},
            unknownArgumentCount=min(unknown, MAX_ITEMS), unknownArgumentCountCapped=unknown > MAX_ITEMS)
        return _bounded(result)
    return result


def _json_type(value, present):
    if not present:
        return "missing"
    for expected, label in ((type(None), "null"), (bool, "boolean"), (str, "string"),
                            (list, "array"), (dict, "object"), (int, "number"), (float, "number")):
        if isinstance(value, expected):
            return label
    return "other"


def _command_shape(container):
    present = isinstance(container, dict) and "commands" in container
    value = container.get("commands") if present else None
    kind = _json_type(value, present)
    size = len(value) if kind in ("array", "string", "object") else 0
    shape = {"jsonType": kind, "length": min(size, MAX_ITEMS), "lengthCapped": size > MAX_ITEMS}
    if kind != "array":
        return shape, None
    items = value[:MAX_ITEMS]
    strings = [item for item in items if isinstance(item, str)]
    characters = sum(len(item) for item in strings)
    bounded = size <= MAX_ITEMS and characters <= MAX_COMMAND_CHARACTERS
    shape.update(inspectedItems=len(items), inspectedStringItems=len(strings),
                 characterLimitExceeded=characters > MAX_COMMAND_CHARACTERS,
                 duplicateStringItems=len(strings) - len(set(strings)) if bounded else None)
    return shape, items if bounded else None


def openhands_commands_diagnostic(answer, expected, script):
    """Compare bounded command-array structure after its exact equality failed."""
    result = _base("openhands_command_anchor", "observed")
    if not all(isinstance(value, dict) for value in (answer, expected, script)):
        return _base("openhands_command_anchor")
    observed, returned = _command_shape(answer)
    wanted, expected_items = _command_shape(expected)
    source, script_items = _command_shape(script)
    result.update(answer=observed, expected=wanted, script=source,
                  positionEqualsExpected=None, answerEqualsExpected=None, expectedEqualsScript=None,
                  sameItemsDifferentOrder=None)
    if any(shape.get("lengthCapped") or shape.get("characterLimitExceeded") for shape in (observed, wanted, source)):
        result["status"] = "bounded_partial"
    valid = lambda values: values is not None and all(isinstance(value, str) for value in values)
    if valid(expected_items) and valid(script_items):
        result["expectedEqualsScript"] = expected_items == script_items
    if returned is not None and expected_items is not None:
        result["positionEqualsExpected"] = [index < len(returned) and index < len(expected_items) and
            isinstance(returned[index], str) and isinstance(expected_items[index], str) and
            returned[index] == expected_items[index] for index in range(max(len(returned), len(expected_items)))]
    if valid(returned) and valid(expected_items):
        result["answerEqualsExpected"] = returned == expected_items
        result["sameItemsDifferentOrder"] = returned != expected_items and Counter(returned) == Counter(expected_items)
    return _bounded(result)


def openhands_result_diagnostic(answer, expected, script):
    """Classify the first row rejected by the unchanged source-result equality.
    No returned labels, line numbers, bodies, raw values or fingerprints leave this function.
    """
    kind = "openhands_source_result"
    unavailable = _base(kind)
    if not all(isinstance(value, dict) for value in (answer, expected, script)):
        return unavailable
    locations = script.get("locations")
    if not isinstance(locations, list) or len(locations) > MAX_ITEMS or not all(isinstance(row, dict) for row in locations):
        return unavailable
    for group, role, body_key, jobs_key in (("windows", "failure", "failureBody", "failedJobs"),
                                           ("siblings", "sibling", "siblingBody", "siblingJobs")):
        rows, jobs = answer.get(group), expected.get(jobs_key)
        if not isinstance(rows, list) or len(rows) != 3 or not isinstance(jobs, list) or len(jobs) != 3:
            return unavailable
        if not all(isinstance(job, str) and len(job) <= MAX_COMMAND_CHARACTERS for job in jobs):
            return unavailable
        if not all(isinstance(row, dict) and set(row) == {"job", "step", "line", "body"} and
                   isinstance(row["job"], str) and len(row["job"]) <= MAX_COMMAND_CHARACTERS for row in rows):
            return unavailable
        if {row["job"] for row in rows} != set(jobs):
            return unavailable
        for ordinal, row in enumerate(rows):
            matches = [item for item in locations if item.get("job") == row["job"]]
            if len(matches) != 1:
                return unavailable
            loc = matches[0]
            lines = loc.get("resultLines")
            if not isinstance(lines, list) or len(lines) > MAX_RECORDS or not all(type(line) is int for line in lines):
                return unavailable
            fields = (row["step"], row["body"], loc.get("step"), expected.get("step"), expected.get(body_key), loc.get("role"))
            if not all(isinstance(value, str) and len(value) <= MAX_COMMAND_CHARACTERS for value in fields):
                return unavailable
            flags = {"roleMatches": loc["role"] == role,
                     "stepMatches": row["step"] == expected["step"] == loc["step"],
                     "bodyMatches": row["body"] == expected[body_key],
                     "lineIsInteger": type(row["line"]) is int,
                     "lineMatches": type(row["line"]) is int and row["line"] in lines}
            if not all(flags.values()):
                result = _base(kind, "observed")
                result.update(group=group, rowOrdinal=ordinal, lineType=_json_type(row["line"], True), **flags)
                return _bounded(result)
    return unavailable
