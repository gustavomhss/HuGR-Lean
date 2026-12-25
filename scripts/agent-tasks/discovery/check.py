"""Secretless GitHub Actions qualification. Oracle answers are used only by this fake."""
import json, sys, os
from pathlib import Path
from collections import Counter
from study import schedule, trial, metrics, v1, NATIVE, DESCRIPTION

if not __debug__ or os.getenv("OPENROUTER_API_KEY"):
    raise SystemExit("offline checks require assertions and no inference key")
pack, output = map(Path, sys.argv[1:])
output.mkdir()
v1.frozen.verify(pack)
rows = list(schedule())
assert len(rows) == len({v1.slot_id(r) for r in rows}) == 96
for field in ("position", "native_first"):
    c = Counter((r["task"],r["arm"],r["group"],r[field]) for r in rows)
    assert len(c)==(96 if field=="position" else 48)
    assert set(c.values())==({1} if field=="position" else {2})
(output/"schedule.json").write_text(json.dumps(rows,indent=2)+"\n")


def fake(row, generic=False, omit=False):
    task = next(t for t in v1.frozen.TASKS+[v1.frozen.STRESS] if t[0]==row["task"])
    name, jobs, phases = task
    native = "lean_cli" if row["arm"]=="lean-cli" else "lean_recall"
    plan = ["open","a","b",0,1] if name=="slowest" else [0,"a",1]
    def reply(req):
        msg = req["messages"]
        observations = [json.loads(msg[1]["content"])["initial"]]
        observations.extend(json.loads(m["content"]) for m in msg if m["role"]=="tool")
        receipts = {}
        for obs in observations:
            if obs.get("receipt"):
                rc = obs["receipt"]
                assert isinstance(rc,dict)==(row["group"] in "BD")
                receipts[obs["job"]] = (rc if isinstance(rc,dict) else json.loads(rc))["id"]
        funcs = [x["function"] for x in req["tools"]]
        assert (funcs[0]["name"] in NATIVE)==row["native_first"]
        assert {"search","read_lines","page","open_job","rerun","answer",native} <= {f["name"] for f in funcs}
        for f in funcs:
            if f["name"] in NATIVE:
                assert (f["description"]==DESCRIPTION)==(row["group"] in "CD")
        action=plan.pop(0)
        if isinstance(action,int):
            if omit and action==1:
                return {"message":{"content":"unstructured"}}
            tool,args="answer",{"value":phases[action][1]}
        elif action=="open":
            tool,args="open_job",{"job":jobs[1]}
        else:
            job=jobs[int(action=="b")]
            if generic:
                tool,args="search",{"job":job,"query":"legacy bookmarks"}
            else:
                sel={"coverage":{"find":"CRLF","context":0},"large":{"test":"legacy bookmarks","context":0},
                     "slowest":{"slowest":5}}[name]
                tool,args=native,dict(id=receipts[job],**sel)
        return {"message":{"tool_calls":[{"id":f"fake{len(plan)}","type":"function",
                "function":{"name":tool,"arguments":json.dumps(args)}}]}}
    return reply


summary=[]
for row in rows:
    result=trial(pack,row,fake(row),"offline")
    m=metrics(result)
    assert m["status"]=="complete" and m["selective_ok"]==m["selective"]==(2 if row["task"]=="slowest" else 1), m
    assert not result["eligible_for_comparison"]
    summary.append(m)
for row in [r for r in rows if r["task"]=="large" and r["repetition"]==1]:
    result=trial(pack,row,fake(row,True,True),"offline")
    m=metrics(result)
    assert m["grounded"]==[True,True] and m["submitted"]==[True,False] and m["status"]=="incorrect"
    assert m["native"]==0 and m["first"]=="search"
    # Mutate only an in-memory copy of the retrieval evidence.
    result["events"][1]["response"]["text"]=""
    st=v1.frozen.STRESS
    assert not v1.evidence.phase(st,1,st[2][1][1],result["events"],pack)
(output/"scripted-only.json").write_text(json.dumps(summary,indent=2)+"\n")
print("96 scripted assignments, 8 generic controls and 8 evidence mutations passed. No inference.")
