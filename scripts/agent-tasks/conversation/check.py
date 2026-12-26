"""Hosted scripted qualification only. Never import this oracle into a scored worker."""
from collections import Counter
from pathlib import Path
import json, os, sys
from campaign import TASKS, schedule, trial, ref, SYSTEM, REMINDER, assess

if not __debug__ or os.getenv("OPENROUTER_API_KEY"):
    raise SystemExit("offline checks require assertions and no model key")
pack,out=map(Path,sys.argv[1:])
ref.frozen.verify(pack)
out.mkdir()
rows=list(schedule())
assert len(rows)==len({r["slot"] for r in rows})==128
assert sum(len(r["order"]) for r in rows)==192
assert len({(r["task"],r["order"],r["arm"],r["position"]) for r in rows})==128
assert set(Counter((r["task"],r["order"],r["arm"],r["repetition"]) for r in rows).values())=={1}
(out/"schedule.json").write_text(json.dumps(rows,indent=2)+"\n")


def tool(name,args):
    return dict(id="synthetic",type="function",function=dict(name=name,arguments=json.dumps(args)))


def fake(row, text=False, log=None):
    task=TASKS[row["task"]]
    def send(req):
        if log is not None:
            log.append(json.loads(json.dumps(req)))
        assert set(req)=={"messages","tools"}
        m=req["messages"]
        users=[x["content"] for x in m if x["role"]=="user"]
        idx=len(users)-1
        key=row["order"][idx]
        q,expected=task[2]["XY".index(key)]
        assert q in users[-1] or q in json.loads(users[-1])["question"]
        assert (REMINDER in users[-1])==(row["arm"]=="B")
        assert (m[0]["content"]==SYSTEM)==(row["arm"]!="D")
        if row["arm"]=="C":
            parsed=json.loads(users[-1])
            assert parsed["phase"]==idx+1 and parsed["response_contract"]["tool"]=="answer"
        if key=="Y" and m[-1]["role"]=="user":
            word="CRLF" if row["task"]=="coverage" else "legacy bookmarks"
            call=tool("search",dict(job=task[1][0],query=word))
        elif text:
            return {"message":{"content":json.dumps(expected)},"receipt":{"stop_reason":"stop"}}
        else:
            call=tool("answer",dict(value=expected))
        call["id"]+=str(len(m))
        return {"message":{"tool_calls":[call]},"receipt":{"stop_reason":"tool_calls"}}
    return send


summary=[]
for row in rows:
    for text in (False,True):
        transcript=[]
        result=trial(pack,row,fake(row,text,transcript),scripted=True)
        assert result["reason"]=="ended"
        assert len(result["phases"])==len(row["order"])
        assert all(p["any_json"] and p["strict"]!=text for p in result["phases"])
        assert len({c["schema_hash"] for c in result["calls"]})==1
        summary.append([row["slot"],text,[p["channel"] for p in result["phases"]]])
        if row["arm"]=="A" and row["order"]=="XY" and row["repetition"]==1:
            legacy=[]
            old=ref.trial(pack,dict(row,arm="lean-cli",cohort="conversation"),fake(row,text,legacy),"offline")
            # Receipt IDs differ between clean sessions. Compare the rest of the wire requests.
            def normalize(requests):
                for req in requests:
                    first=req["messages"][1]
                    obj=json.loads(first["content"])
                    assert json.loads(obj["initial"]["receipt"])["id"]
                    obj["initial"]["receipt"]="receipt"
                    first["content"]=ref.asjson(obj)
                return requests
            assert normalize(legacy)==normalize(transcript)
            assert [p["grounded"] for p in old["phases"]]==[True,True]

task=TASKS["large"]
answer=task[2][1][1]
proof=[dict(response=dict(job="large",result="r1",offset=0,text="ok 7641 - legacy bookmarks\n"))]
for channel,msg in [
    ("invalid_envelope",dict(tool_calls=[tool("answer",answer)])),
    ("duplicate",dict(tool_calls=[tool("answer",dict(value=answer))]*2)),
    ("other_text",dict(content='{"ordinal":1,"ordinal":7641}')),
    ("other_text",dict(content="Here is the answer.")),
    ("empty",dict(content="")),
    ("text_object",dict(content='{"ordinal":true}')),
    ("text_object",dict(content='{"ordinal":7642}'))]:
    p=assess(task,"Y",proof,pack,msg)
    assert p["channel"]==channel and not p["any_json"] and not p["strict"]
msg=dict(tool_calls=[tool("answer",dict(value=answer))])
assert assess(task,"Y",proof,pack,msg)["strict"]
proof[0]["response"]["text"]="ok 7642 - legacy bookmarks\n"
assert not assess(task,"Y",proof,pack,msg)["any_json"]
assert trial(pack,rows[0],lambda _:{"error":"simulated"},scripted=True)["reason"]=="provider_interrupted"
(out/"scripted-only.json").write_text(json.dumps(summary)+"\n")
print("128 assignments, 192 phases per channel, 4 control parity checks, negative and mutation checks passed. Zero inference.")

from campaign import public_fact
assert public_fact("large","X","10000 passed, 0 failed.")==dict(passed=10000,failed=0)
assert public_fact("coverage","Y","named check (1.215076ms)")==dict(title="named check",ms=1.215076)
assert public_fact("large","Y","not test 7641") is None
assert public_fact("large","Y","test 7641 or 7642") is None
assert public_fact("large","Y","Test #7641.")==answer
assert public_fact("large","Y",'```json\n{"ordinal":7641}\n```')==answer
assert assess(task,"Y",proof,pack,dict(content="7641"))["fact_grounded"] is False
proof[0]["response"]["text"]="ok 7641 - legacy bookmarks\n"
sample=assess(task,"Y",proof,pack,dict(content="7641"))
assert sample["fact_grounded"] and not sample["any_json"] and not sample["strict"]
print("Restricted public fact checks passed.")
