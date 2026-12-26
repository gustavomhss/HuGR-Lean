"""Independent first matched block regrade, no inference and no continuation."""
import json,os,hashlib,io,zipfile,re
from collections import Counter
from pathlib import Path
import journal as j
import runtime as r
import design
from workspace import Pool
REQ="docs/benchmark/engineering/block-audit-request.json"
OWN={REQ,"scripts/agent-tasks/engineering/audit_block.py",".github/workflows/lean-real-engineering-block-audit.yml"}
def main():
    req=j.read(REQ);r.G(not os.getenv("OPENROUTER_API_KEY"),"unexpected model secret")
    r.G(os.environ["GITHUB_REPOSITORY"]==j.REPO and os.environ["GITHUB_REF"]=="refs/heads/"+j.BRANCH and os.environ["GITHUB_ACTOR"]==j.ACTOR and os.environ["GITHUB_RUN_ATTEMPT"]=="1","audit caller")
    r.G(set(j.git("diff","--name-only",req["collection_head"],"HEAD").splitlines())==OWN,"audit tree drift")
    st,waves,_=j.history(os.environ["GITHUB_SHA"]);s=st["scored"]
    rows=[x for x in design.rows("scored") if x["block"]==0]
    r.G(s["checkpoint"]==req["checkpoint"] and len(s["starts"])==req["starts"] and len(s["outcomes"])==req["outcomes"] and set(s["starts"])<={x["slot"] for x in rows},"first-block scope mismatch")
    m=j.stable_inventory(req["run"])[j.name("report",req["run"])]
    r.G(m["id"]==req["artifact"] and m["digest"]==req["digest"],"aggregate artifact pin")
    b=j.wait_read(lambda end:j.gh_read(f"actions/artifacts/{m['id']}/zip",end))
    r.G("sha256:"+hashlib.sha256(b).hexdigest()==m["digest"],"aggregate ZIP digest")
    with zipfile.ZipFile(io.BytesIO(b)) as z:ag=json.loads(z.read("report.json"))["states"]["scored"]
    r.G(ag["checkpoint"]==s["checkpoint"] and ag["starts"]==len(s["starts"]) and ag["outcomes"]==len(s["outcomes"]),"aggregate checkpoint")
    by={x["slot"]:x for x in ag["rows"]}
    for slot,v in s["outcomes"].items():r.G(by[slot]["result"]==v["result"],"aggregate metric mismatch")
    t=r.task(rows[0]["task"]);q=j.read(r.ROOT/"pack.json")["cases"][t["id"]]["qualification"]
    out=Path(os.environ["RUNNER_TEMP"])/"engineering-block-audit";out.mkdir(parents=True,exist_ok=True)
    pool=Pool(t,Path(os.environ["GITHUB_WORKSPACE"])/"base-repo",Path(os.environ["GITHUB_WORKSPACE"])/"fixed-repo",out/"pool",q)
    results=[]
    for row in rows:
        v=s["outcomes"].get(row["slot"])
        if not v:
            z={"slot":row["slot"],"arm":row["arm"],"status":"interrupted" if row["slot"] in s["starts"] else "unstarted","replay_equal":None}
            results.append(z);print("BLOCK AUDIT",json.dumps(z,sort_keys=True),flush=True);continue
        x=v["result"];patch=v["patch"];g=x["grade"];diagnostics={}
        original=r.run
        def measured(*args,**kwargs):
            rec,body=original(*args,**kwargs)
            if len(args)>=4 and args[3]==t["grade"]:
                text=body.decode(errors="replace")
                diagnostics["failing_test_names"]=[line[:300] for line in text.splitlines() if line.startswith("(fail)")][:30]
                diagnostics["recovery_hold"]="SessionRecovery.RequiredError" in text
                diagnostics["expected_hunk_missing"]="Failed to find" in text
            return rec,body
        r.run=measured
        try:replay=pool.grade(patch)
        finally:r.run=original
        same=g is not None and all(g[k]==replay[k] for k in ("expected_counts","counts_ok","typed","patch_nonempty","objections","success")) and all(g["tests"][k]==replay["tests"][k] for k in ("exit","counts","valid","success"))
        events=Counter(e["tool"] for e in x["events"]);errors=Counter(e["tool"] for e in x["events"] if e["error"])
        usage=[c.get("usage") or {} for c in x["calls"]]
        z={"arm":row["arm"],"slot":row["slot"],"status":x["status"],"termination":x["termination"],"fault":x["fault"],
            "generations":x["generations"],"tokens_known":sum(u.get("total_tokens") or 0 for u in usage),
            "unknown_usage":sum(type(u.get("total_tokens")) is not int for u in usage),
            "tool_counts":dict(events),"tool_errors":dict(errors),"candidate_files":[{k:c[k] for k in ("path","before_sha256","after_sha256")} for c in patch],
            "grade_counts":None if g is None else g["tests"]["counts"],"grade_valid":None if g is None else g["tests"]["valid"],
            "grade_typed":None if g is None else g["typed"],"replay_counts":replay["tests"]["counts"],"replay_success":replay["success"],"replay_equal":same,
            "replay_diagnostics":diagnostics,"objections":replay["objections"],
            "commands":[{k:c.get(k) for k in ("profile","source_exit","counts","raw_bytes","shown_bytes","transformed","native_receipt","native_full_verified","adapter_fault")} for c in x["commands"]],
            "agent_ms":x.get("agent_ms"),"grade_ms":None if g is None else g["ms"],"pacing_ms":sum(c.get("pacing_ms",0) for c in x["calls"]),"provider_ms":sum(c.get("provider_ms",0) for c in x["calls"])}
        results.append(z);print("BLOCK AUDIT",json.dumps(z,sort_keys=True),flush=True)
    integrity=all(x["replay_equal"] is True for x in results if x["status"] not in ("interrupted","unstarted"))
    r.write(out/"audit.json",{"study":design.STUDY,"checkpoint":s["checkpoint"],"starts":len(s["starts"]),"outcomes":len(s["outcomes"]),"integrity":integrity,"results":results})
    print("BLOCK AUDIT INTEGRITY",integrity,"only first matched block; all outcomes independently regraded",flush=True)
    r.G(integrity,"independent grade disagreement")
if __name__=="__main__":main()
