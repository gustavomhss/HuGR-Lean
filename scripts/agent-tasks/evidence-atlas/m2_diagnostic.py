"""Non-scored M2 transport diagnosis; no sealed M1 corpus or adapter tuning."""
import argparse,json,os,pathlib,re,shlex,shutil,socket,subprocess,tempfile,time
from adapters import Context
from native import repo_state,PIN
from rubric import sha,eligible
P=pathlib.Path
CMD=["bash","bin/bats","--formatter","tap","test/formatter.bats"]
def classify(stderr,root,tools):
    # Only short operational lines from an isolated public test fixture, no corpus.
    if eligible(stderr) is not None:return {"class":"unavailable","excerpt":[]}
    t=stderr.decode();t=t.replace(str(root),"<workspace>").replace(str(tools),"<tool>")
    # Runner-specific prefixes and paths are redacted; no environment or credential dumps.
    t=re.sub(r"/home/runner/work/[^\s:]+","<runner-path>",t)
    classes=[name for name,pat in [
      ("not_found",r"(?i)(not found|no such file|cannot execute|required file not found)"),
      ("permission_or_policy",r"(?i)(permission denied|not permitted|not allowed|blocked|deny|denied|refus|policy)"),
      ("noninteractive_or_tty",r"(?i)(non.interactive|tty|interactive)"),
      ("shell_or_launcher",r"(?i)(shell|launch|wrapper|bash)"),
      ("symlink",r"(?i)(symbolic link|symlink)")] if re.search(pat,t)]
    # Restrict excerpts to diagnostic-looking stderr and cap; preserve SHA of the complete original diagnostic stream.
    lines=[x[:300] for x in t.splitlines() if re.search(r"(?i)(error|not found|no such|denied|not allowed|blocked|refus|policy|shell|launch|bash|bats|cannot|failed)",x)]
    return {"classes":classes,"excerpt":lines[:6]}
def run_case(arm,tool,source,preserve,use_tool):
    with tempfile.TemporaryDirectory(prefix="atlas-m2-diagnostic-") as td:
        root=P(td);ctx=Context(arm if use_tool else "raw",root,tool,b"",{"argv":CMD,"exit":0,"kind":"native_command_capture"})
        cwd=root/"repo";shutil.copytree(source,cwd,symlinks=preserve)
        pin=subprocess.run(["git","rev-parse","HEAD"],cwd=cwd,env=ctx.env,capture_output=True,timeout=20,check=True).stdout.decode().strip();assert pin==PIN
        before=repo_state(cwd,ctx.env)
        syms=subprocess.run(["git","ls-files","-s"],cwd=cwd,env=ctx.env,capture_output=True,check=True,timeout=20).stdout.decode().splitlines()
        tracked_symlinks=[x.split("\t",1)[1] for x in syms if x.startswith("120000 ") and "\t" in x]
        actual_symlinks=sum((cwd/x).is_symlink() for x in tracked_symlinks)
        if not use_tool:argv=CMD
        else:
            ctx.config()
            argv=[ctx.binary,"launch","--",*CMD] if arm=="lean" else [ctx.binary,"-c",shlex.join(CMD)]
        q=subprocess.run(argv,cwd=cwd,env=ctx.env,capture_output=True,timeout=120)
        after=repo_state(cwd,ctx.env)
        return {"arm":arm,"copy_symlinks":preserve,"treated":use_tool,"tracked_symlinks":len(tracked_symlinks),"preserved_symlinks":actual_symlinks,
                "before":before,"after":after,"worktree_unchanged":before==after,"exit":q.returncode,
                "stdout":{"bytes":len(q.stdout),"sha256":sha(q.stdout)},"stderr":{"bytes":len(q.stderr),"sha256":sha(q.stderr)},
                "diagnostic":classify(q.stderr,root,tool)}
def main():
    a=argparse.ArgumentParser();a.add_argument("--arm",choices=["lean","leanctx"],required=True);a.add_argument("--tools",required=True);a.add_argument("--source",required=True);a.add_argument("--out",required=True);args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["ATLAS_PARENT_NETNS"] and sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    tool=P(args.tools);assert json.loads((tool/"install.json").read_text())["status"]=="installed"
    rows=[run_case(args.arm,tool,P(args.source),p,t) for p in (False,True) for t in (False,True)]
    result={"scope":"M2 separate diagnostic only; never substitute original results","arm":args.arm,"source_commit":PIN,"rows":rows,"inference":0}
    P(args.out).write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
    print("ATLAS M2 DIAGNOSTIC "+json.dumps(result,sort_keys=True,separators=(",",":")),flush=True)
if __name__=="__main__":main()
