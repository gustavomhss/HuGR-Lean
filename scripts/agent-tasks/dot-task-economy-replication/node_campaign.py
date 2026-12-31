"""Native Dot task-level replication. Hermetic Node candidate test and hidden grade; no inference."""
import os,json,sys,re,difflib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
PRIOR=Path(os.environ["GITHUB_WORKSPACE"])/"prior326"
sys.path.insert(0,str(PRIOR/"scripts/agent-tasks/dot-initial-context"))
import runtime as r
from adapter import render,ARMS
WORK=Path(os.environ["RUNNER_TEMP"])/"task-economy-repl";OUT=WORK/"results";OUT.mkdir(parents=True,exist_ok=True)
T=r.task(os.environ["TASK_ID"]);BASE=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";FIX=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix"
req=json.loads((ROOT/"request.json").read_text());ARM=os.environ["BLOCK_ARM"]
def out(label,data):
    r.write(OUT/(label+".json"),data)
    print("TASK REPL "+label.upper(),json.dumps(data,sort_keys=True,separators=(",",":"),ensure_ascii=False),flush=True)
def main():
    assert os.environ["GITHUB_RUN_ATTEMPT"]=="1" and req["mode"] in ("public","grade") and req["task_id"]==T["id"] and ARM in ARMS
    assert not any(os.getenv(x) for x in ("OPENROUTER_API_KEY","OPENAI_API_KEY","ANTHROPIC_API_KEY"))
    root=WORK/"base";tree=r.archive(BASE,T["base"],root)
    assert r.command("git","-C",str(FIX),"rev-parse","HEAD")==T["fixed"]
    image=r.resolve_image(T);dep=r.install(T,root,image);visible=r.overlay(T["visible"],BASE,FIX,root)
    src=T["reference_sources"][0];original=(root/src).read_bytes();slot=req["slots"][ARM]
    assert r.sha(original)==req["baseline_sha256"] and dep["lock"]==req["lock"] and image==req["image"] and visible==req["public_fixture"]
    candidate=(ROOT/"candidates"/slot["slot"]/"0.ts").read_bytes()
    assert r.sha(candidate)==slot["candidate_sha256"][src]
    diff="".join(difflib.unified_diff(original.decode().splitlines(True),candidate.decode().splitlines(True),"a/"+src,"b/"+src))
    added="\n".join(x[1:] for x in diff.splitlines() if x.startswith("+") and not x.startswith("+++"))
    assert not re.search(r"benchmark[-_](?:oracle|visible)|node:child_process|node:fs|process\.env|OPENROUTER|OPENAI_API_KEY|\beval\s*\(",added,re.I)
    (root/src).write_bytes(candidate)
    actual,raw=r.test(T,root,image,T["regression"],"candidate-public")
    common={"task_id":T["id"],"arm":ARM,"mode":req["mode"],"run":os.environ["GITHUB_RUN_ID"],"head":os.environ["GITHUB_SHA"],"slot":slot["slot"],"request":req,
       "candidate_sha256":{src:r.sha(candidate)},"source_sha256":r.sha(original),"base_tree":tree,"dependency":dep,"image":image,"public_fixture":visible}
    if req["mode"]=="public":
        assert actual["valid"] and not actual["truncated"] and not actual["timeout"]
        cap={"record":actual,"raw":raw.decode("utf-8",errors="strict"),"views":{ARM:render(raw,actual,T["regression"],ARM)}}
        out("public",dict(common,captures=[cap],passed=actual["success"]))
        return
    oracle=r.overlay(T["oracle"],BASE,FIX,root);assert oracle==req["oracle"]
    hidden,_=r.test(T,root,image,T["grade"],"candidate-hidden",min_tests=T["qualification_min_tests"])
    tc,_=r.run(T,root,image,["npm","run","typecheck"],timeout=300)
    passed=candidate!=original and actual["success"] and hidden["success"] and tc["exit"]==0 and not tc["timeout"] and actual["counts"]==req["expected_public"] and hidden["counts"]==req["expected_hidden"]
    out("grade",dict(common,oracle=oracle,public=[actual],hidden=[hidden],typecheck=tc,passed=passed))
if __name__=="__main__":main()
