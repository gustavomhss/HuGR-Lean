"""Independent real-task baseline/reference, public and final grade. No model credentials/inference."""
import json,os,re,sys,difflib
from pathlib import Path
import runtime as r
from adapter import ARMS,render
ROOT=Path(__file__).resolve().parent
WORK=Path(os.environ["RUNNER_TEMP"])/"native-initial-context"
RESULT=WORK/"results";RESULT.mkdir(parents=True,exist_ok=True)
T=r.task(os.environ["TASK_ID"])
BASE=Path(os.environ["GITHUB_WORKSPACE"])/"source-base"
FIX=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix"
SOURCE=T["reference_sources"][0];req=json.loads((ROOT/"request.json").read_text())
ARM=os.environ.get("BLOCK_ARM","offline")
def out(label,data):
    r.write(RESULT/(label+".json"),data)
    print("DOT BLOCK "+label.upper(),json.dumps(data,sort_keys=True,separators=(",",":"),ensure_ascii=False),flush=True)
def summary(v):
    return {k:x for k,x in v.items() if k not in ("shown","native_full_text")}
def capture(record,raw,arms,argv):
    r.G(record["valid"] and record["sha256"]==r.sha(raw),"invalid test capture")
    return {"record":record,"raw":raw.decode("utf-8",errors="strict"),"views":{arm:render(raw,record,argv,arm) for arm in arms}}
def main():
    r.G(not any(os.getenv(x) for x in ("OPENROUTER_API_KEY","OPENAI_API_KEY","ANTHROPIC_API_KEY")),"unexpected model secret")
    r.G(os.environ["GITHUB_RUN_ATTEMPT"]=="1","no replay of attempt slot")
    mode=req["mode"];r.G(mode in ("offline","public","grade"),"unsupported mode")
    root=WORK/"base";tree=r.archive(BASE,T["base"],root)
    r.G(r.command("git","-C",str(FIX),"rev-parse","HEAD")==T["fixed"],"fixed checkout drift")
    image=r.resolve_image(T);deps=r.install(T,root,image);visible=r.overlay(T["visible"],BASE,FIX,root)
    original=(root/SOURCE).read_bytes()
    common={"mode":mode,"arm":ARM,"task_id":T["id"],"run":os.environ["GITHUB_RUN_ID"],"head":os.environ["GITHUB_SHA"],"request":req,"base":T["base"],"base_tree":tree,"source_sha256":r.sha(original),"image":image,"dependency":deps,"public_fixture":visible}
    if mode=="offline":
        r.G(ARM=="offline","bad qualification lane")
        # Two genuine fixed-argv captures before any coding: related baseline passing regression and real failure.
        pre,pre_raw=r.test(T,root,image,T["preflight"],"baseline-related-pass",expect_pass=True)
        repro,repro_raw=r.test(T,root,image,T["repro"],"baseline-real-repro",expect_pass=False)
        pre_cap=capture(pre,pre_raw,ARMS,T["preflight"]);repro_cap=capture(repro,repro_raw,ARMS,T["repro"])
        for cap in (pre_cap,repro_cap):
            vs=cap["views"]
            r.G(len({v["raw_sha256"] for v in vs.values()})==1 and len({v["raw_bytes"] for v in vs.values()})==1,"capture parity")
            r.G(vs["lean-cli"]["shown_bytes"]==vs["lean-mcp"]["shown_bytes"],"Lean presentation drift")
        r.G(len(pre_raw)<=24000 and len(repro_raw)<=24000,"initial capture exceeds recovery-page budget")
        for arm in ("lean-cli","lean-mcp"):
            v=pre_cap["views"][arm]
            r.G(v["transformed"] and v["native_full_verified"] and v["raw_bytes"]-v["shown_bytes"]>=1024 and (v["raw_bytes"]-v["shown_bytes"])*5>=v["raw_bytes"],"no material initial Lean treatment")
        pb,_=r.test(T,root,image,T["regression"],"baseline-public",expect_pass=False)
        oracle=r.overlay(T["oracle"],BASE,FIX,root)
        hb,_=r.test(T,root,image,T["grade"],"baseline-hidden",expect_pass=False,min_tests=T["qualification_min_tests"])
        ref=r.ref_source(T,FIX,root)
        pa,_=r.test(T,root,image,T["regression"],"reference-public",expect_pass=True)
        ha,_=r.test(T,root,image,T["grade"],"reference-hidden",expect_pass=True,min_tests=T["qualification_min_tests"])
        tc,_=r.run(T,root,image,["npm","run","typecheck"],timeout=300)
        r.G(tc["exit"]==0 and not tc["timeout"],"reference typecheck")
        r.G(pb["counts"]["tests"]==pa["counts"]["tests"] and hb["counts"]["tests"]==ha["counts"]["tests"],"test discovery drift")
        out("qualification",dict(common,oracle=oracle,reference_sources=ref,baseline_public=pb,baseline_hidden=hb,reference_public=pa,reference_hidden=ha,reference_typecheck=tc,initial_preflight=pre,initial_repro=repro,initial_views={"preflight":{k:summary(v) for k,v in pre_cap["views"].items()},"repro":{k:summary(v) for k,v in repro_cap["views"].items()}},qualified=True))
        # No reference output or hidden text delivered to any agent.
        out("preflight",pre_cap);out("repro",repro_cap);return
    r.G(ARM in ARMS,"bad arm")
    slot=req["slots"][ARM]
    candidate=(ROOT/"candidates"/T["id"]/(ARM+".ts")).read_bytes()
    r.G(0<len(candidate)<100000 and r.sha(candidate)==slot["candidate_sha256"] and r.sha(original)==req["baseline_sha256"],"candidate identity")
    r.G(req["qualified_run"]>0,"qualification absent")
    diff="".join(difflib.unified_diff(original.decode().splitlines(True),candidate.decode().splitlines(True),"a/"+SOURCE,"b/"+SOURCE))
    added="\n".join(x[1:] for x in diff.splitlines() if x.startswith("+") and not x.startswith("+++"))
    r.G(not re.search(r"benchmark[-_](?:oracle|visible)|node:child_process|node:fs|process\.env|OPENROUTER|OPENAI_API_KEY|\beval\s*\(",added,re.I),"oracle or environment access")
    (root/SOURCE).write_bytes(candidate)
    actual,buf=r.test(T,root,image,T["regression"],"candidate-public")
    res=dict(common,candidate_sha256=r.sha(candidate),patch_sha256=r.sha(diff.encode()),public=actual,public_passed=actual["success"])
    if mode=="public":
        r.G(slot["ordinal"] in (1,2),"test budget")
        out("public",dict(res,capture=capture(actual,buf,[ARM],T["regression"])));return
    r.G(mode=="grade" and slot["finished_utc"],"not sealed")
    oracle=r.overlay(T["oracle"],BASE,FIX,root)
    hidden,_=r.test(T,root,image,T["grade"],"candidate-hidden",min_tests=T["qualification_min_tests"])
    tc,_=r.run(T,root,image,["npm","run","typecheck"],timeout=300)
    res.update(oracle=oracle,hidden=hidden,typecheck=tc,changed=candidate!=original,passed=candidate!=original and actual["success"] and hidden["success"] and tc["exit"]==0 and not tc["timeout"] and actual["counts"]==req["expected_public"] and hidden["counts"]==req["expected_hidden"])
    out("grade",res)
if __name__=="__main__":main()
