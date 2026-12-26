"""Entirely offline qualification. Adapted from #313 check.py at 3f72410e87924a5fd52792fc84cbce2d9a616cd1 (MIT).
Never import this scripted oracle in real collection."""
from collections import Counter
from pathlib import Path
import json,os,sys,importlib.util
import campaign as h
if not __debug__ or os.getenv("OPENROUTER_API_KEY"):
    raise SystemExit("offline qualification requires no model secret and assertions")
pack,out=map(Path,sys.argv[1:]);h.ref.frozen.verify(pack);out.mkdir()
rows=list(h.schedule())
assert len(rows)==len({r["slot"] for r in rows})==256 and sum(len(r["order"]) for r in rows)==384
assert len({(r["task"],r["order"],r["arm"],r["repetition"]) for r in rows})==256
assert set(Counter((r["arm"],r["position"]) for r in rows).values())=={4}
assert set(Counter((r["task"],r["order"],r["arm"]) for r in rows).values())=={4}
assert set(Counter((r["reminder"],r["envelope"],r["flexible"]) for r in rows).values())=={32}
for v in h.ORDERS:assert len(set(v))==8
assert len({(a,b) for v in h.ORDERS for a,b in zip(v,v[1:])})==56
(out/"schedule.json").write_text(json.dumps(rows,indent=2)+"\n")
def tool(name,args,n):
    return dict(id="synthetic"+str(n),type="function",function=dict(name=name,arguments=json.dumps(args)))
def fake(row,text=False,log=None):
    task=h.TASKS[row["task"]]
    def send(req):
        if log is not None:log.append(json.loads(json.dumps(req)))
        assert set(req)=={"messages","tools"}
        users=[x["content"] for x in req["messages"] if x["role"]=="user"]
        idx=len(users)-1;key=row["order"][idx];q,expected=task[2]["XY".index(key)]
        # Exact frozen question string occurs on the visible user path with
        # the intended treatment and nowhere else as an added hint.
        assert q in users[-1] or q in json.loads(users[-1])["question"]
        if key=="Y" and req["messages"][-1]["role"]=="user":
            call=tool("search",dict(job=task[1][0],query="CRLF" if row["task"]=="coverage" else "legacy bookmarks"),len(req["messages"]))
        elif text:return {"message":{"content":json.dumps(expected)},"receipt":{"stop_reason":"stop"}}
        else:call=tool("answer",dict(value=expected),len(req["messages"]))
        return {"message":{"tool_calls":[call]},"receipt":{"stop_reason":"tool_calls"}}
    return send
def normalize(requests):
    for req in requests:
        first=req["messages"][1];obj=json.loads(first["content"])
        assert json.loads(obj["initial"]["receipt"])["id"]
        obj["initial"]["receipt"]="receipt";first["content"]=h.ref.asjson(obj)
    return requests
spec=importlib.util.spec_from_file_location("prior_conversation",Path("reference313/scripts/agent-tasks/conversation/campaign.py"))
prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
summary=[];parity=0
for row in rows:
    for text in (False,True):
        transcript=[] if row["arm"] in "ABCD" and row["repetition"]==1 else None
        result=h.trial(pack,row,fake(row,text,transcript),scripted=True)
        assert result["reason"]=="ended" and len(result["phases"])==len(row["order"])
        assert all(p["any_json"] and p["strict"]!=text and p["fact_grounded"] for p in result["phases"])
        assert len({c["schema_hash"] for c in result["calls"]})==1
        summary.append([row["slot"],text,[p["channel"] for p in result["phases"]]])
        if transcript is not None:
            oldrow=next(r for r in prior.schedule() if all(r[k]==row[k] for k in ("task","order","arm","repetition")))
            old=[];orig=prior.trial(pack,oldrow,fake(oldrow,text,old),scripted=True)
            assert normalize(old)==normalize(transcript) and orig["phases"]==result["phases"]
            parity+=1
assert len(summary)==512 and parity==64
# Explicit prompt and factorial surface checks; no inference.
for r in rows:
    sysmsg=h.SYSTEM.replace(h.RULE,"Submit your final JSON object through the answer tool or directly as JSON text.") if r["flexible"] else h.SYSTEM
    assert ("or directly as JSON text" in sysmsg)==r["flexible"]
    for j in range(len(r["order"])):
        v=h.question(r,j,{"receipt":"sentinel"})
        if r["envelope"]:
            q=json.loads(v);assert q["phase"]==j+1 and (q["initial"] is None)==(j>0)
            if r["flexible"]:assert q["response_contract"]=={"allowed_channels":["answer","direct_json_text"],"required":True}
            else:assert q["response_contract"]=={"tool":"answer","required":True}
            txt=q["question"]
        else:txt=json.loads(v)["question"] if j==0 else v
        assert ("For this question, submit one JSON object" in txt)==r["reminder"]
        assert ("or directly as JSON text" in txt)==(r["reminder"] and r["flexible"])
# Frozen grader parity on nonexact, malformed, ambiguous and unsupported content.
task=h.TASKS["large"];ans=task[2][1][1]
proof=[dict(response=dict(job="large",result="r1",offset=0,text="ok 7641 - legacy bookmarks\n"))]
samples=[{"tool_calls":[tool("answer",{"value":ans},1)]},{"content":json.dumps(ans)},{"content":"7641"},{"content":"test 7641 or 7642"},{"content":""},
         {"content":'{"ordinal":1,"ordinal":7641}'},{"content":'{"ordinal":true}'},{"content":'{"ordinal":7642}'},{"tool_calls":[tool("answer",ans,1)]},{"tool_calls":[tool("answer",{"value":ans},1)]*2}]
for m in samples:
    assert h.assess(task,"Y",proof,pack,m)==prior.assess(task,"Y",proof,pack,m)
assert h.assess(task,"Y",proof,pack,samples[0])["strict"]
assert h.assess(task,"Y",proof,pack,samples[1])["any_json"] and not h.assess(task,"Y",proof,pack,samples[1])["strict"]
proof[0]["response"]["text"]="ok 7642 - legacy bookmarks\n"
assert not h.assess(task,"Y",proof,pack,samples[0])["any_json"]
assert h.trial(pack,rows[0],lambda _:{"error":"simulated"},scripted=True)["reason"]=="provider_interrupted"
(out/"scripted-only.json").write_text(json.dumps(summary)+"\n")
print("HYBRID OFFLINE QUALIFIED: 256 slots, 384 phases per channel; 512 scripted conversations, 768 phases, 64 exact #313 wire+judge parity checks, prompt factorial/Latin balance, mutation/negative checks. Zero inference.")
