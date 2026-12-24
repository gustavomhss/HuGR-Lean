"""Real published adapters. No model-selected shell, paths, environment, or filenames."""
import json
from hashlib import sha256
import os
from pathlib import Path
import re
import selectors
import shlex
import subprocess
import tempfile
import time

CAP=16384
def schema(name, desc, props, required=()):
    return {"type":"function","function":{"name":name,"description":desc,"parameters":{
        "type":"object","properties":props,"required":list(required),"additionalProperties":False}}}
STR={"type":"string"}
INT={"type":"integer","minimum":1}
def checked(value, allowed, required=()):
    if type(value) is not dict or set(value)-set(allowed) or not set(required)<=set(value):
        raise ValueError("invalid arguments")
def string(value, size=512):
    if type(value) is not str or not value or len(value)>size or "\x00" in value:
        raise ValueError("invalid string")
    return value

def number(value, lo=1, hi=1000000):
    if type(value) is not int or not lo<=value<=hi: raise ValueError("invalid number")
    return value

def chunk(data, offset, job, key):
    if type(offset) is not int or not 0<=offset<=len(data) or (offset<len(data) and data[offset]&192==128):
        raise ValueError("invalid UTF-8 offset")
    if len(data)-offset<=CAP:
        return data[offset:].decode(),len(data)
    # Keep explicit cutoff inside cap. Backing bytes are retained for all arms.
    end=min(len(data),offset+CAP-256)
    while end<len(data) and data[end]&192==128: end-=1
    mark=f"\n[HARNESS CUTOFF job={job} result={key} bytes={len(data)} offset={offset} next={end}]"
    return data[offset:end].decode()+mark,end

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

class Session:
    def __init__(self,pack,task,arm):
        self.pack=Path(pack).resolve(); self.meta=json.loads((self.pack/"manifest.json").read_text())
        self.jobs=task[1]; self.arm=arm
        self.tmp=tempfile.TemporaryDirectory(); self.home=Path(self.tmp.name)
        self.env={"PATH":os.environ["PATH"],"HOME":str(self.home),"NO_COLOR":"1","LANG":"C.UTF-8",
                  "XDG_DATA_HOME":str(self.home/"data"),"XDG_CACHE_HOME":str(self.home/"cache"),
                  "XDG_CONFIG_HOME":str(self.home/"config"),"DO_NOT_TRACK":"1","RTK_TELEMETRY_DISABLED":"1"}
        self.lean=str(Path(os.environ["LEAN"]).resolve()); self.rtk=str(Path(os.environ["RTK"]).resolve())
        self.opened=set(); self.results={}; self.receipts={}; self.events=[]; self.mcp=None; self.listed=set()
        self.bin=self.home/"bin"; self.bin.mkdir()
        for exe in ("node","go","cargo"):
            p=self.bin/exe; p.write_text('#!/bin/sh\nprintf "%s\\n" "$@" >>argv\n/bin/cat "$REPORT"\nexit "$CODE"\n'); p.chmod(0o700)
        if arm=="lean-mcp": self.mcp=MCP([self.lean,"mcp"],self.env,self.home)
    def close(self):
        if self.mcp: self.mcp.close()
        self.tmp.cleanup()
    def run(self,argv,data=b"",extra=None):
        return subprocess.run(argv,input=data,capture_output=True,cwd=self.home,
                              env={**self.env,**(extra or {})},timeout=45)
    def raw(self,job):
        if job not in self.jobs: raise ValueError("forbidden job")
        return (self.pack/(job+".log")).read_bytes()
    def emit(self,job,route,data,meta=None,offset=0,key=None):
        if key is None:
            key=f"r{len(self.results)+1}"
            self.results[key]=(job,data)
        shown,end=chunk(data,offset,job,key)
        out={"job":job,"result":key,"bytes":len(data),"offset":offset,"next_offset":end if end<len(data) else None,
             "text":shown,**(meta or {})}
        self.events.append({"route":route,"response":out,"shown_bytes":len(shown.encode()),"backing_bytes":len(data),
                            "backing_sha256":sha256(data).hexdigest(),"shown_sha256":sha256(shown.encode()).hexdigest()})
        return out
    def observe(self,job,route):
        raw=self.raw(job); meta=self.meta[job]; command=meta["command"]; code=meta["exit"]
        self.opened.add(job); receipt=None; out=raw; wrapper_status=code; stdout_size=len(raw); stderr_size=0
        if self.arm.startswith("lean"):
            p=self.run([self.lean,"filter","--receipt","--complete","--command",command,"--exit-code",str(code)],raw)
            if p.returncode or (code and p.stdout!=raw): raise RuntimeError("Lean contract failure")
            out=p.stdout; stdout_size=len(p.stdout); stderr_size=len(p.stderr); wrapper_status=p.returncode
            if p.stderr:
                try: receipt=p.stderr.decode(); rid=json.loads(receipt)["id"]
                except (ValueError,KeyError) as e: raise RuntimeError("invalid Lean receipt") from e
                self.receipts[rid]=job
            if out!=raw and not receipt: raise RuntimeError("missing Lean receipt")
        elif self.arm=="rtk":
            args=shlex.split(command)
            if args[0] not in ("node","go","cargo"): raise RuntimeError("invalid fixed argv")
            (self.home/"argv").unlink(missing_ok=True)
            p=self.run([self.rtk]+(["test"] if args[0] in ("node","go") else [])+args,
                       extra={"PATH":str(self.bin),"REPORT":str(self.pack/(job+".log")),"CODE":str(code)})
            if p.returncode!=code or not (self.home/"argv").exists() or (self.home/"argv").read_text().splitlines()!=args[1:]:
                raise RuntimeError("RTK contract failure")
            wrapper_status=p.returncode; out=p.stdout+p.stderr; stdout_size=len(p.stdout); stderr_size=len(p.stderr)
            hint=re.search(rb"rtk recall ([a-f0-9]+)",out)
            if hint:
                rid=hint[1].decode()
                self.receipts[rid]=job
        return self.emit(job,route,out,{"command":command,"source_exit":code,"wrapper_exit":wrapper_status,
                                       "original_bytes":len(raw),"stdout_bytes":stdout_size,"stderr_bytes":stderr_size,"receipt":receipt})
    def tools(self):
        job={"type":"string","enum":self.jobs}
        items=[schema("open_job","View the recorded job output",{"job":job},["job"]),
               schema("rerun","Replay the recorded command",{"job":job},["job"]),
               schema("read_lines","Read lines from the explicitly opened original report",{"job":job,"start":INT,"end":INT},["job","start","end"]),
               schema("search","Find literal text in an explicitly opened original report",{"job":job,"query":STR},["job","query"]),
               schema("page","Read a later byte page of a returned result",{"result":STR,"offset":{"type":"integer","minimum":0}},["result","offset"]),
               schema("answer","Submit the final JSON answer to the current question",{"value":{"type":"object"}},["value"])]
        if self.arm.startswith("lean"):
            items.append(schema("lean_cli","Use installed hugr-lean recall on a receipt. Choose one selector, or full.",{"id":STR,"lines":STR,"find":STR,"test":STR,"errors":{"type":"boolean"},"slowest":INT,"around":INT,"context":{"type":"integer","minimum":0}},["id"]))
        if self.arm=="rtk":
            items.append(schema("rtk_recall","Use installed RTK recall: list stored receipts or recall by ID, with optional full, from, lines, grep.",{"id":STR,"list":{"type":"boolean"},"full":{"type":"boolean"},"from":INT,"lines":INT,"grep":STR}))
        if self.mcp:
            items.extend({"type":"function","function":{"name":x["name"],"description":x.get("description",""),"parameters":x["inputSchema"]}} for x in self.mcp.tools)
        return items
    def use(self,name,args):
        begin=time.monotonic(); before=len(self.events)
        try:
            result=self._use(name,args)
        except (ValueError,KeyError,TypeError) as e:
            result={"error":"invalid or unauthorized tool request"}
            self.events.append({"route":name,"response":result,"shown_bytes":0,"backing_bytes":0})
        self.events[-1]["request"]=args
        self.events[-1]["elapsed_ms"]=round((time.monotonic()-begin)*1000)
        return result
    def _use(self,name,a):
        if name in ("open_job","rerun"):
            checked(a,("job",),("job",)); return self.observe(a["job"],name)
        if name=="page":
            checked(a,("result","offset"),("result","offset"))
            job,data=self.results[a["result"]]
            return self.emit(job,name,data,offset=number(a["offset"],0,len(data)),key=a["result"])
        if name in ("read_lines","search"):
            job=a.get("job")
            if job not in self.opened: raise ValueError("unopened job")
            lines=self.raw(job).decode().splitlines(keepends=True)
            if name=="read_lines":
                checked(a,("job","start","end"),("job","start","end"))
                start=number(a["start"]); end=number(a["end"],start)
                text="".join(lines[start-1:end])
            else:
                checked(a,("job","query"),("job","query")); q=string(a["query"])
                text="".join(f"{i+1}: {line.rstrip()}\n" for i,line in enumerate(lines) if q in line)
            return self.emit(job,name,text.encode())
        if name=="rtk_recall" and self.arm=="rtk":
            checked(a,("id","list","full","from","lines","grep"))
            if a.get("list") is True and set(a)=={"list"}:
                p=self.run([self.rtk,"recall","--list"])
                if p.returncode==0: self.listed.update(x.decode() for x in re.findall(rb"(?<![a-f0-9])[a-f0-9]{8,64}(?![a-f0-9])",p.stdout+p.stderr))
                return self.emit("store",name,p.stdout+p.stderr,{"status":p.returncode})
            rid=string(a["id"])
            if rid not in self.receipts and rid not in self.listed: raise ValueError("unknown id")
            job=self.receipts.get(rid,next(iter(self.opened)) if len(self.opened)==1 else "store")
            argv=[self.rtk,"recall",rid]
            if "full" in a:
                if a["full"] is not True: raise ValueError("invalid flag")
                argv+=["--full"]
            for flag in ("from","lines","grep"):
                if flag in a: argv+=["--"+flag,str(number(a[flag])) if flag!="grep" else string(a[flag])]
            p=self.run(argv)
            if job=="store" and p.returncode==0:
                matches=[j for j in self.opened if p.stdout==self.raw(j)]
                if len(matches)==1: job=matches[0]; self.receipts[rid]=job
            return self.emit(job,name,p.stdout+p.stderr,{"status":p.returncode})
        if name in ("lean_cli","lean_recall") and self.arm.startswith("lean"):
            rid=string(a.get("id")); job=self.receipts[rid]
            if name=="lean_recall" and self.mcp:
                # Disallow paths and transport parameters; real schema guides allowed selectors.
                permitted=set(self.mcp.tools[0]["inputSchema"]["properties"])-{"directory","path"}
                checked(a,permitted,("id",))
                for key,val in a.items():
                    if type(val) not in (str,int,bool): raise ValueError("invalid selector")
                    if type(val) is str: string(val)
                    if type(val) is int: number(val,0)
                reply=self.mcp.call("tools/call",{"name":"lean_recall","arguments":a})
                text="\n".join(x.get("text","") for x in reply.get("content",[]) if x.get("type")=="text")
                return self.emit(job,name,text.encode(),{"status":int(bool(reply.get("isError")))})
            if name!="lean_cli": raise ValueError("unavailable MCP")
            checked(a,("id","lines","find","test","errors","slowest","around","context"),("id",))
            argv=[self.lean,"recall",rid]
            for flag in ("lines","find","test","errors","slowest","around","context"):
                if flag in a:
                    argv.append("--"+flag)
                    if flag=="errors":
                        if a[flag] is not True: raise ValueError("invalid errors flag")
                    elif flag=="context": argv.append(str(number(a[flag],0,100)))
                    elif flag in ("around","slowest"): argv.append(str(number(a[flag],1,10 if flag=="slowest" else 1000000)))
                    else: argv.append(string(a[flag]))
            p=self.run(argv); return self.emit(job,name,p.stdout+p.stderr,{"status":p.returncode})
        raise ValueError("unknown tool")
