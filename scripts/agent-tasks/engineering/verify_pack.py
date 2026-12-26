"""Secretless independent check of immutable task pack artifact identities and actual qualifying source."""
import hashlib,io,json,os,subprocess,zipfile
import runtime as r
import design
REPO="gustavomhss/HuGR-Lean"
def api(s):return json.loads(subprocess.check_output(["gh","api","repos/"+REPO+"/"+s],timeout=90))
def verify():
    r.G(not os.getenv("OPENROUTER_API_KEY"),"unexpected inference credential")
    pack=json.loads((r.ROOT/"pack.json").read_text());r.G(pack["study"]==design.STUDY,"wrong pack")
    r.G(set(pack["cases"])=={t["id"] for t in r.TASKS},"missing task qualification")
    for t in r.TASKS:
        pin=pack["cases"][t["id"]];q=pin["qualification"]
        r.G(q["task"]==t["id"] and q["status"]=="qualified" and q["base"]==t["base"] and q["fixed"]==t["fixed"],"qualification id drift")
        run=api("actions/runs/"+str(pin["run"]))
        r.G(run["head_sha"]==pin["head"] and run["status"]=="completed" and run["run_attempt"]==1 and run["head_branch"]=="codex/lean-real-engineering" and run["actor"]["login"]=="gustavomhss","qualification run identity")
        jobs=api(f"actions/runs/{pin['run']}/jobs?per_page=100")["jobs"]
        r.G(sum(j["name"]=="qualify-"+t["id"] and j["conclusion"]=="success" for j in jobs)==1,"task not qualified")
        a=api("actions/artifacts/"+str(pin["artifact"]))
        r.G(a["digest"]==pin["sha256"] and a["name"]==f"engineering-qualification-{t['id']}-{pin['run']}" and not a["expired"],"qualification artifact identity")
        b=subprocess.check_output(["gh","api",f"repos/{REPO}/actions/artifacts/{pin['artifact']}/zip"],timeout=90)
        r.G("sha256:"+hashlib.sha256(b).hexdigest()==a["digest"],"qualification archive digest")
        with zipfile.ZipFile(io.BytesIO(b)) as z:
            r.G(z.namelist()==["qualification.json"] and json.loads(z.read("qualification.json"))==q,"qualification content mismatch")
        raw=subprocess.check_output(["git","show",pin["head"]+":scripts/agent-tasks/engineering/tasks.json"])
        r.G(next(x for x in json.loads(raw) if x["id"]==t["id"])==t,"task definition changed from qualification")
        same=["runtime.py","qualify_task.py"]+["cases/"+x["snippet"] for x in t["visible"]+t["oracle"] if "snippet" in x]
        for n in same:
            data=subprocess.check_output(["git","show",pin["head"]+":scripts/agent-tasks/engineering/"+n])
            r.G(data==(r.ROOT/n).read_bytes(),"qualifying source drift "+n)
        r.G(q["before_grade"]["counts"]["failed"]>0 and q["after_grade"]["success"] and q["before_grade"]["counts"]["tests"]==q["after_grade"]["counts"]["tests"],"unqualified oracle")
    design.schedule()
    print("ENGINEERING PACK VERIFIED",json.dumps(design.hashes(),sort_keys=True),flush=True)
if __name__=="__main__":verify()
