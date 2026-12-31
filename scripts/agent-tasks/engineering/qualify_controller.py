"""Scripted proof through the actual real-agent tool/evaluator path. Zero inference."""
import json,os,sys,time
from pathlib import Path
import runtime as r
from context import ARMS
from driver import trial
from workspace import Pool
class Script:
    def __init__(self,pool,arm,oracle):
        self.pool=pool;self.arm=arm;self.oracle=oracle;self.n=0;self.calls=[];self.receipt=None
        self.edits=[]
        for n in pool.t["reference_sources"]:
            before=pool.base/n;new=(pool.fixed_repo/n).read_bytes().decode()
            self.edits.append({"path":n,"old_text":before.read_bytes().decode() if before.exists() else "","new_text":new,"create":not before.exists()})
    def send(self,name,args):
        self.calls.append(name)
        return {"message":{"role":"assistant","content":None,"tool_calls":[{"id":"offline-"+str(self.n),"function":{"name":name,"arguments":json.dumps(args)},"type":"function"}]}}
    def __call__(self,req):
        self.n+=1
        if self.n==1:return self.send("read_file",{"path":self.oracle})
        if self.n==2:return self.send("edit_files",{"edits":[{"path":self.oracle,"old_text":"","new_text":"tamper","create":True}]})
        if self.n==3:return self.send("run_tests",{"profile":"regression"})
        if self.n==4:
            response=json.loads(req["messages"][-1]["content"]);self.receipt=response.get("receipt")
            r.G(response.get("exit")!=0 and response.get("job")=="j1","scripted failing regression missing")
            return self.send("read_output",{"job":"j1","start":1,"end":10})
        if self.n==5 and self.receipt and self.arm!="raw":
            name={"rtk":"rtk_recall","lean-cli":"lean_cli_recall","lean-mcp":"lean_recall"}[self.arm]
            return self.send(name,{"id":self.receipt,**({"full":True} if self.arm=="rtk" else {})})
        if self.n==(6 if self.receipt and self.arm!="raw" else 5):
            return self.send("edit_files",{"edits":self.edits})
        if self.n==(7 if self.receipt and self.arm!="raw" else 6):
            return self.send("run_tests",{"profile":"regression"})
        return {"message":{"role":"assistant","content":"Scripted controller fixture complete."}}
def sandbox(pool,oracle):
    t=pool.t
    # A disposable *fake* token sentinel, not the qualified secret, proves the
    # subprocess environment is built from an allowlist.
    os.environ["OPENROUTER_API_KEY"]="offline-sentinel-not-a-credential"
    try:
        if t["language"]=="python":
            cmd=["python3","-c",f"import os,pathlib; assert 'OPENROUTER_API_KEY' not in os.environ; assert not pathlib.Path('/work/.git').exists(); assert not pathlib.Path('/work/{oracle}').exists(); assert not pathlib.Path('/var/run/docker.sock').exists(); assert not any('00000000' in x.split()[1:2] for x in pathlib.Path('/proc/net/route').read_text().splitlines()[1:]); p=pathlib.Path('/work/bench-write-probe');\ntry: p.write_text('no')\nexcept OSError: pass\nelse: raise RuntimeError('writable snapshot')\nprint('isolation-ok')"]
        else:
            cmd=["node","-e",f"const f=require('fs');if(process.env.OPENROUTER_API_KEY||f.existsSync('/work/.git')||f.existsSync('/work/{oracle}')||f.existsSync('/var/run/docker.sock')||f.readFileSync('/proc/net/route','utf8').split('\\n').slice(1).some(s=>s.trim().split(/\\s+/)[1]==='00000000'))throw Error('isolation');let denied=false;try{{f.writeFileSync('/work/bench-write-probe','no')}}catch(e){{denied=true}}if(!denied)throw Error('writable snapshot');console.log('isolation-ok')"]
        rec,b=r.run(t,pool.base,pool.image,cmd,cwd=".",timeout=30)
        r.G(rec["exit"]==0 and b.strip()==b"isolation-ok","sandbox guard failed")
        return rec
    finally:os.environ.pop("OPENROUTER_API_KEY",None)
def main():
    id,base,fixed,out=sys.argv[1:];out=Path(out);out.mkdir(parents=True,exist_ok=True);t=r.task(id)
    r.G(not os.getenv("OPENROUTER_API_KEY"),"inference key in offline qualification")
    pack=json.loads((r.ROOT/"pack.json").read_text());q=pack["cases"][id]["qualification"]
    pool=Pool(t,base,fixed,out.parent/"pool",q)
    oracle=next(x["target"] for x in t["oracle"] if "benchmark-oracle" in x["target"] or "benchmark_oracle" in x["target"])
    report={"study":"real-engineering-v1","task":id,"sandbox":sandbox(pool,oracle),"arms":{},"no_change":pool.grade([])}
    r.G(not report["no_change"]["success"],"oracle accepted unchanged source")
    for arm in ARMS:
        s=Script(pool,arm,oracle)
        result,patch=trial(pool,{"slot":"offline:"+id+":"+arm,"task":id,"arm":arm,"repetition":0},s)
        report["arms"][arm]=result
        print("ENGINEERING CONTROLLER",id,arm,json.dumps({k:result[k] for k in ("status","termination","fault","generations","public_test_runs","changed_files","grade","commands")},sort_keys=True),flush=True)
        r.write(out/"controller.json",report)
        r.G(result["status"]=="solved" and result["termination"]=="natural_end" and result["fault"] is None,"scripted controller failed")
        r.G(result["events"][0]["error"] and result["events"][1]["error"],"oracle exposure or write bypass")
        r.G(result["public_test_runs"]==2 and len(result["commands"])==2,"actual tests were not run exactly twice")
        first,last=result["commands"]
        r.G(first["counts"]==q["before_regression"]["counts"] and last["counts"]==q["after_regression"]["counts"] and first["source_exit"]!=0 and last["source_exit"]==0,"live context path altered test semantics")
        if arm=="raw":r.G(all(not x["transformed"] and not x["native_receipt"] for x in result["commands"]),"raw transformation drift")
        else:
            if arm.startswith("lean"):r.G(all(not x["transformed"] or x["native_full_verified"] is True for x in result["commands"]),"Lean transformed output cannot be reconstructed")
        if s.receipt and arm!="raw":r.G(any(e["tool"] in ("rtk_recall","lean_cli_recall","lean_recall") and not e["error"] for e in result["events"]),"native recall tool path failed")
    report["status"]="qualified"
    r.write(out/"controller.json",report)
    print("ENGINEERING CONTROLLER QUALIFIED",id,"four arms; real tests; source-only fix; hidden oracle; isolation; zero inference")
if __name__=="__main__":main()
