"""Deterministic isolated task fixture and independent grader; never invokes an LLM."""
import json,os,re,sys
from pathlib import Path
import runtime as r
ROOT=Path(__file__).resolve().parent
WORK=Path(os.environ["RUNNER_TEMP"])/"dot-astra-r02"
RESULT=WORK/"results";RESULT.mkdir(parents=True,exist_ok=True)
T=r.task("orch-board-handoff")
BASE_REPO=Path(os.environ["GITHUB_WORKSPACE"])/"source-base"
FIX_REPO=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix"
SOURCE=T["reference_sources"][0];req=json.loads((ROOT/"request.json").read_text())
def out(label,data,*,public=False):
    r.write(RESULT/(label+".json"),data)
    print("DOT ASTRA "+label.upper(),json.dumps(data,sort_keys=True,separators=(",",":")),flush=True)
def main():
    r.G(not os.getenv("OPENROUTER_API_KEY") and not os.getenv("OPENAI_API_KEY"),"deterministic grader received model secret")
    r.G(os.environ["GITHUB_RUN_ATTEMPT"]=="1","do not reuse run attempt")
    mode=req["mode"];r.G(mode in ("offline","public","grade"),"unknown mode")
    root=WORK/"base";tree=r.archive(BASE_REPO,T["base"],root)
    r.G(r.command("git","-C",str(FIX_REPO),"rev-parse","HEAD")==T["fixed"],"fixed checkout drift")
    image=r.resolve_image(T);deps=r.install(T,root,image);public=r.overlay(T["visible"],BASE_REPO,FIX_REPO,root)
    start=(root/SOURCE).read_bytes();href=(FIX_REPO/SOURCE).read_bytes()
    common={"mode":mode,"run":os.environ["GITHUB_RUN_ID"],"head":os.environ["GITHUB_SHA"],"request":req,"base":T["base"],"base_tree":tree,"source_sha256":r.sha(start),"image":image,"dependency":deps,"public_fixture":public}
    if mode=="offline":
        pb,_=r.test(T,root,image,T["regression"],"baseline-public",expect_pass=False)
        oracle=r.overlay(T["oracle"],BASE_REPO,FIX_REPO,root)
        hb,_=r.test(T,root,image,T["grade"],"baseline-hidden",expect_pass=False,min_tests=T["qualification_min_tests"])
        (root/SOURCE).write_bytes(href)
        pa,_=r.test(T,root,image,T["regression"],"reference-public",expect_pass=True)
        ha,_=r.test(T,root,image,T["grade"],"reference-hidden",expect_pass=True,min_tests=T["qualification_min_tests"])
        r.G(pb["counts"]["tests"]==pa["counts"]["tests"] and hb["counts"]["tests"]==ha["counts"]["tests"],"test discovery changed")
        r.G(pb["counts"]["failed"]>0 and hb["counts"]["failed"]>0,"no baseline failure")
        tc,_=r.run(T,root,image,["bun","run","typecheck"],timeout=300)
        r.G(tc["exit"]==0 and not tc["timeout"],"reference typecheck failed")
        out("qualification",dict(common,reference_typecheck=tc,oracle=oracle,reference_source_sha256=r.sha(href),baseline_public=pb,baseline_hidden=hb,reference_public=pa,reference_hidden=ha,qualified=True));return
    candidate=(ROOT/"candidate.ts").read_bytes()
    r.G(0<len(candidate)<100000 and r.sha(candidate)==req["candidate_sha256"] and r.sha(start)==req["baseline_sha256"],"candidate identity")
    r.G(candidate!=start and req["ordinal"] in (1,2),"empty patch or out of public-test budget")
    import difflib
    diff="".join(difflib.unified_diff(start.decode().splitlines(True),candidate.decode().splitlines(True),"a/"+SOURCE,"b/"+SOURCE))
    added="\n".join(x[1:] for x in diff.splitlines() if x.startswith("+") and not x.startswith("+++"))
    r.G(not re.search(r"benchmark[-_](?:oracle|visible)|node:child_process|process\.env|OPENROUTER|OPENAI_API_KEY",added,re.I),"oracle or environment access")
    (root/SOURCE).write_bytes(candidate)
    actual,buf=r.test(T,root,image,T["regression"],"candidate-public")
    res=dict(common,candidate_sha256=r.sha(candidate),patch_sha256=r.sha(diff.encode()),public=actual,public_passed=actual["success"])
    if mode=="public":
        # Only public results may reach solver, exact bounded bytes encoded as UTF-8.
        res["solver_output"]=buf[:16384].decode("utf-8",errors="replace")
        res["solver_output_truncated"]=len(buf)>16384
        out("public",res);return
    # Grader runs after solver is done. Hidden raw outputs never logged or delivered.
    oracle=r.overlay(T["oracle"],BASE_REPO,FIX_REPO,root)
    h,_=r.test(T,root,image,T["grade"],"candidate-hidden",min_tests=T["qualification_min_tests"])
    tc,_=r.run(T,root,image,["bun","run","typecheck"],timeout=300)
    res.update(oracle=oracle,hidden=h,typecheck=tc,passed=tc["exit"]==0 and not tc["timeout"] and actual["success"] and h["success"] and actual["counts"]==req["expected_public"] and h["counts"]==req["expected_hidden"])
    out("grade",res)
if __name__=="__main__":main()
