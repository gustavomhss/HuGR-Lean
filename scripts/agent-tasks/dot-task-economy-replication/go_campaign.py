"""Go real-task qualification/grade, deterministic GitHub runner only."""
import os,json,sys,hashlib,re,subprocess,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parent
PRIOR=Path(os.environ["GITHUB_WORKSPACE"])/"prior326"
sys.path.insert(0,str(PRIOR/"scripts/agent-tasks/dot-initial-context"))
import runtime as r
# Reuse the exact audited adapter with only the whitelisted executable generalized.
sys.path.insert(0,str(ROOT))
from go_adapter import ARMS,render
TASK=next(t for t in json.loads((ROOT/"tasks.json").read_text()) if t["id"]==os.environ["TASK_ID"])
BASE=Path(os.environ["GITHUB_WORKSPACE"])/"source-base";FIX=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix"
WORK=Path(os.environ["RUNNER_TEMP"])/"task-economy-repl"
OUT=WORK/"results";OUT.mkdir(parents=True,exist_ok=True)
ARGV=["go","test","-v","-count=1","."]
ARM=os.getenv("BLOCK_ARM","offline");req=json.loads((ROOT/"request.json").read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def safe(cmd,cwd=None,timeout=240,capture=True):
    p=subprocess.run(cmd,cwd=cwd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=timeout)
    if p.returncode!=0:raise RuntimeError("trusted command failed: "+cmd[0]+" exit "+str(p.returncode)+"\n"+p.stdout.decode(errors="replace")[-2000:])
    return p.stdout.decode().strip()
def out(label,obj):r.write(OUT/(label+".json"),obj);print("TASK REPL "+label.upper()+" "+json.dumps(obj,separators=(",",":"),sort_keys=True,ensure_ascii=False),flush=True)
def setup():
    assert r.command("git","-C",str(BASE),"rev-parse","HEAD")==TASK["base"] and r.command("git","-C",str(FIX),"rev-parse","HEAD")==TASK["fixed"]
    root=WORK/"fixture";tree=r.archive(BASE,TASK["base"],root)
    lock={x:sha((root/x).read_bytes()) for x in ("go.mod","go.sum")}
    # Official exact toolchain image; freeze digest in qualification and require the same for all later jobs.
    tag="golang:"+TASK["go"]+"-bookworm"
    safe(["docker","pull",tag],timeout=300)
    digest=safe(["docker","image","inspect","--format","{{index .RepoDigests 0}}",tag])
    assert digest.startswith("golang@sha256:") and re.fullmatch(r"golang@sha256:[a-f0-9]{64}",digest)
    mod=WORK/"gomod";cache=WORK/"gocache";mod.mkdir();cache.mkdir()
    common=["docker","run","--rm","--user",f"{os.getuid()}:{os.getgid()}","--cap-drop","ALL","--security-opt","no-new-privileges",
         "--mount",f"type=bind,src={root},dst=/src,readonly","--mount",f"type=bind,src={mod},dst=/gomod",
         "--mount",f"type=bind,src={cache},dst=/gocache","-e","HOME=/tmp","-e","GOTOOLCHAIN=local","-e","GOMODCACHE=/gomod","-e","GOCACHE=/gocache"]
    safe(common+["-w","/src",digest,"go","mod","download"],timeout=300)
    # Only local unit-test subprocesses/loopback. No external connectivity or provider credentials.
    isolated=common+["--network","none","-e","GOPROXY=off","-e","GOSUMDB=off"]
    ver=safe(isolated+["-w","/src",digest,"go","version"])
    assert "go"+TASK["go"]+" " in ver
    return root,tree,lock,digest,isolated
def pass_counts(raw):
    text=raw.decode("utf-8",errors="strict")
    counts={k:len(re.findall(r"(?m)^\s*--- "+lab+r": ",text)) for k,lab in (("passed","PASS"),("failed","FAIL"),("skipped","SKIP"))}
    counts["tests"]=sum(counts.values())
    return counts
def run(root,digest,isolated,pkg,extra=None):
    cmd=isolated+["-w","/src/"+pkg,digest,*ARGV,*list(extra or [])]
    p=subprocess.run(cmd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=240)
    raw=p.stdout;counts=pass_counts(raw);assert len(raw)<=65536,"capture larger than 64 KiB"
    record={"bytes":len(raw),"sha256":sha(raw),"exit":p.returncode,"timeout":False,"truncated":False,
            "counts":counts,"valid":counts["tests"]>0,"success":p.returncode==0,"package":pkg,"argv":ARGV+list(extra or [])}
    return record,raw
def capture(rec,raw,arms):
    assert rec["valid"],"no actual test cases in capture"
    return {"record":rec,"raw":raw.decode(),"views":{a:render(raw,rec,rec["argv"],a) for a in arms}}
def snapshot(root):
    return {s:sha((root/s).read_bytes()) for s in TASK["sources"]}
def install_public(root):
    p=root/TASK["public_fixture"];assert not p.exists()
    p.write_bytes((ROOT/"fixtures"/TASK["snippet"]).read_bytes())
    return {TASK["public_fixture"]:sha(p.read_bytes())}
def apply_ref(root,source_files):
    for s in source_files:
        assert (FIX/s).is_file() and (root/s).is_file()
        (root/s).write_bytes((FIX/s).read_bytes())
    return {s:sha((root/s).read_bytes()) for s in source_files}
def public_all(root,digest,isolated,arms):
    return [capture(*run(root,digest,isolated,pkg),arms) for pkg in TASK["packages"]]
def summarize(c):return {"record":c["record"],"views":{a:{k:v for k,v in s.items() if k not in ("shown","native_full_text")} for a,s in c["views"].items()}}
def main():
    assert not any(os.getenv(x) for x in ("OPENROUTER_API_KEY","OPENAI_API_KEY","ANTHROPIC_API_KEY"))
    assert os.environ["GITHUB_RUN_ATTEMPT"]=="1"
    root,tree,lock,digest,isolated=setup();orig=snapshot(root)
    common={"task_id":TASK["id"],"arm":ARM,"mode":req["mode"],"run":os.environ["GITHUB_RUN_ID"],"head":os.environ["GITHUB_SHA"],
            "base":TASK["base"],"fixed":TASK["fixed"],"base_tree":tree,"lock":lock,"image":digest,"source_sha256":orig}
    if req["mode"]=="offline":
        pre=[capture(*run(root,digest,isolated,pkg),ARMS) for pkg in TASK["preflight"]]
        assert all(x["record"]["success"] for x in pre),"historical baseline related suite not green"
        public_fixture=install_public(root)
        rec,raw=run(root,digest,isolated,TASK["repro"],["-run","TestBenchmark"])
        assert not rec["success"] and rec["counts"]["failed"]>0,"public reproduction not failing"
        repro=capture(rec,raw,ARMS)
        base=public_all(root,digest,isolated,["raw"])
        assert any(not x["record"]["success"] for x in base)
        assert snapshot(root)==orig
        refs=apply_ref(root,TASK["sources"]);assert refs!=orig
        reference=public_all(root,digest,isolated,["raw"])
        assert all(c["record"]["success"] for c in reference)
        assert all(x["record"]["counts"]["tests"]==y["record"]["counts"]["tests"] for x,y in zip(base,reference))
        oracle=apply_ref(root,TASK["fixtures"])
        hidden=[run(root,digest,isolated,pkg)[0] for pkg in TASK["packages"]]
        assert all(x["success"] for x in hidden)
        # Independent native receipt exactness; genuine related complete PASS capture must offer a material treatment.
        material=all(any(v["views"][a]["transformed"] and v["views"][a]["native_full_verified"] is True and
                     v["views"][a]["raw_bytes"]-v["views"][a]["shown_bytes"]>=1024 and
                     v["views"][a]["shown_bytes"]*5<=v["views"][a]["raw_bytes"]*4 for v in pre) for a in ("lean-cli","lean-mcp"))
        q={**common,"public_fixture":public_fixture,"reference_sources":refs,"oracle":oracle,"baseline_public":[x["record"] for x in base],
            "reference_public":[x["record"] for x in reference],"reference_hidden":hidden,"preflight":[summarize(x) for x in pre],
            "repro":summarize(repro),"qualified":material,"qualification_reason":"material actual related passing capture" if material else "no material initial Lean transformation"}
        out("qualification",q)
        # Only pre-fix public observations/actual public captures go in artifacts. No hidden text.
        r.write(OUT/"preflight.json",pre);r.write(OUT/"repro.json",repro)
        # Public, source-fixture test evidence only; no hidden output.
        for i,c in enumerate(pre):print("TASK ECON PREFLIGHT "+json.dumps({"index":i,"capture":c},separators=(",",":"),ensure_ascii=False),flush=True)
        print("TASK ECON REPRO "+json.dumps(repro,separators=(",",":"),ensure_ascii=False),flush=True)
        print("TASK ECON GATE "+json.dumps({"task":TASK["id"],"qualified":material,"preflight":[{"package":c["record"]["package"],"views":{a:{"raw":v["raw_bytes"],"shown":v["shown_bytes"],"recall":v["native_full_verified"]} for a,v in c["views"].items()}} for c in pre]},sort_keys=True),flush=True)
        return
    assert req["mode"] in ("public","grade") and req["task_id"]==TASK["id"] and ARM in ARMS
    slot=req["slots"][ARM];common.update(request=req,slot=slot["slot"])
    assert req["image"]==digest and req["lock"]==lock and req["source_sha256"]==orig
    visible=install_public(root);assert visible==req["public_fixture"]
    files={}
    for idx,s in enumerate(TASK["sources"]):
        candidate=(ROOT/"candidates"/slot["slot"]/(str(idx)+".go")).read_bytes()
        assert 0<len(candidate)<=200000 and sha(candidate)==slot["candidate_sha256"][s]
        (root/s).write_bytes(candidate);files[s]=sha(candidate)
    observed=public_all(root,digest,isolated,[ARM] if req["mode"]=="public" else ["raw"])
    if req["mode"]=="public":
        out("public",{**common,"candidate_sha256":files,"captures":observed,"passed":all(c["record"]["success"] for c in observed)})
    else:
        oracle=apply_ref(root,TASK["fixtures"]);assert oracle==req["oracle"]
        hidden=[run(root,digest,isolated,pkg)[0] for pkg in TASK["packages"]]
        public=[c["record"] for c in observed];passed=files!=orig and all(c["success"] for c in public+hidden) and [x["counts"] for x in public]==req["expected_public"] and [x["counts"] for x in hidden]==req["expected_hidden"]
        out("grade",{**common,"candidate_sha256":files,"public":public,"hidden":hidden,"passed":passed})
if __name__=="__main__":main()
