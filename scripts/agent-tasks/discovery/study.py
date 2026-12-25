"""Controller-side transformations only. Import with the pinned progressive directory on PYTHONPATH."""
from copy import deepcopy
import json
import controller as v1

ORDERS = ("ABDC", "BCAD", "CDBA", "DACB")
NATIVE = ("lean_cli", "lean_recall")
DESCRIPTION = ("Read the original report using the id from its receipt. Use test for a named test, "
               "find for literal text, slowest for ranked timings, errors for failures, "
               "lines for a range or around for a location. ID alone returns the full report.")


def schedule():
    for rep in range(4):
        for i, task in enumerate(("coverage", "slowest", "large")):
            for j, arm in enumerate(("lean-cli", "lean-mcp")):
                for pos, group in enumerate(ORDERS[(rep+i+j) % 4], 1):
                    yield dict(task=task, cohort="discovery", arm=arm, repetition=rep+1,
                               position=pos, group=group, native_first=bool((rep+i+j) % 2))


def present(req, row):
    view = deepcopy(req)
    tools = view["tools"]
    if row["group"] in "CD":
        for tool in tools:
            f = tool["function"]
            if f["name"] in NATIVE:
                f["description"] = DESCRIPTION
    if row["native_first"]:
        tools.sort(key=lambda t: t["function"]["name"] not in NATIVE)
    if row["group"] in "BD":
        for i, msg in enumerate(view["messages"]):
            if i != 1 and msg["role"] != "tool":
                continue
            payload = json.loads(msg["content"])
            obs = payload["initial"] if i == 1 else payload
            if obs.get("receipt"):
                original = json.loads(obs["receipt"])
                if not isinstance(original.get("id"), str) or not original["id"]:
                    raise ValueError("invalid receipt")
                obs["receipt"] = original
                msg["content"] = v1.asjson(payload)
    return view


def trial(pack, row, provider, mode="scored"):
    if row not in schedule():
        raise ValueError("unknown assignment")
    delivered = []
    def forward(request):
        visible = present(request, row)
        delivered.append(dict(presentation_hash=v1.digest(visible),
                              schema_bytes=len(v1.asjson(visible["tools"]).encode()),
                              message_bytes=len(v1.asjson(visible["messages"]).encode()),
                              schema_digest=v1.digest(visible["tools"])))
        return provider(visible)
    result = v1.trial(pack, row, forward, mode)
    for call, actual in zip(result["calls"], delivered, strict=True):
        # Keep the authenticated transport's body hash separate from the visible conversation.
        call["before_presentation"] = {k:call[k] for k in ("schema_bytes","message_bytes")}
        call.update(actual)
    if delivered:
        result["mcp_session"].update({k:delivered[0][k] for k in ("schema_digest","schema_bytes")})
    return result


def metrics(result):
    events = result["events"]
    attempts = [e for e in events if e["route"] in NATIVE]
    selective = [e for e in attempts if set(e.get("request") or {}) &
                 {"test","find","errors","lines","slowest","around"}]
    success = [e for e in selective if e["response"].get("status")==0]
    first = next((e["route"] for e in events if e["route"] not in ("initial","open_job")), None)
    return dict(slot=result["slot"], first=first, selective_ok=len(success), native=len(attempts), selective=len(selective),
                grounded=[p["grounded"] for p in result["phases"]],
                submitted=[p["answer"] is not None for p in result["phases"]],
                status=result["status"])
