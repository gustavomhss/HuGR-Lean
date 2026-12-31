"""Pinned genuine context adapters on actual live test executions.
Source editing and public test commands are identical; only output treatment and
native retrieval vary. Original capture is available equally in every arm.
"""
import json,os,re,shlex,shutil,subprocess,tempfile,time
from pathlib import Path
import runtime as r
from adapters import MCP
LIMIT=65536
ARMS=("raw","rtk","lean-cli","lean-mcp")
SCHEMA_STRING={"type":"string"}
SCHEMA_INT={"type":"integer","minimum":1}
def schema(name,desc,props,required=()):
    return {"type":"function","function":{"name":name,"description":desc,"parameters":{"type":"object","properties":props,"required":list(required),"additionalProperties":False}}}
def checked(a,allowed,required=()):
    r.G(type(a) is dict and set(required)<=a.keys()<=set(allowed),"invalid tool argument shape")
def string(x,n=512):
    r.G(isinstance(x,str) and 0<len(x)<=n and "\x00" not in x,"invalid text")
    return x
def integer(x,lo=1,hi=1000000):
    r.G(type(x) is int and lo<=x<=hi,"invalid integer")
    return x
def raw_text(data):
    return data.decode("utf-8",errors="replace")
def chunk(data,offset=0):
    r.G(type(offset) is int and 0<=offset<=len(data),"invalid output offset")
    if offset and offset<len(data):r.G((data[offset]&192)!=128,"offset not at character boundary")
    end=min(len(data),offset+LIMIT)
    while end<len(data) and (data[end]&192)==128:end-=1
    return raw_text(data[offset:end]),end
class Context:
    def __init__(self,t,root,image,arm):
        r.G(arm in ARMS,"unknown arm")
        self.t=t;self.root=Path(root);self.image=image;self.arm=arm;self.temp=tempfile.TemporaryDirectory()
        self.home=Path(self.temp.name)
        self.lean=str(Path(os.environ["BENCH_LEAN"]).resolve());self.rtk=str(Path(os.environ["BENCH_RTK"]).resolve())
        self.env={"PATH":os.environ["PATH"],"HOME":str(self.home),"LANG":"C.UTF-8","NO_COLOR":"1",
                  "XDG_DATA_HOME":str(self.home/"data"),"XDG_CACHE_HOME":str(self.home/"cache"),
                  "XDG_CONFIG_HOME":str(self.home/"config"),"DO_NOT_TRACK":"1","RTK_TELEMETRY_DISABLED":"1"}
        self.mcp=MCP([self.lean,"mcp"],self.env,self.home) if arm=="lean-mcp" else None
        self.commands={};self.results={};self.receipts={};self.metrics=[]
        self.shims=self.home/"shims";self.shims.mkdir()
        for exe in ("node","bun","python3","tsx"):
            # Copy trusted bridge instead of symlink so argv[0] is actual command name.
            target=self.shims/exe;target.write_bytes((r.ROOT/"bridge.py").read_bytes());target.chmod(0o700)
    def close(self):
        if self.mcp:self.mcp.close()
        self.temp.cleanup()
    def subprocess(self,argv,data=b"",env=None,timeout=60):
        return subprocess.run(argv,input=data,capture_output=True,cwd=self.home,env=env or self.env,timeout=timeout)
    def result(self,job,data,offset=0,key=None,extra=None):
        if key is None:
            key="r"+str(len(self.results)+1);self.results[key]=(job,data)
        view,end=chunk(data,offset)
        return {"job":job,"result":key,"text":view,"bytes":len(data),"offset":offset,
                "next_offset":end if end<len(data) else None,**(extra or {})}
    def observe(self,profile):
        self.inflight={"profile":profile,"begin":time.monotonic()}
        try:return self._observe(profile)
        except (ValueError,RuntimeError,OSError,TimeoutError,KeyError,TypeError,subprocess.SubprocessError) as exc:
            v=self.inflight;rec=v.get("record",{});raw=v.get("raw")
            self.metrics.append({"job":v.get("job","unverified"),"profile":profile,"adapter_fault":type(exc).__name__,
                "source_exit":rec.get("exit"),"wrapper_exit":None,"raw_bytes":rec.get("bytes"),
                "shown_bytes":None,"raw_sha256":rec.get("sha256"),"shown_sha256":None,
                "transformed":None,"native_receipt":None,"native_full_verified":None,
                "test_ms":rec.get("ms"),"adapter_ms":max(0,round((time.monotonic()-v["begin"])*1000)-(rec.get("ms") or 0)),
                "timeout":rec.get("timeout"),"truncated":rec.get("truncated"),"counts":r.parse_tests(self.t,raw) if raw is not None else None})
            raise
        finally:self.inflight=None
    def _observe(self,profile):
        r.G(profile in ("repro","regression"),"unknown public test")
        argv=self.t[profile];job="j"+str(len(self.commands)+1);beg=time.monotonic();self.inflight["job"]=job
        if self.arm=="rtk":
            d=self.home/job;d.mkdir();cfg=d/"config.json"
            r.write(cfg,dict(task=self.t["id"],root=str(self.root),image=self.image,argv=argv,directory=str(d)))
            env={**self.env,"PATH":str(self.shims)+":"+self.env["PATH"],
                 "PYTHONPATH":str(r.ROOT),"ENGINEERING_BRIDGE_CONFIG":str(cfg)}
            if self.t["language"]=="bun":env["BENCH_BUN"]=os.environ["BENCH_BUN"]
            # Official generic test wrapper, which actually invokes the shim;
            # shim executes the same sandbox argv once and records original bytes.
            p=self.subprocess([self.rtk,"test",*argv],env=env,timeout=350)
            r.G((d/"invoked").exists() and (d/"receipt.json").exists() and (d/"raw.bin").exists(),"RTK failed single live-command proof")
            record=json.loads((d/"receipt.json").read_text());raw=(d/"raw.bin").read_bytes();self.inflight.update(record=record,raw=raw)
            r.G(record["sha256"]==r.sha(raw) and record["bytes"]==len(raw),"bridge original mismatch")
            r.G(p.returncode==(record["exit"] if 0<=record["exit"]<=255 else 1),"RTK exit mismatch")
            shown=p.stdout+p.stderr
            hint=re.search(rb"rtk recall ([a-f0-9]+)",shown)
            rid=hint[1].decode() if hint else None
            if rid:self.receipts[rid]=job
            wrapper=p.returncode
        else:
            record,raw=r.run(self.t,self.root,self.image,argv,timeout=300);self.inflight.update(record=record,raw=raw)
            shown=raw;rid=None;wrapper=record["exit"]
            if self.arm.startswith("lean") and not (record["timeout"] or record["truncated"]):
                r.G(record["exit"]>=0,"invalid raw exit")
                p=self.subprocess([self.lean,"filter","--receipt","--complete","--command",shlex.join(argv),"--exit-code",str(record["exit"])],raw,timeout=90)
                r.G(p.returncode==0,"Lean filter fault")
                shown=p.stdout;wrapper=p.returncode
                if p.stderr:
                    info=json.loads(p.stderr);rid=info["id"]
                    r.G(isinstance(rid,str) and rid,"invalid Lean receipt")
                    self.receipts[rid]=job
                r.G(shown==raw or rid is not None,"Lean transformation without original receipt")
        # Never present incomplete raw output as a complete transformed run.
        if record["timeout"] or record["truncated"]:shown=raw
        r.G(len(shown)<=r.CAPTURE_LIMIT,"context adapter exceeded output cap")
        self.commands[job]={"raw":raw,"shown":shown,"receipt":rid,"record":record}
        metric={"job":job,"profile":profile,"source_exit":record["exit"],"wrapper_exit":wrapper,
                "raw_bytes":len(raw),"shown_bytes":len(shown),"raw_sha256":r.sha(raw),"shown_sha256":r.sha(shown),
                "transformed":shown!=raw,"native_receipt":rid is not None,"test_ms":record["ms"],
                "adapter_ms":max(0,round((time.monotonic()-beg)*1000)-record["ms"]),
                "timeout":record["timeout"],"truncated":record["truncated"],"counts":r.parse_tests(self.t,raw),
                "native_full_verified":None}
        self.metrics.append(metric)
        return self.result(job,shown,extra={"exit":record["exit"],"raw_bytes":len(raw),"receipt":rid,
                                           "source_truncated":record["truncated"],"source_timeout":record["timeout"]})
    def tools(self):
        ts=[schema("read_output","Read original output lines from an executed public test, regardless of display layer.",{"job":SCHEMA_STRING,"start":SCHEMA_INT,"end":SCHEMA_INT},("job","start","end")),
            schema("find_output","Search literal text in original output of an executed public test.",{"job":SCHEMA_STRING,"query":SCHEMA_STRING},("job","query")),
            schema("page_output","Page a returned command or recall result, using its result ID and next_offset.",{"result":SCHEMA_STRING,"offset":{"type":"integer","minimum":0}},("result","offset"))]
        if self.arm=="rtk":
            ts.append(schema("rtk_recall","Use native RTK recall for the displayed receipt ID.",{"id":SCHEMA_STRING,"full":{"type":"boolean"},"from":SCHEMA_INT,"lines":SCHEMA_INT,"grep":SCHEMA_STRING},("id",)))
        elif self.arm=="lean-cli":
            ts.append(schema("lean_cli_recall","Use native Hugr Lean CLI recall on displayed receipt; select full or a supported range/search.",{"id":SCHEMA_STRING,"lines":SCHEMA_STRING,"find":SCHEMA_STRING,"test":SCHEMA_STRING,"errors":{"type":"boolean"},"slowest":SCHEMA_INT,"around":SCHEMA_INT,"context":{"type":"integer","minimum":0}},("id",)))
        elif self.mcp:
            ts.extend({"type":"function","function":{"name":x["name"],"description":x.get("description",""),"parameters":x["inputSchema"]}} for x in self.mcp.tools)
        return ts
    def native(self,name,a):
        rid=string(a.get("id"));job=self.receipts[rid]
        if name=="rtk_recall" and self.arm=="rtk":
            checked(a,{"id","full","from","lines","grep"},{"id"})
            argv=[self.rtk,"recall",rid]
            if "full" in a:
                r.G(a["full"] is True,"full flag");argv+=["--full"]
            for k in ("from","lines","grep"):
                if k in a:argv+=["--"+k,str(integer(a[k])) if k!="grep" else string(a[k])]
            p=self.subprocess(argv);return job,p.stdout+p.stderr,p.returncode
        if name=="lean_cli_recall" and self.arm=="lean-cli":
            checked(a,{"id","lines","find","test","errors","slowest","around","context"},{"id"})
            argv=[self.lean,"recall",rid]
            for k in ("lines","find","test","errors","slowest","around","context"):
                if k not in a:continue
                argv.append("--"+k)
                if k=="errors":r.G(a[k] is True,"invalid errors flag")
                elif k in ("around","slowest","context"):argv.append(str(integer(a[k],0 if k=="context" else 1,100 if k=="context" else 10 if k=="slowest" else 1000000)))
                else:argv.append(string(a[k]))
            p=self.subprocess(argv);return job,p.stdout+p.stderr,p.returncode
        if name=="lean_recall" and self.mcp:
            permitted=set(self.mcp.tools[0]["inputSchema"]["properties"])-{"directory","path"}
            checked(a,permitted,{"id"})
            for k,v in a.items():
                r.G(type(v) in (str,int,bool),"invalid selector")
                if type(v) is str:string(v)
                if type(v) is int:integer(v,0)
            reply=self.mcp.call("tools/call",{"name":"lean_recall","arguments":a})
            s="\n".join(x.get("text","") for x in reply.get("content",[]) if x.get("type")=="text")
            return job,s.encode(),int(bool(reply.get("isError")))
        raise ValueError("native retrieval unavailable")
    def use(self,name,a):
        if name=="page_output":
            checked(a,{"result","offset"},{"result","offset"});key=string(a["result"]);job,b=self.results[key]
            return self.result(job,b,integer(a["offset"],0,len(b)),key)
        if name in ("read_output","find_output"):
            job=string(a.get("job"));lines=self.commands[job]["raw"].splitlines(keepends=True)
            if name=="read_output":
                checked(a,{"job","start","end"},{"job","start","end"})
                s=integer(a["start"]);end=integer(a["end"],s,min(s+1000,1000000))
                b=b"".join(lines[s-1:end])
            else:
                checked(a,{"job","query"},{"job","query"})
                q=string(a["query"]).encode();b=b"".join(str(i+1).encode()+b": "+line for i,line in enumerate(lines) if q in line)
            return self.result(job,b)
        job,b,status=self.native(name,a);return self.result(job,b,extra={"status":status})
    def verify_receipts(self):
        # Secretless verification after conversation is stopped, never an extra model observation.
        for m in self.metrics:
            if m["job"] not in self.commands:continue
            rid=self.commands[m["job"]]["receipt"]
            if not rid:continue
            try:
                if self.arm=="lean-mcp":
                    _,body,status=self.native("lean_recall",{"id":rid})
                    m["native_full_verified"]=status==0 and body==self.commands[m["job"]]["raw"]
                else:
                    p=self.subprocess([self.rtk,"recall",rid,"--full"] if self.arm=="rtk" else [self.lean,"recall",rid])
                    m["native_full_verified"]=p.returncode==0 and p.stdout==self.commands[m["job"]]["raw"]
            except (OSError,ValueError,RuntimeError,KeyError,TypeError,subprocess.SubprocessError):m["native_full_verified"]=False
