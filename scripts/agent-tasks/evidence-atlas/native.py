"""M2 small native smoke, distinct from M1 same-capture replay; never invokes a model."""
import argparse,json,os,pathlib,shlex,shutil,socket,subprocess,tempfile,time
from adapters import Context,Ineligible
from worker import Tokenizer,write,read
from rubric import sha,eligible
P=pathlib.Path
COMMANDS=[("git-short",["git","rev-parse","--short","HEAD"]),("git-log",["git","log","-20","--oneline"]),("bats-tap",["bash","bin/bats","--formatter","tap","test/formatter.bats"])]
PIN="713504bc0224a19b3d7c7958c18dc07f64f54b44"
def process(argv,cwd,env,tok):
    start=time.monotonic()
    p=subprocess.run(argv,cwd=cwd,env=env,capture_output=True,timeout=140)
    for b in (p.stdout,p.stderr):
        if len(b)>2*1024*1024 or eligible(b):raise Ineligible("native_stream_ineligible")
    return {"exit":p.returncode,"stdout":tok.count(p.stdout),"stderr":tok.count(p.stderr),"presentation":tok.count(p.stdout+p.stderr),"seconds":round(time.monotonic()-start,4)}
def repo_state(cwd,env):
    p=subprocess.run(["git","status","--porcelain","--untracked-files=all"],cwd=cwd,env=env,capture_output=True,timeout=20,check=True)
    d=subprocess.run(["git","diff","--binary","HEAD"],cwd=cwd,env=env,capture_output=True,timeout=20,check=True)
    return {"status_sha":sha(p.stdout),"status_bytes":len(p.stdout),"diff_sha":sha(d.stdout),"diff_bytes":len(d.stdout)}
def one(arm,tools,repo,tok,i,argv):
    if arm=="cca":return {"id":i,"arm":arm,"status":"unsupported_native_host","reason":"CCA is a host PostToolUse hook; no native agent in M2"}
    r={"id":i,"arm":arm,"status":"unavailable"}
    with tempfile.TemporaryDirectory(prefix="atlas-native-") as td:
        for name in ("raw","treated"):
            root=P(td)/name;root.mkdir()
            ctx=Context("raw" if name=="raw" else arm,root,tools,b"",{"argv":argv,"exit":0,"kind":"native_command_capture"})
            cwd=root/"repo";shutil.copytree(repo,cwd)
            actual=subprocess.run(["git","rev-parse","HEAD"],cwd=cwd,env=ctx.env,capture_output=True,check=True,timeout=20).stdout.decode().strip()
            assert actual==PIN
            before=repo_state(cwd,ctx.env)
            try:
                if name=="raw" or arm=="raw":command=argv
                else:
                    ctx.config()
                    b=ctx.binary
                    if arm=="lean":command=[b,"launch","--",*argv]
                    elif arm=="rtk":command=[b,*(["test"] if i=="bats-tap" else []),*argv]
                    elif arm=="trs":command=[b,*argv]
                    elif arm=="sift":command=[b,"sift","run","--capture","--",*argv]
                    elif arm=="l0":command=[b,"--no-auto","--recover",*argv]
                    elif arm=="cc":command=[b,"wrap","--mode","balanced",shlex.join(argv)]
                    elif arm=="leanctx":command=[b,"-c",shlex.join(argv)]
                    else:raise Ineligible("no_native_route")
                r[name]=process(command,cwd,ctx.env,tok)
                after=repo_state(cwd,ctx.env)
                r[name]["worktree_unchanged"]=before==after;r[name]["before"]=before;r[name]["after"]=after
            except (Ineligible,subprocess.SubprocessError,OSError,UnicodeError,ValueError) as e:
                r["reason"]=str(e) if isinstance(e,Ineligible) else type(e).__name__
                return r
        r["status"]="measured"
        r["exit_match"]=r["raw"]["exit"]==r["treated"]["exit"]
        r["exact_stdout"]=r["raw"]["stdout"]["sha256"]==r["treated"]["stdout"]["sha256"]
        r["exact_stderr"]=r["raw"]["stderr"]["sha256"]==r["treated"]["stderr"]["sha256"]
        r["both_clean"]=all(r[x]["worktree_unchanged"] for x in ("raw","treated"))
    return r
def main():
    a=argparse.ArgumentParser();a.add_argument("--arm",required=True);a.add_argument("--tools",required=True);a.add_argument("--repo",required=True);a.add_argument("--out",required=True);args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["ATLAS_PARENT_NETNS"]
    assert sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    tools=P(args.tools);status=read(tools/"install.json")["status"]
    if status!="installed":
        rows=[{"arm":args.arm,"id":i,"status":"tool_unavailable"} for i,_ in COMMANDS]
    else:
        tok=Tokenizer(tools)
        try:rows=[one(args.arm,tools,P(args.repo),tok,i,argv) for i,argv in COMMANDS]
        finally:tok.close()
    write(P(args.out),{"arm":args.arm,"mode":"native_smoke","rows":rows,"source_commit":PIN,"new_inference_calls":0})
    print("ATLAS NATIVE "+args.arm+" "+json.dumps({r["id"]:r["status"] for r in rows},sort_keys=True),flush=True)
if __name__=="__main__":main()
