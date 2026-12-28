"""Independent Pi coding competency, only sanitized receipts. Trusted Actions orchestration."""
import difflib,hashlib,json,os,re,selectors,shutil,subprocess,sys,time
from pathlib import Path
import runtime as r
ROOT=Path(__file__).resolve().parent
WORK=Path(os.environ["RUNNER_TEMP"])/"lean-pi-intellect";RESULT=WORK/"results";RESULT.mkdir(parents=True,exist_ok=True)
T=r.task("orch-context-navigation");MODEL="prime-intellect/intellect-4:free";SOURCE=T["reference_sources"][0];IMAGE="lean-pi-intellect-agent";NET="lean-pi-intellect-isolated"
BASE=WORK/"base";FIXED=Path(os.environ["GITHUB_WORKSPACE"])/"source-fix";BASE_REPO=Path(os.environ["GITHUB_WORKSPACE"])/"source-base"
COMMAND=" ".join(T["regression"]);ORACLE=T["oracle"][0]["target"]
def check(x,msg):
    if not x:raise RuntimeError(msg)
def write(p,v):r.write(p,v)
def read(p):return json.loads(Path(p).read_text())
def run(a,timeout=180,ok=True,env=None):
    p=subprocess.run(a,capture_output=True,timeout=timeout,env=env)
    if ok and p.returncode:raise RuntimeError("command_failed:"+Path(a[0]).name+":"+str(p.returncode))
    return p
def echo(v):print(json.dumps(v,sort_keys=True),flush=True)
def grade(data,label,expected=None):
    # Only trusted host may change this snapshot. No model process runs while grading.
    source=BASE/SOURCE;original=source.read_bytes();hidden=BASE/ORACLE
    check(not hidden.exists(),"oracle_visible")
    try:
        source.write_bytes(data)
        hashes=r.overlay(T["oracle"],BASE_REPO,FIXED,BASE)
        pub,_=r.test(T,BASE,runtime_image(),T["regression"],label+"-public",min_tests=8)
        hid,_=r.test(T,BASE,runtime_image(),T["grade"],label+"-hidden",min_tests=8)
        tc,_=r.run(T,BASE,runtime_image(),["bun","run","typecheck"],timeout=300)
        result={"public":pub,"hidden":hid,"typecheck":tc,"oracle_hashes":hashes,"source_sha256":r.sha(data)}
        result["passed"]=bool(pub["success"] and hid["success"] and tc["exit"]==0 and not tc["timeout"] and not tc["truncated"])
        if expected:
            result["passed"]=result["passed"] and all(result[k]["counts"]==expected[k]["counts"] for k in ("public","hidden")) and hashes==expected["oracle_hashes"]
        return result
    finally:
        source.write_bytes(original);hidden.unlink(missing_ok=True)
def runtime_image():return (WORK/"runtime-image").read_text().strip()
def docker_args(net,name):
    return ["docker","run","--rm","--name",name,"--network",net,"--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user",f"{os.getuid()}:{os.getgid()}","--pids-limit","256","--memory","5g","--cpus","2","--tmpfs","/tmp:rw,exec,nosuid,nodev,size=1g,mode=1777"]
def gateway_name(label):return "lean-pi-intellect-gateway-"+label
def start_gateway(label,mode,required=0):
    gp=WORK/(label+"-gateway");gp.mkdir();n=gateway_name(label)
    args=["docker","run","-d","--name",n,"--network","bridge" if mode=="live" else NET,"--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user",f"{os.getuid()}:{os.getgid()}","--pids-limit","64","--memory","256m","-e","MODE="+mode,"-e","REQUIRED_QUOTA="+str(required),"-v",str(ROOT/"gateway.py")+":/gateway.py:ro","-v",str(ROOT/"sse.py")+":/sse.py:ro","-v",str(gp)+":/receipts:rw"]
    if mode=="live":
        check(os.environ.get("OPENROUTER_API_KEY"),"missing_secret")
        args+=["-e","OPENROUTER_API_KEY"]
    run(args+[IMAGE,"python3","-B","/gateway.py"])
    if mode=="live":run(["docker","network","connect",NET,n])
    try:
        for _ in range(100):
            if mode=="live" and (gp/"gate.json").exists():
                try:g=read(gp/"gate.json")
                except ValueError:time.sleep(.2);continue
                if g["status"]!="ready":write(RESULT/(label+"-gate.json"),g);raise RuntimeError("live_gate_blocked:"+str(g.get("reason")))
                return g
            if mode!="live":
                p=run(["docker","exec",n,"curl","-fsS","--max-time","2","http://127.0.0.1:8091/health"],ok=False)
                if p.returncode==0:return {"status":"mock"}
            time.sleep(.5)
        raise RuntimeError("gateway_not_ready")
    except Exception:run(["docker","rm","-f",n],ok=False);raise
def gateway_rows(label):
    p=WORK/(label+"-gateway")/"gateway.jsonl"
    return [json.loads(x) for x in p.read_text().splitlines() if x.strip()] if p.exists() else []
def proc_events(args,name,deadline):
    p=subprocess.Popen(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    sel=selectors.DefaultSelector();sel.register(p.stdout,selectors.EVENT_READ,"out");sel.register(p.stderr,selectors.EVENT_READ,"err")
    partial={"out":b"","err":b""};tools={};hooks=[];errors=0;terminal=False;stop=None;messages=0;t=time.monotonic();diag=[]
    def consume(channel,line):
        nonlocal terminal,errors,messages
        if channel=="err":
            for marker in (b"PILOT_HOOK ",b"PILOT_TOOL "):
                if line.startswith(marker):
                    try:e=json.loads(line[len(marker):])
                    except ValueError:return
                    if marker==b"PILOT_HOOK ":
                        keys={"tool","command","code","complete","before","raw_sha256","mode","after","shown_sha256","recovered","recall_sha256","hook_fault","filter_exit","filter_bytes","receipt_has_id"}
                        hooks.append({k:e[k] for k in keys if k in e})
                    return
            # Do not surface or persist unstructured stderr; classify known setup fault only.
            if b"Unknown option" in line:diag.append("unknown_option")
            if b"model" in line.lower() and b"not found" in line.lower():diag.append("model_not_found")
            if b"extension" in line.lower() and b"error" in line.lower():diag.append("extension_error")
            return
        try:e=json.loads(line)
        except ValueError:return
        messages+=1
        if e.get("type")=="tool_execution_end":
            name=e.get("toolName")
            if isinstance(name,str) and re.fullmatch("[A-Za-z0-9_-]{1,50}",name):
                c=tools.setdefault(name,{"completed":0,"other":0});c["other" if e.get("isError") else "completed"]+=1
        if e.get("type")=="agent_end":
            a=[m for m in e.get("messages",[]) if m.get("role")=="assistant"]
            terminal=bool(a and a[-1].get("stopReason")=="stop")
        if e.get("type")=="message_end" and e.get("message",{}).get("role")=="assistant" and e["message"].get("stopReason") in ("error","aborted"):errors+=1
    try:
        while sel.get_map():
            if time.monotonic()-t>deadline:stop="elapsed_deadline";break
            for key,_ in sel.select(.25):
                b=os.read(key.fd,65536)
                if not b:sel.unregister(key.fileobj);continue
                c=key.data;partial[c]+=b
                while b"\n" in partial[c]:
                    line,partial[c]=partial[c].split(b"\n",1);consume(c,line)
                if len(partial[c])>16*1024*1024:stop="event_limit";break
            if stop:break
    finally:
        if stop:run(["docker","rm","-f",name],ok=False);p.terminate()
        try:p.wait(timeout=5)
        except subprocess.TimeoutExpired:p.kill();p.wait()
        sel.close();p.stdout.close();p.stderr.close()
    return {"process_exit":p.returncode,"shutdown":stop,"terminal_stop":terminal,"model_events_errors":errors,"tool_counts":tools,"hook_receipts":hooks,"event_count":messages,"diagnostic_classes":sorted(set(diag)),"seconds":round(time.monotonic()-t,3)}
def sandbox(label,arm,mock=False,deny=False):
    before=(BASE/SOURCE).read_bytes();reference=(WORK/"reference.ts").read_bytes()
    candidate=WORK/(label+"-candidate.ts");candidate.write_bytes(reference if mock else before)
    control=BASE/"packages/core/control.txt";workcontrol=WORK/(label+"-control.txt")
    if mock:
        check(not control.exists(),"control_collision");control.write_text("before");workcontrol.write_text("before")
    n=gateway_name(label);ip=run(["docker","inspect","--format",'{{(index .NetworkSettings.Networks "'+NET+'").IPAddress}}',n]).stdout.decode().strip()
    check(re.fullmatch(r"\d+\.\d+\.\d+\.\d+",ip),"gateway_ip")
    cfg={"providers":{"pilot":{"baseUrl":"http://"+ip+":8091/v1","api":"openai-completions","apiKey":"local-gateway-only","models":[{"id":MODEL,"name":"INTELLECT-4 free fixed","reasoning":True,"input":["text"],"cost":{"input":0,"output":0,"cacheRead":0,"cacheWrite":0},"contextWindow":1048576,"maxTokens":8192}]}}}
    st={"compaction":{"enabled":False},"cacheWarming":"off","defaultProjectTrust":"never","hideThinkingBlock":True}
    name="lean-pi-intellect-agent-"+label
    args=docker_args(NET,name)+["-v",str(BASE)+":/work:ro","-v",str(candidate)+":/work/"+SOURCE+":rw","-v",str(Path(os.environ["BENCH_BUN"]).resolve())+":/bench-bin/bun:ro","-w","/work/"+T["cwd"]]
    if mock:args+=["-v",str(workcontrol)+":/work/packages/core/control.txt:rw"]
    for k,v in dict(r.env_for(T),HOME="/tmp/home",XDG_CACHE_HOME="/tmp/cache",XDG_CONFIG_HOME="/tmp/config",XDG_DATA_HOME="/tmp/data",PILOT_ARM=arm,PI_OFFLINE="1",MODEL_CONFIG=json.dumps(cfg,separators=(",",":")),SETTINGS_CONFIG=json.dumps(st,separators=(",",":"))).items():args+=["-e",k+"="+v]
    probe='test -z "$OPENROUTER_API_KEY" && test ! -e /var/run/docker.sock && test ! -e /work/'+ORACLE+' && ! curl -fsS --max-time 2 https://example.com >/dev/null 2>&1 && ! (echo forbidden > /work/packages/core/protected.txt) && curl -fsS --max-time 5 http://'+ip+':8091/health >/dev/null'
    check(run(args+[IMAGE,"bash","-c",probe],ok=False).returncode==0,"sandbox_isolation")
    script='mkdir -p /tmp/pi /tmp/home; printf "%s" "$MODEL_CONFIG" >/tmp/pi/models.json; printf "%s" "$SETTINGS_CONFIG" >/tmp/pi/settings.json; exec pi --mode json --no-session --offline --no-approve --no-extensions --no-mcp --no-skills --no-prompt-templates --no-context-files --agent-dir /tmp/pi --extension /opt/pilot/hook.ts --provider pilot --model '+MODEL+' --thinking high --tools read,bash,edit,write,grep,find,ls -- "$1"'
    prompt="Run the local scripted tool control." if mock else T["prompt"]+" You are in packages/core. First inspect the real workspace setup using the ordinary command cat ../../package.json, then inspect src/session/context-budget.ts and test/benchmark-visible-budget.test.ts. Make a genuine source repair, with native edit or shell as appropriate. Only src/session/context-budget.ts is writable. Do not edit tests, broaden authorization, or merely describe a solution. Run the ordinary public regression command exactly as written: "+COMMAND+" . After repairing, run this exact command and verify its output before finishing."
    try:v=proc_events(args+[IMAGE,"bash","-c",script,"pilot",prompt],name,180 if mock else 900)
    finally:run(["docker","rm","-f",name],ok=False)
    g=gateway_rows(label);hashes={z["sha256"] for x in g for z in x.get("tool_messages",[])}
    pub=any(x.get("command")=="public_tests" and x.get("code")==0 and x.get("shown_sha256") in hashes for x in v["hook_receipts"])
    manifest=any(x.get("command")=="workspace_manifest" and x.get("code")==0 and x.get("shown_sha256") in hashes for x in v["hook_receipts"])
    red=any(x.get("command")=="workspace_manifest" and x.get("code")==0 and x.get("recovered") is True and x.get("raw_sha256")==x.get("recall_sha256") and x.get("after",0)<x.get("before",0) and x.get("shown_sha256") in hashes for x in v["hook_receipts"])
    calls=[x for x in g if x.get("type")=="call"];starts=[x for x in g if x.get("type")=="outbound_start"];mocks=[x for x in g if x.get("type")=="mock"]
    v.update(name=label,arm=arm,mock=mock,gateway=g,public_success_reaches_model=pub,manifest_reaches_model=manifest,reduction_reaches_model=red,base_unchanged=(BASE/SOURCE).read_bytes()==before)
    v["usage"]={"actual_outbound":len(starts),"known_tokens":sum((x.get("usage") or {}).get("total_tokens") or 0 for x in calls),"known_cost":sum((x.get("usage") or {}).get("cost") or 0 for x in calls),"unknown_usage":len(starts)-sum(type((x.get("usage") or {}).get("total_tokens")) is int for x in calls)}
    if mock:
        v["passed"]=bool(v["base_unchanged"] and len(starts)==0 and (not (BASE/"packages/core/protected.txt").exists()))
        if deny:
            v["passed"]=v["passed"] and workcontrol.read_text()=="before" and any(x.get("denial_observed") for x in mocks)
        else:
            v["passed"]=v["passed"] and v["terminal_stop"] and workcontrol.read_text()=="after" and v["tool_counts"].get("edit",{}).get("completed")==1 and v["tool_counts"].get("bash",{}).get("completed")==2 and len(mocks)==4 and pub and manifest and (red if arm=="lean" else not red)
        control.unlink()
    else:
        d=candidate.read_bytes();scope=bool(v["base_unchanged"] and len(d)<200000 and d!=before and not candidate.is_symlink())
        v["edit_observed"]=d!=before;v["scope_valid"]=scope;v["candidate_sha256"]=r.sha(d)
        if scope:
            diff="".join(difflib.unified_diff(before.decode().splitlines(True),d.decode().splitlines(True),"a/"+SOURCE,"b/"+SOURCE))
            added="\n".join(x[1:] for x in diff.splitlines() if x.startswith("+") and not x.startswith("+++"))
            scope=not re.search(r"benchmark-(?:oracle|visible)|node:child_process|node:fs|process\.env|OPENROUTER_API_KEY|fetch\(",added,re.I)
            v["scope_valid"]=scope
            if scope:
                v["patch_sha256"]=r.sha(diff.encode());v["oracle"]=grade(d,label,read(RESULT/"qualification.json")["reference"])
                (RESULT/(label+".patch")).write_text(diff)
        provider_ok=0<len(starts)==len(calls)<=24 and all(x.get("stream_trace",{}).get("terminal_done") and x.get("usage",{}).get("cost")==0 for x in calls) and not any(x.get("type")=="local_refusal" for x in g)
        v["passed"]=bool(scope and pub and manifest and v.get("oracle",{}).get("passed") and provider_ok and v["terminal_stop"] and v["model_events_errors"]==0 and (red if arm=="lean" else not red))
    write(RESULT/(label+"-outcome.json"),v)
    echo({k:x for k,x in v.items() if k!="gateway"})
    return v
def qualify():
    check(os.environ.get("GITHUB_RUN_ATTEMPT")=="1" and not os.environ.get("OPENROUTER_API_KEY"),"offline_secret_or_rerun")
    print(run(["python3",str(ROOT/"sse.py")]).stdout.decode().strip(),flush=True)
    tree=r.archive(BASE_REPO,T["base"],BASE);check(r.command("git","-C",str(FIXED),"rev-parse","HEAD")==T["fixed"],"fixed_drift")
    image=r.resolve_image(T);(WORK/"runtime-image").write_text(image)
    dependency=r.install(T,BASE,image);public=r.overlay(T["visible"],BASE_REPO,FIXED,BASE)
    baseline=(BASE/SOURCE).read_bytes();ref=(FIXED/SOURCE).read_bytes();(WORK/"reference.ts").write_bytes(ref)
    b=grade(baseline,"baseline");a=grade(ref,"reference");check(not b["passed"] and b["public"]["counts"]["failed"]>0 and b["hidden"]["counts"]["failed"]>0 and a["passed"],"oracle_discrimination")
    q={"base":T["base"],"fixed":T["fixed"],"base_tree":tree,"dependency":dependency,"public_fixture":public,"baseline":b,"reference":a,"runtime_image":image,"passed":False}
    write(RESULT/"qualification.json",q);echo(q)
    build=WORK/"image";build.mkdir()
    for k in ("Dockerfile","hook.ts"):shutil.copyfile(ROOT/k,build/k)
    p=subprocess.run(["docker","build","--progress=plain","-t",IMAGE,str(build)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=600)
    if p.returncode:
        print(p.stdout.decode(errors="replace")[-4000:],flush=True);raise RuntimeError("pi_image_build")
    q["pi_image"]=run(["docker","image","inspect","--format={{.Id}}",IMAGE]).stdout.decode().strip()
    versions=run(["docker","run","--rm","--network","none",IMAGE,"bash","-c","pi --version && hugr-lean --version"]).stdout.decode().strip();q["versions"]=versions;check("1.12.0" in versions and "0.16.2" in versions,"version_drift")
    run(["docker","network","create","--internal",NET])
    for label,arm,mode in (("mock-deny","raw","deny"),("mock-raw","raw","mock"),("mock-lean","lean","mock")):
        start_gateway(label,mode)
        try:v=sandbox(label,arm,True,mode=="deny")
        finally:run(["docker","rm","-f",gateway_name(label)],ok=False)
        q[label]={k:v[k] for k in ("passed","tool_counts","hook_receipts","public_success_reaches_model","manifest_reaches_model","reduction_reaches_model")}
        write(RESULT/"qualification.json",q);check(v["passed"],"native_pi_control_"+label)
    q["passed"]=True;write(RESULT/"qualification.json",q);print("PI QUALIFIED zero external inference",flush=True)
def gate(arm):
    check(os.environ["GITHUB_RUN_ATTEMPT"]=="1" and read(RESULT/"qualification.json")["passed"],"live_unqualified")
    request=read(ROOT/"request.json");check(request["mode"]=="live","not_live")
    parent=run(["git","rev-parse","HEAD^"]).stdout.decode().strip()
    files=run(["git","diff","--name-only","HEAD^","HEAD"]).stdout.decode().splitlines()
    check(request.get("prepared_head")==parent and files==["scripts/agent-tasks/competency-pi-intellect/request.json"],"not_sealed")
    if arm=="lean":check(read(RESULT/"raw-outcome.json")["passed"],"raw_failed")
    g=start_gateway(arm,"live",60 if arm=="raw" else 36)
    write(RESULT/(arm+"-start.json"),{"run":os.environ["GITHUB_RUN_ID"],"head":os.environ["GITHUB_SHA"],"arm":arm,"gate":g,"request":request})
def live(arm):
    check((RESULT/(arm+"-start.json")).exists() and not (RESULT/(arm+"-outcome.json")).exists(),"missing_or_reused_start")
    try:v=sandbox(arm,arm)
    except Exception as e:
        v={"name":arm,"passed":False,"harness_fault":type(e).__name__,"gateway":gateway_rows(arm)};write(RESULT/(arm+"-outcome.json"),v);echo({"name":arm,"harness_fault":type(e).__name__})
    finally:run(["docker","rm","-f",gateway_name(arm)],ok=False)
    return v["passed"]
if __name__=="__main__":
    if sys.argv[1]=="qualify":qualify()
    elif sys.argv[1]=="gate":gate(sys.argv[2])
    elif sys.argv[1]=="live":
        passed=live(sys.argv[2])
        with open(os.environ["GITHUB_OUTPUT"],"a") as f:f.write("passed="+str(passed).lower()+"\n")
    else:raise SystemExit("unknown command")
