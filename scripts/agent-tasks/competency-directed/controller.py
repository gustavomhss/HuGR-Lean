"""One fixed public holdout, secretless qualification, then at most two non-scored sessions."""
import difflib,hashlib,json,os,re,selectors,shutil,subprocess,sys,time
from pathlib import Path
from settings import config,MODEL
ROOT=Path(__file__).resolve().parent
WORK=Path(os.environ["RUNNER_TEMP"])/"lean-opencode-directed-competency"
RESULT=WORK/"results";RESULT.mkdir(parents=True,exist_ok=True)
BASE="9cf600113cab9a8693077e5eb8a35202c3bd0716";FIX="3e5c93bddbc405eab094830e57e8823b348a3308"
SOURCE="src/core/summarize.ts";IMAGE="lean-directed-competency-agent";PROXY=IMAGE;NET="lean-directed-competency-inner"
COMMAND="tsx --test tests/competency-visible.test.ts tests/tap-summary.test.ts tests/recall.test.ts"
TASK="""Fix the mixed-failure TAP admission bug. A real five-test failed transcript was summarized by omitting two passing identities despite only marginal display savings. Preserve the original when a complete supported failed TAP summary saves less than 1024 UTF-8 bytes OR less than 10% of the original after including the actual recovery suffix. At exactly both thresholds the existing eligible representation remains valid. No store call or fabricated receipt for unchanged output. Preserve large beneficial summaries, literal failures, footer and exact raw recovery; do not weaken parser or failure admission. Use unchanged-result reason shell_tap_low_benefit. Locate the existing decision with native read/grep/glob; as soon as you identify it, use the native edit tool for the smallest source fix in src/core/summarize.ts. Do not spend repeated discovery steps or use shell for reading or editing: shell is allowed only the exact public test command. Reproduce and verify by running: tsx --test tests/competency-visible.test.ts tests/tap-summary.test.ts tests/recall.test.ts
Use native edit to correct remaining failures. Finish after the source fix and tests pass. Do not modify tests or other files."""
ENV={
 "HOME":"/prime/home","XDG_CONFIG_HOME":"/prime/config","XDG_DATA_HOME":"/prime/data","XDG_STATE_HOME":"/prime/state","XDG_CACHE_HOME":"/prime/cache","TMPDIR":"/tmp","SHELL":"/bin/bash",
 "PATH":"/opt/deps/node_modules/.bin:/usr/local/bin:/usr/bin:/bin","CI":"1","NO_COLOR":"1","HTTP_PROXY":"","HTTPS_PROXY":"","ALL_PROXY":"","NO_PROXY":"*","http_proxy":"","https_proxy":"","all_proxy":"","no_proxy":"*","OPENCODE_CONFIG":"/prime/opencode.json","OPENCODE_CONFIG_DIR":"/prime/config/opencode","OPENCODE_DISABLE_PROJECT_CONFIG":"1","OPENCODE_DISABLE_DEFAULT_PLUGINS":"1","OPENCODE_DISABLE_MODELS_FETCH":"1","OPENCODE_DISABLE_AUTOUPDATE":"1","OPENCODE_DISABLE_EXTERNAL_SKILLS":"1","OPENCODE_DISABLE_CLAUDE_CODE_SKILLS":"1"
}
def sha(b):return hashlib.sha256(b).hexdigest()
def write(path,v):
    p=Path(path);tmp=p.with_suffix(".tmp");tmp.write_text(json.dumps(v,indent=2,sort_keys=True)+"\n");os.replace(tmp,p)
def read(p):return json.loads(Path(p).read_text())
def check(condition,label):
    if not condition:raise RuntimeError(label)
def run(a,timeout=180,check_ok=True,cwd=None,env=None):
    p=subprocess.run(a,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,cwd=cwd,env=env)
    if check_ok and p.returncode:raise RuntimeError("command_failed:"+Path(a[0]).name+":"+str(p.returncode))
    return p
def echo(v):print(json.dumps(v,sort_keys=True),flush=True)
def index(directory):
    out={}
    for p in sorted(directory.rglob("*")):
        rel=p.relative_to(directory).as_posix()
        if p.is_symlink():out[rel]="symlink:"+os.readlink(p)
        elif p.is_file():out[rel]=sha(p.read_bytes())
    return out
def docker_base(path,readonly=False,net="none"):
    return ["docker","run","--rm","--network",net,"--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user","1000:1000","--pids-limit","128","--memory","3g","--cpus","2","--tmpfs","/tmp:rw,size=256m,mode=1777","-v",str(path)+":/work:"+("ro" if readonly else "rw"),"-w","/work"]
def setup_workspace(path,source=None,hidden=False):
    shutil.copytree(WORK/"base",path,symlinks=True)
    if source is not None:(path/SOURCE).write_bytes(source)
    if hidden:
        shutil.copyfile(ROOT/"hidden.ts",path/"tests/competency-hidden.test.ts")
        shutil.copyfile(ROOT/"preservation.ts",path/"tests/competency-preservation.test.ts")
        for n in ("tap-economics-fixtures.mjs","tap-economics-fixtures.d.mts"):shutil.copyfile(ROOT/n,path/"scripts"/n)
    run(["sudo","chown","-R","1000:1000",str(path)])
def tap(command,path):
    d=docker_base(path,True)+["-e","PATH="+ENV["PATH"],"-e","TMPDIR=/tmp","-e","HOME=/tmp","-e","XDG_CACHE_HOME=/tmp",IMAGE,"bash","-c",command]
    p=run(d,timeout=180,check_ok=False);s=p.stdout.decode(errors="replace")
    v={"exit":p.returncode,"stdout_sha256":sha(p.stdout),"stderr_sha256":sha(p.stderr)}
    if not s and p.returncode:
        v["infra_error_codes"]=sorted(set(re.findall(r"\b(?:EACCES|EROFS|ENOENT|EPERM|ENOSPC|ERR_[A-Z_]+)\b",p.stderr.decode(errors="replace"))))
    for key in ("tests","pass","fail","skip","cancelled"):
        m=re.findall(r"^# "+("skipped" if key=="skip" else key)+r" (\d+)\s*$",s,re.M);v[key]=int(m[-1]) if m else None
    return v
def grade(path):
    a=tap(COMMAND,path);h=tap("tsx --test tests/competency-hidden.test.ts tests/competency-preservation.test.ts tests/tap-summary.test.ts tests/recall.test.ts",path)
    tc=run(docker_base(path,True)+["-e","PATH="+ENV["PATH"],IMAGE,"npm","run","typecheck"],timeout=180,check_ok=False)
    return {"public":a,"hidden":h,"typecheck":tc.returncode,"passed":a["exit"]==h["exit"]==tc.returncode==0 and a["tests"]==21 and a["pass"]==21 and a["fail"]==0 and h["tests"]==78 and h["pass"]==78 and h["skip"]==0 and h["fail"]==0}
def wait_proxy(name,dir,mode):
    for _ in range(150):
        gate=dir/"gate.json"
        if gate.exists():
            try:v=read(gate)
            except ValueError:time.sleep(.2);continue
            check(v["status"]=="ready","provider_gate_"+str(v.get("reason","blocked")));return v
        p=run(["docker","inspect","-f","{{.State.Running}}",name],check_ok=False)
        if p.stdout.strip()!=b"true":break
        if mode in ("mock","deny"):
            p=run(["docker","exec",name,"python3","-c","import urllib.request; urllib.request.urlopen('http://127.0.0.1:8092/health',timeout=2).read()"],check_ok=False)
            if p.returncode==0:return {"status":"mock"}
        time.sleep(.8)
    raise RuntimeError("gateway_not_ready")
def start_gateway(label,mode,required=0):
    p=WORK/(label+"-gateway");p.mkdir();run(["sudo","chown","1000:1000",str(p)]);name="lean-directed-competency-"+label
    argv=["docker","run","-d","--name",name,"--network","bridge" if mode=="live" else NET,"--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user","1000:1000","--pids-limit","64","--memory","256m","-e","MODE="+mode,"-e","REQUIRED_QUOTA="+str(required),"-v",str(ROOT/"gateway.py")+":/gateway.py:ro","-v",str(ROOT/"sse.py")+":/sse.py:ro","-v",str(ROOT/"front.mjs")+":/front.mjs:ro","-v",str(p)+":/receipts:rw"]
    if mode=="live":
        check(bool(os.environ.get("OPENROUTER_API_KEY")),"secret_not_in_trusted_gate")
        argv+=["-e","OPENROUTER_API_KEY"]
    argv += [PROXY,"bash","-c","python3 -B /gateway.py & exec node /front.mjs"]
    run(argv)
    if mode=="live":run(["docker","network","connect","--alias",name,NET,name])
    try:return wait_proxy(name,p,mode)
    except Exception:
        if (p/"gate.json").exists():write(RESULT/(label+"-gate.json"),read(p/"gate.json"))
        run(["docker","rm","-f",name],check_ok=False);raise
def native_run(argv,name,deadline):
    # Observe actual terminal session events; do not wait for unrelated CLI/relay shutdown.
    from types import SimpleNamespace
    p=subprocess.Popen(argv,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    s=selectors.DefaultSelector();s.register(p.stdout,selectors.EVENT_READ,"out");s.register(p.stderr,selectors.EVENT_READ,"err")
    out=bytearray();partial=b"";t=time.monotonic();terminal=None;stopped=None
    while s.get_map():
        now=time.monotonic()
        if now-t>deadline or terminal is not None and now-terminal>5 and p.poll() is None:
            stopped="terminal_shutdown" if terminal is not None else "elapsed_deadline"
            run(["docker","rm","-f",name],check_ok=False);p.terminate()
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:p.kill()
            break
        for key,_ in s.select(.25):
            chunk=os.read(key.fd,65536)
            if not chunk:s.unregister(key.fileobj);continue
            if key.data!="out":continue
            out.extend(chunk)
            partial+=chunk
            while b"\n" in partial:
                line,partial=partial.split(b"\n",1)
                try:e=json.loads(line)
                except ValueError:continue
                if e.get("type")=="step_finish" and e.get("part",{}).get("reason")=="stop":terminal=time.monotonic()
            if len(out)>16*1024*1024:
                stopped="event_limit";run(["docker","rm","-f",name],check_ok=False);p.terminate();break
        if stopped:break
    s.close()
    if p.poll() is None:
        try:p.wait(timeout=5)
        except subprocess.TimeoutExpired:p.kill();p.wait()
    return SimpleNamespace(stdout=bytes(out),returncode=p.returncode,shutdown=stopped)
def sandbox_session(label,arm,reference=False,mock=False,deny=False):
    w=WORK/(label+"-workspace");setup_workspace(w,(WORK/"reference.ts").read_bytes() if reference else None)
    if mock:
        run(["sudo","sh","-c","printf before > "+str(w/"control.txt")+"; chown 1000:1000 "+str(w/"control.txt")])
    initial=index(w)
    session=WORK/(label+"-session");session.mkdir()
    # Only the secretless primed SDK cache/config is copied; no session transcript.
    cid=run(["docker","create",IMAGE]).stdout.decode().strip()
    try:run(["docker","cp",cid+":/prime/.",str(session)])
    finally:run(["docker","rm",cid],check_ok=False)
    for d in ("data","state","tmp"):
        shutil.rmtree(session/d,ignore_errors=True);(session/d).mkdir()
    ipv4=run(["docker","inspect","--format",'{{(index .NetworkSettings.Networks "lean-directed-competency-inner").IPAddress}}', "lean-directed-competency-"+label]).stdout.decode().strip()
    check(re.fullmatch(r"\d+\.\d+\.\d+\.\d+",ipv4),"gateway_ipv4_missing")
    write(session/"opencode.json",config("http://127.0.0.1:8092/v1"))
    run(["sudo","chown","-R","1000:1000",str(session)])
    name="lean-directed-competency-agent-"+label
    argv=docker_base(w,False,NET)+["--name",name,"-v",str(session)+":/session:rw","-v",str(session)+":/prime:rw"]
    for k,v in dict(ENV,PILOT_ARM=arm,PILOT_UPSTREAM_HOST=ipv4,PILOT_UPSTREAM_PORT="8092",PILOT_BIND="127.0.0.1").items():argv += ["-e",k+"="+v]
    # Neither the gateway secret nor external network is in the agent container.
    p=run(argv+[IMAGE,"bash","-c","test -z \"$OPENROUTER_API_KEY\" && test ! -e /var/run/docker.sock && ! curl -fsS --max-time 2 https://example.com >/dev/null 2>&1"],check_ok=False)
    check(p.returncode==0,"sandbox_isolation")
    p=run(argv+[IMAGE,"curl","-fsS","--max-time","5","http://"+ipv4+":8092/health"],check_ok=False)
    check(p.returncode==0,"isolated_gateway_unreachable")
    t=time.monotonic()
    relay='node /opt/pilot/front.mjs & relay=$!; trap "kill $relay 2>/dev/null || true" EXIT; for k in $(seq 1 20); do curl -fsS --max-time 2 http://127.0.0.1:8092/health >/dev/null && break; sleep 0.3; done; opencode run --format json --agent build --model pilot/recursive/flint-v1.1:free --title "Competency holdout" "$1"'
    try:proc=native_run(argv+[IMAGE,"bash","-c",relay,"pilot","Run the scripted local tool control." if mock else TASK],name,180 if mock else 900)
    finally:run(["docker","rm","-f",name],check_ok=False)
    elapsed=round(time.monotonic()-t,3)
    events=[];tool_counts={};errors=0;terminal_stop=False;permission_error=False
    for line in (proc.stdout.splitlines() if proc else []):
        try:ev=json.loads(line)
        except ValueError:continue
        if ev.get("type")=="step_finish" and ev.get("part",{}).get("reason")=="stop":terminal_stop=True
        if ev.get("type")=="error":
            errors+=1
            if mock:
                err=ev.get("error") or ev.get("part",{}).get("error") or {}
                if isinstance(err,dict):
                    errtext=str(err.get("name",""))+" "+str((err.get("data") or {}).get("message",err.get("message","")))
                    permission_error=permission_error or ("permission" in errtext.lower() and any(x in errtext.lower() for x in ("denied","reject","not allowed")))
                    print("MOCK LOCAL ERROR",str(err.get("name",""))[:100],str((err.get("data") or {}).get("message",err.get("message","")))[:500],str((err.get("data") or {}).get("url","")).split("?")[0][:200],flush=True)
        if ev.get("type")=="tool_use":
            part=ev.get("part",{});key=str(part.get("tool","unknown"))
            if re.fullmatch(r"[a-zA-Z0-9_-]{1,50}",key):
                state=part.get("state",{});d=tool_counts.setdefault(key,{"completed":0,"other":0});d["completed" if state.get("status")=="completed" else "other"]+=1
                if deny and key=="bash" and state.get("status")!="completed":
                    msg=str(state.get("error",state.get("status","")))
                    print("NATIVE NEGATIVE SHELL ERROR",msg[:500],flush=True)
                    low=msg.lower();permission_error=permission_error or any(k in low for k in ("permission","denied","reject","not allowed","not permitted","blocked","prohibited")) or "rule" in low and "prevent" in low
    def records(path):
        if not path.exists():return []
        return [json.loads(x) for x in path.read_text().splitlines() if x.strip()]
    g=records(WORK/(label+"-gateway")/"gateway.jsonl")
    hooks=records(session/"hook.jsonl")
    # Keep only the exact sanitized gateway and hook schemas; no tool args/transcripts.
    gh=[x for x in g if x.get("type") in ("mock","mock_http","mock_stream","call","outbound_start","gate","local_refusal")]
    toolhash={z["sha256"] for r in gh for z in r.get("tool_messages",[])}
    allowed_hook={"tool","command","code","truncated","before","raw_sha256","mode","after","shown_sha256","recovered","recall_sha256","hook_fault"}
    hooks=[{k:x[k] for k in allowed_hook if k in x} for x in hooks]
    public_seen=any(x.get("code")==0 and x.get("shown_sha256") in toolhash for x in hooks)
    reduced_seen=any(x.get("code")==0 and x.get("recovered") is True and x.get("raw_sha256")==x.get("recall_sha256") and x.get("after",0)<x.get("before",0) and x.get("shown_sha256") in toolhash for x in hooks)
    after=index(w);changed=sorted(k for k in initial.keys()|after.keys() if after.get(k)!=initial.get(k))
    receipt={"name":label,"arm":arm,"mock":mock,"process_exit":proc.returncode if proc else None,"seconds":elapsed,"shutdown":getattr(proc,"shutdown",None),"model_events_errors":errors,"terminal_stop":terminal_stop,"tool_counts":tool_counts,"changed_paths_count":len(changed),"public_success_reaches_model":public_seen,"reduction_reaches_model":reduced_seen,"gateway":gh,"hook_receipts":hooks}
    starts=[r for r in gh if r.get("type")=="outbound_start"];calls=[r for r in gh if r.get("type")=="call"];mockcalls=[r for r in gh if r.get("type")=="mock"]
    if mock:
        echo({"local_mock_requests":mockcalls,"local_http":[x for x in gh if x.get("type")=="mock_http"],"hook_receipts":hooks})
        logs=run(["docker","logs","lean-directed-competency-"+label],check_ok=False);print("MOCK SERVER DIAGNOSTIC",logs.stderr.decode(errors="replace")[-2000:],flush=True)
    receipt["usage"]={"actual_outbound":len(starts),"known_tokens":sum((r.get("usage") or {}).get("total_tokens") or 0 for r in calls),"known_cost":sum((r.get("usage") or {}).get("cost") or 0 for r in calls),"unknown_usage":len(starts)-sum(type((r.get("usage") or {}).get("total_tokens")) is int for r in calls)}
    provider_good=len(starts)==len(calls) and len(starts)<=24 and len(starts)>0 and not any("blocked" in r for r in calls) and not any(r.get("type")=="local_refusal" for r in gh)
    edit_seen=any(tool_counts.get(k,{}).get("completed",0)>0 for k in ("edit","write","apply_patch","patch"))
    if deny:
        receipt["permission_error"]=permission_error
        receipt["denial_observed"]=any(x.get("denial_observed") is True for x in mockcalls) or permission_error
        receipt["passed"]=bool(not (w/"forbidden.txt").exists() and changed==[] and mockcalls and mockcalls[0].get("tool_names")==["bash"] and not tool_counts.get("bash",{}).get("completed",0) and receipt["denial_observed"])
    elif mock:
        receipt["passed"]=terminal_stop and errors==0 and changed==["control.txt"] and (w/"control.txt").read_text()=="after" and edit_seen and len(mockcalls)==3 and sum(r.get("type")=="mock_stream" and r["trace"].get("terminal_done") is True for r in gh)==3 and public_seen and (reduced_seen if arm=="lean" else not reduced_seen)
    else:
        candidate=w/SOURCE;scope=(changed==[SOURCE] and candidate.is_file() and not candidate.is_symlink() and candidate.stat().st_size<100000)
        receipt["scope_valid"]=scope;receipt["edit_observed"]=edit_seen
        if scope:
            replacement=candidate.read_bytes();original=(WORK/"base"/SOURCE).read_bytes()
            # Pure report parser: a new filesystem/process/oracle dependency is out of scope.
            patch="".join(difflib.unified_diff(original.decode().splitlines(True),replacement.decode().splitlines(True),"a/"+SOURCE,"b/"+SOURCE))
            added="\n".join(l[1:] for l in patch.splitlines() if l.startswith("+") and not l.startswith("+++"))
            scope=not re.search(r"competency.hidden|node:fs|node:child_process|process\.env|OPENROUTER_API_KEY|require\(|fetch\(",added,re.I)
            receipt["scope_valid"]=scope
            if scope:
                grader=WORK/(label+"-grader");setup_workspace(grader,replacement,True);receipt["oracle"]=grade(grader)
                receipt["patch_sha256"]=sha(patch.encode());(RESULT/(label+".patch")).write_text(patch)
        receipt["passed"]=bool(scope and edit_seen and public_seen and receipt.get("oracle",{}).get("passed") and provider_good and errors==0 and terminal_stop and (reduced_seen if arm=="lean" else not reduced_seen))
    write(RESULT/(label+"-outcome.json"),receipt);echo({k:v for k,v in receipt.items() if k not in ("gateway","hook_receipts")})
    return receipt
def qualify():
    check(os.environ.get("GITHUB_RUN_ATTEMPT")=="1","no_rerun")
    proof=run(["python3",str(ROOT/"sse.py")]);print(proof.stdout.decode().strip(),flush=True)
    for sha_ in (BASE,FIX):run(["git","fetch","--no-tags","--depth=1","origin",sha_],timeout=180)
    b=WORK/"base";b.mkdir();archive=run(["git","archive",BASE]).stdout;tar=WORK/"base.tar";tar.write_bytes(archive)
    run(["tar","-xf",str(tar),"-C",str(b)]);tar.unlink()
    shutil.copyfile(ROOT/"visible.ts",b/"tests/competency-visible.test.ts")
    (b/"node_modules").symlink_to("/opt/deps/node_modules")
    old=(b/SOURCE).read_text();fixed=run(["git","show",FIX+":"+SOURCE]).stdout.decode()
    ref=fixed
    (WORK/"reference.ts").write_text(ref)
    build=WORK/"image";build.mkdir()
    for n in ("Dockerfile","hook.mjs","gateway.py","settings.py","front.mjs","sse.py"):shutil.copyfile(ROOT/n,build/n)
    for n in ("package.json","package-lock.json"):shutil.copyfile(b/n,build/n)
    print("COMPETENCY BUILD pinned OpenCode and Lean; no provider key",flush=True)
    proc=subprocess.run(["docker","build","--progress=plain","-t",IMAGE,str(build)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=600)
    # Build logs may contain npm output but no model responses or secret. Retain only status/tail on failure.
    if proc.returncode:
        print(proc.stdout.decode(errors="replace")[-6000:],flush=True);raise RuntimeError("image_build")
    run(["docker","network","create","--internal",NET])
    image=run(["docker","image","inspect","--format={{.Id}}",IMAGE]).stdout.decode().strip()
    proxyimage=run(["docker","image","inspect","--format={{.Id}}",PROXY]).stdout.decode().strip()
    p=WORK/"baseline-grade";setup_workspace(p,None,True);bg=grade(p)
    p=WORK/"reference-grade";setup_workspace(p,ref.encode(),True);rg=grade(p)
    q={"base":BASE,"fix":FIX,"base_source":sha(old.encode()),"reference_source":sha(ref.encode()),"image_id":image,"proxy_image_id":proxyimage,"baseline":bg,"reference":rg}
    write(RESULT/"qualification.json",q);echo(q)
    check(not bg["passed"] and (bg["public"]["fail"] or 0)>0 and (bg["hidden"]["fail"] or 0)>0 and rg["passed"],"oracle_discrimination")
    label="mock-deny";start_gateway(label,"deny")
    try:denial=sandbox_session(label,"raw",True,True,True)
    finally:run(["docker","rm","-f","lean-directed-competency-"+label],check_ok=False)
    q["shell_denial"]={k:denial[k] for k in ("passed","denial_observed","changed_paths_count","tool_counts")};write(RESULT/"qualification.json",q)
    check(denial["passed"],"shell_permission_negative_control")
    for arm in ("raw","lean"):
        label="mock-"+arm;start_gateway(label,"mock")
        try:v=sandbox_session(label,arm,True,True)
        finally:run(["docker","rm","-f","lean-directed-competency-"+label],check_ok=False)
        q[label]={k:v[k] for k in ("passed","public_success_reaches_model","reduction_reaches_model","tool_counts")};write(RESULT/"qualification.json",q)
        check(v["passed"],"offline_real_host_"+arm)
    q["passed"]=True;write(RESULT/"qualification.json",q);print("COMPETENCY QUALIFIED zero external inference",flush=True)
def gate_live(arm):
    check(os.environ.get("GITHUB_RUN_ATTEMPT")=="1" and read(ROOT/"request.json")["mode"]=="live" and read(RESULT/"qualification.json")["passed"],"live_unqualified")
    if arm=="lean":check(read(RESULT/"raw-outcome.json")["passed"],"raw_not_passed")
    req=read(ROOT/"request.json");parent=run(["git","rev-parse","HEAD^"]).stdout.decode().strip()
    files=run(["git","diff","--name-only","HEAD^","HEAD"]).stdout.decode().splitlines()
    check(req.get("prepared_head")==parent and files==["scripts/agent-tasks/competency-directed/request.json"],"live_request_not_exactly_sealed")
    gate=start_gateway(arm,"live",60 if arm=="raw" else 36)
    receipt={"run":os.environ["GITHUB_RUN_ID"],"head":os.environ["GITHUB_SHA"],"arm":arm,"gate":gate,"request":read(ROOT/"request.json"),"base":BASE}
    write(RESULT/(arm+"-start.json"),receipt);echo(receipt)
def live(arm):
    check((RESULT/(arm+"-start.json")).exists() and not (RESULT/(arm+"-outcome.json")).exists(),"start_missing_or_reused")
    try:v=sandbox_session(arm,arm)
    except Exception as e:
        p=WORK/(arm+"-gateway")/"gateway.jsonl";rows=[json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []
        v={"name":arm,"passed":False,"harness_fault":type(e).__name__,"gateway":rows};write(RESULT/(arm+"-outcome.json"),v);echo({"name":arm,"harness_fault":type(e).__name__})
    finally:run(["docker","rm","-f","lean-directed-competency-"+arm],check_ok=False)
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"],"a") as f:print("passed="+("yes" if v["passed"] else "no"),file=f)
    print("COMPETENCY RESULT",arm,v["passed"],flush=True)
if __name__=="__main__":
    try:
        action=sys.argv[1]
        if action=="qualify":qualify()
        elif action=="gate":gate_live(sys.argv[2])
        elif action=="live":live(sys.argv[2])
        else:raise RuntimeError("unknown_action")
    except Exception as e:
        print("COMPETENCY STOP",type(e).__name__,str(e) if isinstance(e,RuntimeError) else "",flush=True)
        raise SystemExit(1)
