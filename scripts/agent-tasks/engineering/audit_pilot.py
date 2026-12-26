"""Secretless independent pilot integrity and source-patch regrade. No model call."""
import json,os,sys,hashlib,io,zipfile,re
from collections import Counter
from pathlib import Path
import journal as j
import runtime as r
from workspace import Pool
REQ="docs/benchmark/engineering/pilot-audit-request.json"
OWN={REQ,"scripts/agent-tasks/engineering/audit_pilot.py",".github/workflows/lean-real-engineering-pilot-audit.yml"}
def main():
    req=j.read(REQ);r.G(not os.getenv("OPENROUTER_API_KEY"),"unexpected model secret")
    r.G(os.environ["GITHUB_REPOSITORY"]==j.REPO and os.environ["GITHUB_REF"]=="refs/heads/"+j.BRANCH and os.environ["GITHUB_ACTOR"]==j.ACTOR and os.environ["GITHUB_RUN_ATTEMPT"]=="1","audit caller")
    r.G(set(j.git("diff","--name-only",req["collection_head"],"HEAD").splitlines())==OWN,"audit tree drift")
    st,waves,_=j.history(os.environ["GITHUB_SHA"]);p=st["pilot"]
    r.G(p["checkpoint"]==req["checkpoint"] and p["next"] is None and len(p["outcomes"])==4 and not st["scored"]["starts"],"pilot checkpoint mismatch")
    m=j.stable_inventory(req["run"])[j.name("report",req["run"])]
    r.G(m["id"]==req["artifact"] and m["digest"]==req["digest"],"aggregate artifact pin")
    blob=j.wait_read(lambda end:j.gh_read(f"actions/artifacts/{m['id']}/zip",end))
    r.G("sha256:"+hashlib.sha256(blob).hexdigest()==m["digest"],"aggregate ZIP digest")
    with zipfile.ZipFile(io.BytesIO(blob)) as z: aggregate=json.loads(z.read("report.json"))
    ag=aggregate["states"]["pilot"];r.G(ag["checkpoint"]==p["checkpoint"] and ag["starts"]==ag["outcomes"]==4,"aggregate disagreement")
    for row in ag["rows"]:r.G(row["result"]==p["outcomes"][row["slot"]]["result"],"aggregate metric mismatch")
    t=r.task("pilot-ready-pid");q=j.read(r.ROOT/"pack.json")["cases"][t["id"]]["qualification"]
    out=Path(os.environ["RUNNER_TEMP"])/"engineering-pilot-audit";out.mkdir(parents=True,exist_ok=True)
    pool=Pool(t,Path(os.environ["GITHUB_WORKSPACE"])/"base-repo",Path(os.environ["GITHUB_WORKSPACE"])/"fixed-repo",out/"pool",q)
    rows=[]
    for row in __import__("design").rows("pilot"):
        v=p["outcomes"][row["slot"]];x=v["result"];patch=v["patch"];g=x["grade"]
        diagnostics={}
        original=r.run
        def measured(*args,**kwargs):
            rec,body=original(*args,**kwargs)
            if len(args)>=4 and args[3]==t["grade"]:
                text=body.decode(errors="replace")
                diagnostics["failing_test_names"]=re.findall(r"(?m)^(?:FAIL|ERROR): ([A-Za-z0-9_ .()]+)$",text)
                diagnostics["marker_visible_during_write"]="marker was visible during text write" in text
            return rec,body
        r.run=measured
        try:replay=pool.grade(patch)
        finally:r.run=original
        same=g is not None and all(g[k]==replay[k] for k in ("expected_counts","counts_ok","typed","patch_nonempty","objections","success")) and all(g["tests"][k]==replay["tests"][k] for k in ("exit","counts","valid","success"))
        events=Counter(e["tool"] for e in x["events"]);errors=Counter(e["tool"] for e in x["events"] if e["error"])
        z={"arm":row["arm"],"slot":row["slot"],"status":x["status"],"termination":x["termination"],"fault":x["fault"],"generations":x["generations"],
            "tool_counts":dict(events),"tool_errors":dict(errors),"candidate_files":[{"path":c["path"],"before_sha256":c["before_sha256"],"after_sha256":c["after_sha256"]} for c in patch],
            "grade_counts":None if g is None else g["tests"]["counts"],"grade_valid":None if g is None else g["tests"]["valid"],"graded":g is not None,
            "replay_diagnostics":diagnostics,"replay_counts":replay["tests"]["counts"],"replay_success":replay["success"],"replay_equal":same,"objections":replay["objections"],
            "commands":[{k:c.get(k) for k in ("profile","source_exit","counts","raw_bytes","shown_bytes","transformed","native_receipt","native_full_verified","adapter_fault")} for c in x["commands"]]}
        rows.append(z);print("PILOT AUDIT",json.dumps(z,sort_keys=True),flush=True)
    ok=all(x["replay_equal"] and x["fault"] is None and x["termination"] not in ("provider_interrupted","adapter_fault","harness_fault") and x["graded"] for x in rows)
    r.write(out/"audit.json",{"study":j.STUDY,"checkpoint":p["checkpoint"],"integrity":ok,"pilot":rows})
    print("PILOT AUDIT INTEGRITY",ok,"all four independently regraded; accuracy not a gate",flush=True)
    r.G(ok,"pilot integrity failed")
if __name__=="__main__":main()
