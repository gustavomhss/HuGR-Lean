"""Qualified real adapter entry points. Replay shim never executes historical argv."""
import json,os,pathlib,re,shlex,subprocess,sys,time
from rubric import sha,compact
P=pathlib.Path
class Ineligible(Exception):pass
def parse_rtk_list(text):
    # Official v1.4.0 list_entries: header + hash in first column of each data row.
    ids=[line.split()[0] for line in text.splitlines() if line.split() and re.fullmatch("[a-f0-9]{16}",line.split()[0])]
    return ids[0] if len(ids)==1 else None
class Context:
    def __init__(self,arm,root,tools,raw,row):
        self.arm=arm;self.root=root;self.tools=tools;self.raw=raw;self.row=row;self.argv=row["argv"];self.command=shlex.join(self.argv)
        self.home=root/"home";self.home.mkdir();self.tmp=root/"tmp";self.tmp.mkdir()
        self.shim=root/"shim";self.shim.mkdir();self.rawpath=root/"original.bin";self.rawpath.write_bytes(raw)
        self.journal=root/"shim-calls.jsonl";self.exp=root/"expected.json";self.exp.write_text(compact({"args":self.argv[1:],"exit":row["exit"]}))
        self.env={"PATH":os.environ["PATH"],"HOME":str(self.home),"LANG":"C.UTF-8","LC_ALL":"C.UTF-8","NO_COLOR":"1","TERM":"dumb","CI":"1","TMPDIR":str(self.tmp),
                  "XDG_CONFIG_HOME":str(self.home/"config"),"XDG_DATA_HOME":str(self.home/"data"),"XDG_CACHE_HOME":str(self.home/"cache"),"XDG_STATE_HOME":str(self.home/"state"),
                  "DO_NOT_TRACK":"1","RTK_TELEMETRY_DISABLED":"1","RTK_RECALL_DB":str(self.home/"rtk.db"),"L0_COMPRESSOR_NO_TELEMETRY":"1","L0_CACHE_NO_TELEMETRY":"1","CCA_CONFIG_PATH":str(self.home/"cca"/"config.json"),
                  "CTX_OUTPUT_CONFIG_DIR":str(self.home/"sift-config"),"CTX_OUTPUT_STATE_DIR":str(self.home/"sift-state")}
        self.env.update({"ATLAS_SHIM_RAW":str(self.rawpath),"ATLAS_SHIM_EXPECTED":str(self.exp),"ATLAS_SHIM_JOURNAL":str(self.journal)})
        self.npm=tools/"npm"/"node_modules"/".bin";n={"lean":"hugr-lean","rtk":"rtk","trs":"trs","sift":"ctx","l0":"l0-compressor","cc":"context-compress","leanctx":"lean-ctx","cca":"cca"}.get(arm)
        self.binary=str((self.npm/n if arm in ("lean","cc","cca") else tools/"bin"/n)) if n else None
        self.invocations=[];self.listing=None;self.receipt=None;self.receipt_file=None;self.mode=None
        if row["kind"]=="archived_ci_log_read":(root/"atlas-ci-capture.log").write_bytes(raw)
        if row["exit"] is None or row["exit"]<0 or row["exit"]>255:raise Ineligible("unsupported_original_exit")
        exe=self.argv[0]
        if not re.fullmatch(r"[A-Za-z0-9_.+-]+",exe):raise Ineligible("unsupported_executable_token")
        shim=self.shim/exe
        shim.write_text("""#!/usr/bin/python3
import json,os,sys
p=os.environ['ATLAS_SHIM_JOURNAL'];cfg=json.load(open(os.environ['ATLAS_SHIM_EXPECTED']))
with open(p,'a') as f:f.write(json.dumps(sys.argv[1:])+'\\n')
if sys.argv[1:]!=cfg['args']:sys.exit(93)
if len(open(p).read().splitlines())!=1:sys.exit(94)
with open(os.environ['ATLAS_SHIM_RAW'],'rb') as f:sys.stdout.buffer.write(f.read())
sys.stdout.buffer.flush();sys.exit(cfg['exit'])
""");shim.chmod(0o700)
        # l0 v0.3.1 Unix runner invokes Command::new("sh") to merge streams.
        # Supply only the fixed system shell; the historical executable still resolves to the exact shim.
        if arm=="l0" and exe!="sh":(self.shim/"sh").symlink_to("/bin/sh")
    def call(self,args,inp=None,shim=False,timeout=45):
        env=self.env.copy()
        if shim:env["PATH"]=str(self.shim)
        start=time.monotonic()
        try:p=subprocess.run(args,input=inp,capture_output=True,cwd=self.root,env=env,timeout=timeout)
        except subprocess.TimeoutExpired:raise Ineligible("adapter_timeout")
        except OSError:raise Ineligible("adapter_exec_error")
        if len(p.stdout)+len(p.stderr)>8*1024*1024:raise Ineligible("adapter_output_cap")
        return p,round(time.monotonic()-start,4)
    def verify_shim(self):
        if not self.journal.exists():raise Ineligible("replay_shim_not_invoked")
        calls=[json.loads(x) for x in self.journal.read_text().splitlines()]
        self.invocations=calls
        if calls!=[self.argv[1:]]:raise Ineligible("replay_argv_or_invocation_mismatch")
    def config(self):
        if self.arm=="sift":
            p,_=self.call([self.binary,"sift","config","--create"])
            if p.returncode!=0:raise Ineligible("sift_config_failed")
            f=P(self.env["CTX_OUTPUT_CONFIG_DIR"])/"config.json"
            try:c=json.loads(f.read_text());c["keep_originals"]=True;c["record_usage"]=True;c["enabled"]=True;f.write_text(compact(c))
            except (OSError,ValueError):raise Ineligible("sift_config_format")
            p,_=self.call([self.binary,"sift","config","show"])
            if p.returncode!=0:raise Ineligible("sift_config_readback")
            c=json.loads(p.stdout)
            if not c.get("keep_originals") or not c.get("record_usage"):raise Ineligible("sift_retention_not_enabled")
        if self.arm=="leanctx":
            for args in (["telemetry","off"],["compression","standard"]):
                p,_=self.call([self.binary,*args])
                if p.returncode!=0:raise Ineligible("leanctx_configuration_failed")
        if self.arm=="rtk":
            p,_=self.call([self.binary,"config","recall","sqlite"])
            if p.returncode!=0:raise Ineligible("rtk_recall_config_failed")
    def present(self):
        ar=self.arm;r=self.row;raw=self.raw;exe=r["argv"]
        if ar=="raw":self.mode="raw";return raw,b"",r["exit"],0
        self.config()
        if ar=="lean":
            self.mode="explicit_filter"
            p,t=self.call([self.binary,"filter","--receipt","--complete","--command",self.command,"--exit-code",str(r["exit"])],raw)
            if p.returncode!=0:raise Ineligible("lean_filter_failed")
            if p.stderr:
                try:self.receipt=json.loads(p.stderr)["id"]
                except (ValueError,KeyError):raise Ineligible("lean_receipt_format")
                if not isinstance(self.receipt,str):raise Ineligible("lean_receipt_format")
            if p.stdout!=raw and not self.receipt:raise Ineligible("lean_changed_without_receipt")
            return p.stdout,p.stderr,p.returncode,t
        if ar=="cc":
            self.mode="stdin_filter_balanced"
            p,t=self.call([self.binary,"filter","--mode","balanced","--cmd",self.command],raw)
            if p.returncode!=0:raise Ineligible("context_compress_filter_failed")
            return p.stdout,p.stderr,p.returncode,t
        if ar=="cca":
            self.mode="official_posttool_fixture"
            payload={"hook_event_name":"PostToolUse","tool_name":"Bash","tool_input":{"command":self.command},"tool_response":{"stdout":raw.decode(),"stderr":"","exit_code":r["exit"],"interrupted":False,"isImage":False}}
            p,t=self.call([self.binary,"hook","claude-code"],compact(payload).encode())
            if p.returncode!=0:raise Ineligible("cca_hook_failed")
            try:
                o=json.loads(p.stdout)["hookSpecificOutput"]
                if o.get("additionalContext"):raise Ineligible("cca_hook_failopen_error")
                body=o.get("updatedToolOutput",{}).get("stdout")
                return raw if body is None else body.encode("utf-8"),p.stderr,p.returncode,t
            except (ValueError,KeyError,AttributeError):raise Ineligible("cca_hook_contract")
        if ar=="rtk" and r["kind"]=="archived_ci_log_read":
            self.mode="documented_file_read"
            p,t=self.call([self.binary,"read","atlas-ci-capture.log"])
            if p.returncode!=0:raise Ineligible("rtk_file_read_failed")
            if sha((self.root/"atlas-ci-capture.log").read_bytes())!=r["raw_sha256"]:raise Ineligible("rtk_file_changed")
            return p.stdout,p.stderr,p.returncode,t
        self.mode="exact_argv_wrapper"
        if ar=="rtk":
            args=[self.binary,* (["test"] if r["stratum"]=="tests" else []),*exe]
        elif ar=="trs":args=[self.binary,*exe]
        elif ar=="sift":args=[self.binary,"sift","run","--capture","--",*exe]
        elif ar=="l0":args=[self.binary,"--no-auto","--recover",*exe]
        elif ar=="leanctx":args=[self.binary,"-c",self.command]
        else:raise Ineligible("unknown_arm")
        p,t=self.call(args,shim=True)
        self.verify_shim()
        if p.returncode!=r["exit"]:raise Ineligible("wrapper_exit_mismatch")
        return p.stdout,p.stderr,p.returncode,t
    def find_receipt(self,view):
        if self.arm=="rtk":
            m=re.search(r"\brtk recall ([a-f0-9]{8,64})\b",view)
            if m:self.receipt=m[1]
            else:
                args=[self.binary,"recall","--list"];q,t=self.call(args);self.listing=(args,q,t)
                # Pinned RTK list_entries prints HASH header then one 16-hex leading column per entry.
                if q.returncode==0:self.receipt=parse_rtk_list(q.stdout.decode(errors="strict"))
        elif self.arm=="sift":
            m=re.search(r"\bctx sift recall ([A-Za-z0-9_-]{6,100})",view)
            if m:self.receipt=m[1]
            else:
                args=[self.binary,"sift","recall","--list"];p,t=self.call(args);self.listing=(args,p,t)
                lines=p.stdout.decode(errors="strict").strip().splitlines()
                if p.returncode==0 and len(lines)==1 and re.fullmatch(r"[A-Za-z0-9_-]{6,100}",lines[0].split("\t")[0]):
                    self.receipt=lines[0].split("\t")[0]

        elif self.arm in ("cca","trs","l0"):
            if self.arm=="cca":
                m=re.search(r"fallback raw_ref:\s*([^\]\r\n]+)\]",view)
                paths=[m[1]] if m else []
            else:paths=re.findall(r"(/[^\s\]\"'<>]+\.log)",view)
            for name in paths:
                p=P(name)
                if not p.is_absolute():p=self.root/p
                try:
                    pp=p.resolve(strict=True)
                    if pp.is_file() and pp.is_relative_to(self.root.resolve()) and pp!=self.rawpath:
                        self.receipt_file=pp;break
                except OSError:continue
    def retrieve(self,policy,cue=None):
        if self.receipt is None and self.receipt_file is None:return None
        a=self.arm;r=self.receipt;paths=self.receipt_file
        if a=="lean":
            cmd=[self.binary,"recall",r]
            if cue is not None:cmd+=["--find",cue,"--context","0"]
        elif a=="rtk":
            cmd=[self.binary,"recall",r]
            if cue is not None:cmd+=["--grep",re.escape(cue)]
            elif policy=="full":cmd+=["--full"]
        elif a=="sift":
            cmd=[self.binary,"sift","recall",r]
            if cue is not None:cmd+=["--grep",cue]
        elif a in ("cca","trs","l0"):
            cmd=["/bin/cat",str(paths)] if cue is None else ["/bin/grep","-F","--",cue,str(paths)]
        else:return None
        p,t=self.call(cmd)
        if a in ("cca","trs","l0"):
            req=shlex.join(cmd)
        else:req=shlex.join([P(cmd[0]).name,*cmd[1:]])
        # No actual agent request: this is conditional measured retrieval.
        result={"request":req,"response":p.stdout+p.stderr,"exit":p.returncode,"seconds":t,
                "kind":"receipt_file_read" if paths else "native_recall","archive_exact_payload":None}
        if policy=="full" and a=="cca":
            # Official format.js archive includes normalized stdout and metadata. Extraction
            # is explicitly identified, never pretending the archive itself is original bytes.
            marker=b"\n[stdout]\n"
            z=p.stdout
            if marker in z and b"\n[stderr]\n" not in z:
                result["archive_exact_payload"]=z.split(marker,1)[1]
        return result
