"""Offline proof that every real task has a failing baseline and a passing source fix."""
import json,os,sys,time
from pathlib import Path
import runtime as r
def main():
    r.G(not os.getenv("OPENROUTER_API_KEY"),"offline qualifier received a model secret")
    id,base,fixed,out=sys.argv[1:]
    t=r.task(id);base=Path(base).resolve();fixed=Path(fixed).resolve();out=Path(out).resolve();out.mkdir(parents=True,exist_ok=True)
    root=out.parent/"checkout"
    report={"study":"real-engineering-v1","task":id,"source_repository":t["repo"],"historical_pr":t["pr"],"base":t["base"],"fixed":t["fixed"]}
    try:
        report["base_tree"]=r.archive(base,t["base"],root)
        r.G(r.command("git","-C",str(fixed),"rev-parse","HEAD")==t["fixed"],"fixed checkout drift")
        report["fixed_tree"]=r.command("git","-C",str(fixed),"rev-parse",t["fixed"]+"^{tree}")
        report["runtime_image"]=image=r.resolve_image(t)
        report["dependency"]=r.install(t,root,image)
        ver={"bun":["bun","--version"],"node":["node","--version"],"python":["python3","--version"]}[t["language"]]
        rec,body=r.run(t,root,image,ver,cwd=".",timeout=30)
        r.G(rec["exit"]==0 and len(body)<1000,"runtime version failed")
        report["runtime"]=body.decode().strip()
        if t["language"]=="bun":
            report["bun_sha256"]=r.sha(Path(os.environ["BENCH_BUN"]).resolve().read_bytes())
            r.G(report["runtime"]=="1.3.14","Bun version drift")
        report["public"]=r.overlay(t["visible"],base,fixed,root)
        report["before_repro"],_=r.test(t,root,image,t["repro"],"visible-before",expect_pass=False,debug=True)
        r.G(report["before_repro"]["counts"]["failed"]>0,"visible baseline is not a test failure")
        report["before_regression"],_=r.test(t,root,image,t["regression"],"visible-regression-before",expect_pass=False,debug=True)
        report["oracle"]=r.overlay(t["oracle"],base,fixed,root)
        report["before_grade"],_=r.test(t,root,image,t["grade"],"hidden-before",expect_pass=False,min_tests=t["qualification_min_tests"],debug=True)
        r.G(report["before_grade"]["counts"]["failed"]>0,"hidden baseline is not a test failure")
        report["reference_sources"]=r.ref_source(t,fixed,root)
        report["after_repro"],_=r.test(t,root,image,t["repro"],"visible-after",expect_pass=True,debug=True)
        report["after_regression"],_=r.test(t,root,image,t["regression"],"visible-regression-after",expect_pass=True,debug=True)
        report["after_grade"],_=r.test(t,root,image,t["grade"],"hidden-after",expect_pass=True,min_tests=t["qualification_min_tests"],debug=True)
        for a,b in (("before_repro","after_repro"),("before_regression","after_regression"),("before_grade","after_grade")):
            r.G(report[a]["counts"]["tests"]==report[b]["counts"]["tests"],"test discovery changed")
        if t["language"] in ("node","bun"):
            argv=["npm","run","typecheck"] if t["language"]=="node" else ["bun","run","typecheck"]
            rec,body=r.run(t,root,image,argv,timeout=420)
            print("ENGINEERING TYPECHECK",id,json.dumps(rec),flush=True);report["typecheck"]=rec
            if rec["exit"] or rec["timeout"] or rec["truncated"]:
                print("OFFLINE TYPECHECK DIAGNOSTIC",body[-16000:].decode(errors="replace"));raise ValueError("reference typecheck failed")
        else:report["typecheck"]=None
        r.G(r.lock_identity(root,t)==report["dependency"]["lock"],"dependency manifests changed")
        report["status"]="qualified"
        print("ENGINEERING QUALIFIED",json.dumps(report,sort_keys=True,separators=(",",":")),flush=True)
    except Exception as e:
        report["status"]="blocked";report["error"]=str(e)[:200]
        print("ENGINEERING BLOCKED",id,type(e).__name__,str(e)[:300],flush=True)
        raise
    finally:r.write(out/"qualification.json",report)
if __name__=="__main__":main()
