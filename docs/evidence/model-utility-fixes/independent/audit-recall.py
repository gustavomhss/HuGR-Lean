"""Independent offline verification of retained recall traces; no inference."""
import argparse
import collections
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--root", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()
ROOT = args.root.resolve()
CURRENT = ROOT / "continuation"
PRIOR = ROOT / "prior"
OUT = args.output.resolve()

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def read_json(path):
    return json.loads(path.read_text())

errors = []
checks = 0
def check(ok, context):
    global checks
    checks += 1
    if not ok:
        errors.append(context)

cases = {c["id"]: c for c in read_json(CURRENT / "fixtures/cases.json")}
records = {}
for entry in read_json(CURRENT / "fixtures/recovery-manifest.json"):
    case = entry["case"]
    path = CURRENT / "fixtures" / entry["path"]
    raw = path.read_bytes()
    record = json.loads(raw)
    records[case] = record
    check(sha(raw) == entry["recordSha256"], f"{case}: record digest")
    check(sha(record["text"].encode()) == entry["textSha256"], f"{case}: original digest")
    check(raw == (PRIOR / "fixtures" / entry["path"]).read_bytes(), f"{case}: prior record bytes")
    check(record["text"] == cases[case]["native"] == cases[case]["recovery"]["original"], f"{case}: native text identity")
    check(record["id"] == entry["rawId"] == cases[case]["recovery"]["rawId"], f"{case}: id identity")

traces = []
for path in sorted((CURRENT / "execution/tasks").rglob("tool-receipt.json")):
    tool_dir = path.parent
    call_dir = tool_dir.parent
    task_dir = call_dir.parent
    case_id = task_dir.parent.name
    case = cases[case_id]
    record = records[case_id]
    receipt = read_json(path)
    stdout = (tool_dir / "stdout.bin").read_bytes()
    stderr = (tool_dir / "stderr.bin").read_bytes()
    tool_result = (tool_dir / "tool-result.txt").read_bytes()
    result = json.loads(stdout)
    context = str(path.relative_to(CURRENT))
    response = read_json(call_dir / "response.json")
    tool_index = int(tool_dir.name.split("-")[1])
    tool_call = response["choices"][0]["message"]["tool_calls"][tool_index]
    arguments = json.loads(tool_call["function"]["arguments"])
    query = arguments["find"]
    check(tool_call["function"]["name"] == "recall", f"{context}: tool name")
    check(set(arguments) == {"id", "find"}, f"{context}: unexpected tool arguments")
    check(arguments["id"] == record["id"], f"{context}: requested id")
    check(receipt["find"] == query and receipt["lines"] is None, f"{context}: literal query")
    command = receipt["command"]
    check(len(command) == 8 and command[0] == "node" and command[1].endswith("/hugr-lean/dist/cli/index.js") and command[2:5] == ["recall", record["id"], "--directory"] and command[5].endswith("/fixtures/" + case["recovery"]["directory"]) and command[6:] == ["--find", query], f"{context}: CLI argv mapping")
    check(receipt["executed"] is True and receipt["exitCode"] == 0, f"{context}: execution state")
    check(len(stdout) == receipt["bytes"] and sha(stdout) == receipt["stdoutSha256"], f"{context}: stdout digest/size")
    check(stderr == b"" and len(stderr) == receipt["stderrBytes"] and sha(stderr) == receipt["stderrSha256"], f"{context}: stderr digest/size")
    check(stdout == tool_result, f"{context}: result byte identity")
    check(len(stdout) <= 8192, f"{context}: output bound")
    lines = record["text"].splitlines(keepends=True)
    matches = [i + 1 for i, line in enumerate(lines) if query in line]
    check(result["totalLines"] == len(lines), f"{context}: total line count")
    check(result["matchedLines"] == len(matches), f"{context}: matched line count")
    check(result["returnedMatchedLines"] == len(matches), f"{context}: returned match count")
    check(result["contextLines"] == 2 and result["truncated"] is False and result["limit"] == "none", f"{context}: limit flags")
    check(result["status"] == ("complete" if matches else "no_match"), f"{context}: completeness status")
    expected_ranges = []
    for index in matches:
        start = max(1, index - 2)
        end = min(len(lines), index + 2)
        if expected_ranges and start <= expected_ranges[-1][1] + 1:
            expected_ranges[-1][1] = max(end, expected_ranges[-1][1])
        else:
            expected_ranges.append([start, end])
    check([(s["startLine"], s["endLine"]) for s in result["ranges"]] == [tuple(s) for s in expected_ranges], f"{context}: original ranges")
    for section in result["ranges"]:
        expected = "".join(lines[section["startLine"] - 1: section["endLine"]])
        check(section["text"] == expected, f"{context}: exact source lines")
    check(receipt["findResult"] == {k: v for k, v in result.items() if k != "ranges"}, f"{context}: result receipt agreement")
    check(receipt["returnedRanges"] == [{k: v for k, v in s.items() if k != "text"} for s in result["ranges"]], f"{context}: ranges receipt agreement")
    next_request = read_json(task_dir / f"call-{int(call_dir.name.split('-')[1]) + 1}" / "request.json")
    tool_messages = [m for m in next_request["messages"] if m["role"] == "tool" and m.get("tool_call_id") == tool_call["id"]]
    check(len(tool_messages) == 1 and tool_messages[0]["content"].encode() == stdout, f"{context}: next request result identity")
    check(query in case["question"], f"{context}: query present in frozen task")
    check(record["createdAt"] <= response["created"] * 1000 < record["expiresAt"], f"{context}: record within TTL")
    traces.append({"case": case_id, "task": task_dir.name, "query": query, "status": result["status"], "bytes": len(stdout), "ranges": receipt["returnedRanges"]})

prior_tool_receipts = list((PRIOR / "execution/tasks").rglob("tool-receipt.json"))
check(not prior_tool_receipts, "historical batch should have zero executed recalls")
interrupted = read_json(PRIOR / "execution/tasks/summarize-shell-recall/r1-lean/call-1/response.json")
historical_calls = interrupted["choices"][0]["message"]["tool_calls"]
check(len(historical_calls) == 4, "historical response requests exactly four recalls")

summary = {
    "status": "PASS" if not errors else "FAIL",
    "checks": checks,
    "errors": errors,
    "currentToolCalls": len(traces),
    "currentStatuses": dict(collections.Counter(t["status"] for t in traces)),
    "cases": dict(collections.Counter(t["case"] for t in traces)),
    "recoveredRecordCount": len(records),
    "priorExecutedToolCalls": len(prior_tool_receipts),
    "priorRequestedUnexecutedToolCalls": len(historical_calls),
    "distinctQueries": sorted(set(t["query"] for t in traces)),
    "maxOutputBytes": max(t["bytes"] for t in traces),
    "truncatedRealResults": 0,
    "limits": [
        "This audits retained traces, not a fresh execution of the installed CLI.",
        "Real recorded results cover complete and no_match only; truncation remains covered by separate product/tests, not these 18 calls.",
        "All returned ranges address original observation lines. The read fixture includes a three-line wrapper; original source line 177 is visible literally at observation line 180.",
        "All six query strings occur in their frozen questions and exactly match provider tool arguments; no oracle-selected hidden lookup is present in these traces."
    ],
    "traces": traces,
}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "recall-audit.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n")
print(json.dumps({k: v for k, v in summary.items() if k != "traces"}, ensure_ascii=False))
raise SystemExit(1 if errors else 0)
