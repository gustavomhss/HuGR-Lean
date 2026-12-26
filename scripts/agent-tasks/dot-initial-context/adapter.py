"""Actual pinned Raw / RTK replay wrapper / Lean CLI / Lean MCP presentation on captured test bytes.
No inference. Each transform starts with the same immutable public command capture."""
import json,os,re,selectors,shlex,subprocess,tempfile,time
from pathlib import Path
import runtime as r
ARMS=("raw","rtk","lean-cli","lean-mcp")
MAX=65536
class MCP:
    def __init__(self, argv, env, cwd):
        self.p=subprocess.Popen(argv,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
                                env=env,cwd=cwd,bufsize=0)
        self.sel=selectors.DefaultSelector(); self.sel.register(self.p.stdout,selectors.EVENT_READ)
        self.buf=b""; self.n=0
        init=self.call("initialize",{"protocolVersion":"2025-11-25","capabilities":{},
             "clientInfo":{"name":"progressive-controller","version":"1"}})
        if init["serverInfo"]["version"]!="0.16.2": raise RuntimeError("wrong MCP version")
        self.send({"method":"notifications/initialized"})
        self.tools=self.call("tools/list",{})["tools"]
        if [t["name"] for t in self.tools]!=["lean_recall"]: raise RuntimeError("wrong MCP tools")
    def send(self,obj):
        self.p.stdin.write((json.dumps({"jsonrpc":"2.0",**obj})+"\n").encode())
    def call(self,method,params):
        self.n+=1; self.send({"id":self.n,"method":method,"params":params})
        deadline=time.monotonic()+45
        while time.monotonic()<deadline:
            while b"\n" in self.buf:
                line,self.buf=self.buf.split(b"\n",1)
                obj=json.loads(line)
                if obj.get("id")==self.n:
                    if "error" in obj: raise RuntimeError("MCP protocol error")
                    return obj["result"]
            if self.sel.select(max(0,deadline-time.monotonic())):
                data=os.read(self.p.stdout.fileno(),65536)
                if not data: break
                self.buf+=data
                if len(self.buf)>32*1024*1024: raise RuntimeError("MCP response too large")
        raise RuntimeError("MCP timeout")
    def close(self):
        self.sel.close()
        self.p.terminate()
        try: self.p.wait(timeout=3)
        except subprocess.TimeoutExpired: self.p.kill(); self.p.wait()
        self.p.stdin.close(); self.p.stdout.close()


def text(data):
    r.G(len(data)<=MAX,"public capture exceeds broker cap")
    return data.decode("utf-8",errors="strict")
def render(raw,record,argv,arm):
    r.G(arm in ARMS and not record["timeout"] and not record["truncated"],"invalid or incomplete capture")
    r.G(record["sha256"]==r.sha(raw) and record["bytes"]==len(raw),"raw byte identity")
    r.G(type(record["exit"]) is int and 0<=record["exit"]<=255,"invalid exit")
    text(raw);start=time.monotonic()
    if arm=="raw":
        return dict(arm=arm,shown=text(raw),shown_bytes=len(raw),shown_sha256=r.sha(raw),raw_bytes=len(raw),raw_sha256=r.sha(raw),transformed=False,receipt=None,native_full_verified=None,native_full_sha256=None,native_full_bytes=None,adapter_ms=0,wrapper_exit=record["exit"])
    with tempfile.TemporaryDirectory() as tmp:
        home=Path(tmp)
        env={"PATH":os.environ["PATH"],"HOME":tmp,"LANG":"C.UTF-8","NO_COLOR":"1","XDG_DATA_HOME":tmp+"/data","XDG_CACHE_HOME":tmp+"/cache","XDG_CONFIG_HOME":tmp+"/config","DO_NOT_TRACK":"1","RTK_TELEMETRY_DISABLED":"1"}
        lean=str(Path(os.environ["BENCH_LEAN"]).resolve());rtk=str(Path(os.environ["BENCH_RTK"]).resolve())
        def call(args,buf=b"",extra=None):
            return subprocess.run(args,input=buf,capture_output=True,cwd=home,env={**env,**(extra or {})},timeout=90)
        receipt=None;full=None;native_exit=None;server=None;tools_sha=None
        if arm=="rtk":
            report=home/"raw.bin";report.write_bytes(raw);shim=home/"bin";shim.mkdir()
            exe=argv[0];r.G(exe=="tsx","unexpected RTK replay executable")
            script=shim/exe;script.write_text('#!/bin/sh\nset -eu\ntest ! -e "$INVOKED" || exit 97\nprintf "%s\\n" "$@" > "$INVOKED"\n/bin/cat "$REPORT"\nexit "$CODE"\n');script.chmod(0o700)
            invoked=home/"invoked";p=call([rtk,"test",*argv],extra={"PATH":str(shim),"INVOKED":str(invoked),"REPORT":str(report),"CODE":str(record["exit"])})
            r.G(invoked.exists() and invoked.read_text().splitlines()==argv[1:] and p.returncode==record["exit"],"RTK replay invocation/exit contract")
            shown=p.stdout+p.stderr
            hint=re.search(rb"rtk recall ([a-f0-9]+)",shown)
            if hint:
                receipt=hint[1].decode()
                ret=call([rtk,"recall",receipt,"--full"]);full=ret.stdout+ret.stderr;native_exit=ret.returncode
        else:
            p=call([lean,"filter","--receipt","--complete","--command",shlex.join(argv),"--exit-code",str(record["exit"])],raw)
            r.G(p.returncode==0,"Lean filter failed")
            shown=p.stdout
            if p.stderr:
                receipt=json.loads(p.stderr)["id"]
                r.G(isinstance(receipt,str) and receipt,"bad Lean receipt")
            r.G(shown==raw or receipt is not None,"changed bytes without Lean receipt")
            if arm=="lean-mcp":
                m=MCP([lean,"mcp"],env,home)
                try:
                    server="0.16.2";tools_sha=r.digest(m.tools)
                    if receipt:
                        ret=m.call("tools/call",{"name":"lean_recall","arguments":{"id":receipt}})
                        full="\n".join(x.get("text","") for x in ret.get("content",[]) if x.get("type")=="text").encode()
                        native_exit=int(bool(ret.get("isError")))
                finally:m.close()
            elif receipt:
                ret=call([lean,"recall",receipt]);full=ret.stdout;native_exit=ret.returncode
            if receipt:r.G(native_exit==0 and full==raw,"Lean native full recovery mismatch")
        native_full_verified=(native_exit==0 and full==raw) if full is not None else None
        return dict(arm=arm,shown=text(shown),shown_bytes=len(shown),shown_sha256=r.sha(shown),raw_bytes=len(raw),raw_sha256=r.sha(raw),transformed=shown!=raw,receipt=receipt,native_full_verified=native_full_verified,native_full_sha256=r.sha(full) if full is not None else None,native_full_bytes=len(full) if full is not None else None,native_full_text=text(full) if full is not None and full!=raw else None,native_exit=native_exit,wrapper_exit=p.returncode,adapter_ms=round((time.monotonic()-start)*1000),mcp_server=server,mcp_tools_sha256=tools_sha)
