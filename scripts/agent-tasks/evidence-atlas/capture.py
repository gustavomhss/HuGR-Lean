"""Acquire only original public observations. No treatment or model code in this phase."""
import argparse,hashlib,io,json,os,pathlib,re,shutil,subprocess,sys,tempfile,time
from rubric import eligible,facts,sha,compact
P=pathlib.Path
ROOT=P(__file__).resolve().parent
PLAN=P(os.environ["GITHUB_WORKSPACE"])/"docs/benchmark/evidence-atlas/plan.json"
def load():return json.loads(PLAN.read_text())
def write(p,o):p.write_text(json.dumps(o,sort_keys=True,indent=2,ensure_ascii=False)+"\n")
def run(argv,cwd,env,timeout=240):
    with tempfile.TemporaryFile() as f:
        t=time.monotonic()
        try:
            p=subprocess.run(argv,cwd=cwd,env=env,stdout=f,stderr=subprocess.STDOUT,timeout=timeout,check=False)
            status="complete";ex=p.returncode
        except subprocess.TimeoutExpired:status="timeout";ex=None
        except OSError:status="exec_error";ex=None
        f.seek(0,2);n=f.tell();f.seek(0)
        # Original is never printed. Large incomplete captures are ineligible.
        b=f.read(2097153)
        if n>2097152:status="oversize";b=None
        return status,ex,b,round(time.monotonic()-t,3),n
def setup_call(argv,cwd,env,timeout=300):
    s,e,b,_,n=run(argv,cwd,env,timeout)
    if s!="complete" or e!=0:raise RuntimeError("setup stage failed: "+argv[0]+" "+s+" "+str(e))
    return b
def base_env(home):
    # No token, credential, or host home passed to producers.
    env={"PATH":os.environ["PATH"],"HOME":str(home),"LANG":"C.UTF-8","LC_ALL":"C.UTF-8","CI":"1","NO_COLOR":"1","TERM":"dumb","GIT_CONFIG_NOSYSTEM":"1","GIT_TERMINAL_PROMPT":"0","PIP_DISABLE_PIP_VERSION_CHECK":"1","PIP_NO_INPUT":"1"}
    for k in ("RUSTUP_HOME",):
        if os.environ.get(k):env[k]=os.environ[k]
    return env
def clone(src,repo,env):
    repo.mkdir()
    for cmd in (["git","init","-q"],["git","remote","add","origin","https://github.com/"+src["repo"]+".git"],["git","fetch","--depth=40","--no-tags","origin",src["commit"]],["git","checkout","--detach","-q","FETCH_HEAD"]):
        setup_call(cmd,repo,env)
    assert setup_call(["git","rev-parse","HEAD"],repo,env).decode().strip()==src["commit"]
def setup(src,repo,home,env):
    lang=src["language"];meta={}
    if lang=="go":
        env.update({"GOTOOLCHAIN":"local","GOPATH":str(home/"go"),"GOCACHE":str(home/"gocache")})
        setup_call(["go","mod","download"],repo,env)
        env.update({"GOPROXY":"off","GOSUMDB":"off"})
        for p in ("go.mod","go.sum"):
            if (repo/p).is_file():meta[p]=sha((repo/p).read_bytes())
        meta["runtime"]=setup_call(["go","version"],repo,env).decode().strip()
    elif lang=="python":
        v=home/"venv";setup_call([sys.executable,"-m","venv",str(v)],repo,env)
        env["PATH"]=str(v/"bin")+os.pathsep+env["PATH"];env["PYTHONPATH"]=str(repo/"src")
        setup_call(["python","-m","pip","install","--no-deps","-r","requirements/tests.txt","flit_core==3.11.0","wheel==0.45.1"],repo,env)
        meta["requirements_sha"]=sha((repo/"requirements/tests.txt").read_bytes())
        meta["package_freeze_sha"]=sha(setup_call(["python","-m","pip","freeze","--all"],repo,env))
        meta["runtime"]=setup_call(["python","--version"],repo,env).decode().strip()
    elif lang=="rust":
        env["CARGO_HOME"]=str(home/"cargo")
        setup_call(["cargo","generate-lockfile"],repo,env);setup_call(["cargo","fetch","--locked"],repo,env)
        meta["lock_sha"]=sha((repo/"Cargo.lock").read_bytes())
        meta["runtime"]=setup_call(["rustc","--version"],repo,env).decode().strip()
        env["CARGO_NET_OFFLINE"]="true"
    elif lang=="node":
        deps=home/"deps";deps.mkdir()
        setup_call(["npm","install","--prefix",str(deps),"--save-exact","--ignore-scripts","--no-audit","--no-fund","@matteo.collina/tspl@0.1.1","formdata-node@6.0.3"],repo,env)
        meta["lock_sha"]=sha((deps/"package-lock.json").read_bytes());env["NODE_PATH"]=str(deps/"node_modules")
        meta["runtime"]=setup_call(["node","--version"],repo,env).decode().strip()
    else:meta["runtime"]=setup_call(["bash","--version"],repo,env).decode().splitlines()[0]
    meta["versioned_producer"]=src["commit"];return meta
def record(out,slot,src,status,ex,b,seconds,n,meta):
    row={**slot,"repository":src["repo"],"source_commit":src["commit"],"source_tag":src["tag"],"status":status,"exit":ex,"raw_bytes":n,"seconds":seconds,"setup":meta,"raw_sha256":None}
    if status=="complete" and b is not None:
        why=eligible(b)
        if why:row["status"]=why
        else:
            row["raw_sha256"]=sha(b)
            label,stats=facts(b,slot["stratum"]);row["rubric"]=stats
            # only public-source observation files, screened before temporary artifact retention
            (out/(slot["id"]+".bin")).write_bytes(b)
    write(out/(slot["id"]+".json"),row)
    print("RAW SLOT",slot["id"],row["status"],"exit",ex,"bytes",n,flush=True)
def native(src,plan,out):
    with tempfile.TemporaryDirectory(prefix="atlas-acq-") as td:
        root=P(td);repo=root/"repo";home=root/"home";home.mkdir();env=base_env(home)
        slots=[s for s in plan["slots"] if s["source"]==src["id"]];assert len(slots)==10
        try:
            clone(src,repo,env);meta=setup(src,repo,home,env)
        except Exception as e:
            # No producer output or secrets are printed.
            print("UNAVAILABLE_SETUP",src["id"],type(e).__name__,flush=True)
            for s in slots:record(out,s,src,"unavailable_setup",None,None,0,0,{"stage":type(e).__name__})
            return
        for s in slots:
            status,ex,b,elapsed,n=run(s["argv"],repo,env,plan["commandTimeoutSeconds"])
            record(out,s,src,status,ex,b,elapsed,n,meta)
def logdx(src,plan,out):
    with tempfile.TemporaryDirectory(prefix="atlas-logdx-") as td:
        root=P(td);repo=root/"repo";home=root/"home";home.mkdir();env=base_env(home)
        clone(src,repo,env)
        selected=[];excluded=[];seen_id=set();seen_hash=set()
        for meta in sorted((repo/"cases").rglob("case.json")):
            try:
                d=json.loads(meta.read_text());id=d["case_id"];p=meta.parent/"raw.log"
                if not re.fullmatch(r"[A-Za-z0-9_.-]+",id) or not p.is_file():continue
                risk=re.search(r"(?i)\b(?:CVE[- ]|security|exploit|malware|credentials?|vulnerabilit|penetration)\b",compact(d))
                if d.get("source")!="github_actions" or risk or p.stat().st_size>plan["maxBytes"]:
                    excluded.append({"case":id,"reason":"source_or_safety_or_size"});continue
                b=p.read_bytes();why=eligible(b)
                if why:excluded.append({"case":id,"reason":why});continue
                h=sha(b)
                if id in seen_id or h in seen_hash:excluded.append({"case":id,"reason":"duplicate_identity_or_raw"});continue
                seen_id.add(id);seen_hash.add(h)
                selected.append((sha((plan["archived_failure_selection"]["seed"]+id).encode()),id,p,b,d))
            except (ValueError,KeyError,OSError):excluded.append({"reason":"invalid_metadata"})
        selected.sort(key=lambda x:(x[0],x[1]))
        write(out/"logdx-selection.json",{"eligible":len(selected),"chosen":[x[1] for x in selected[:20]],"exclusions":excluded})
        for index in range(20):
            slot={"id":f"ci-failure-{index+1:02d}","source":"logdx","stratum":"failure","argv":["cat","atlas-ci-capture.log"],"kind":"archived_ci_log_read"}
            if index>=len(selected):
                record(out,slot,src,"unavailable_public_case",None,None,0,0,{});continue
            rank,id,p,b,d=selected[index]
            meta={"case_id":id,"source_path":str(p.relative_to(repo)),"upstream_repo":d.get("repo"),"framework":d.get("framework"),"failure_category":d.get("failure_category"),"license":"CC-BY-4.0","original_job_failed":True,"original_process_exit":"unknown","read_exit":0}
            record(out,slot,src,"complete",0,b,0,len(b),meta)
def main():
    a=argparse.ArgumentParser();a.add_argument("--source",required=True);a.add_argument("--out",required=True);args=a.parse_args()
    plan=load();src=next(s for s in plan["sources"] if s["id"]==args.source);out=P(args.out);out.mkdir(parents=True,exist_ok=False)
    if src["id"]=="logdx":logdx(src,plan,out)
    else:native(src,plan,out)
if __name__=="__main__":main()
