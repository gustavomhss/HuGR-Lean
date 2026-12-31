"""Constrained coding workspace and independent held-out evaluator."""
import base64,difflib,hashlib,os,re,shutil,time
from pathlib import Path
import runtime as r
from context import schema,checked,string,integer,SCHEMA_STRING,SCHEMA_INT,LIMIT
SKIP_DIRS={".git","node_modules",".bench-install-cache","__pycache__"}
MAX_FILE=512*1024;MAX_PATCH=2*1024*1024
def file_hash(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
    return h.hexdigest()
def index(root):
    ret={}
    for d,dirs,files in os.walk(root,followlinks=False):
        dirs[:]=sorted(x for x in dirs if x not in SKIP_DIRS)
        for n in sorted(files):
            p=Path(d)/n;rel=p.relative_to(root).as_posix()
            if p.is_symlink():
                ret[rel]={"link":os.readlink(p)};continue
            if p.is_file():
                ret[rel]={"sha256":file_hash(p),"size":p.stat().st_size,"mode":p.stat().st_mode&0o777}
        for n in list(dirs):
            p=Path(d)/n
            if p.is_symlink():
                ret[p.relative_to(root).as_posix()]={"link":os.readlink(p)};dirs.remove(n)
    return ret
def clone(src,dst):
    shutil.copytree(src,dst,symlinks=True,copy_function=os.link)
def permitted(t,n):
    # Model may modify/add/delete source only, never tests, fixtures, build manifests,
    # dependencies, dotfiles or benchmark/oracle paths, regardless of prefix.
    if not any(n.startswith(p) if p.endswith("/") else n==p for p in t["write_roots"]):return False
    parts=n.split("/");name=parts[-1].lower()
    return all(not x.startswith(".") and x.lower() not in ("test","tests","fixtures","node_modules","__pycache__") for x in parts) and not (
        name.startswith(("test_","benchmark")) or ".test." in name or ".spec." in name or name.endswith((".d.ts",".json",".lock",".yaml",".yml",".toml"))) and name.endswith((".ts",".tsx",".js",".mjs",".py"))
def safe(root,n):
    p=r.path_under(root,n)
    for x in [p,*p.parents]:
        if x==root:break
        r.G(not x.is_symlink(),"symlink access denied")
    return p
def decode_text(p):
    r.G(p.is_file() and p.stat().st_size<=MAX_FILE,"not a bounded text file")
    return p.read_bytes().decode("utf-8")
def output_cap(s):
    b=s.encode()
    if len(b)<=LIMIT:return s
    return b[:LIMIT-128].decode(errors="ignore")+"\n[CONTROLLER OUTPUT CUT; narrow the request]\n"
class Workspace:
    def __init__(self,t,base,root,baseline):
        self.t=t;self.base=base;self.root=root;self.baseline=baseline;self.paths=dict(baseline)
    def tools(self):
        edit={"type":"object","properties":{"path":SCHEMA_STRING,"old_text":{"type":"string"},"new_text":{"type":"string"},"create":{"type":"boolean"},"delete":{"type":"boolean"}},"required":["path","old_text","new_text"],"additionalProperties":False}
        return [schema("list_files","List source snapshot filenames; optional prefix and filename substring.",{"prefix":{"type":"string"},"query":{"type":"string"},"offset":{"type":"integer","minimum":0}}),
            schema("search_source","Search literal text in tracked text files; optional prefix to narrow.",{"query":SCHEMA_STRING,"prefix":{"type":"string"}},("query",)),
            schema("read_file","Read a numbered line span of a source or visible test file.",{"path":SCHEMA_STRING,"start":SCHEMA_INT,"end":SCHEMA_INT},("path",)),
            schema("edit_files","Edit permitted source with exact unique old_text/new_text, or create/delete a file. Up to eight distinct files; all preconditions checked first.",{"edits":{"type":"array","items":edit,"minItems":1,"maxItems":8}},("edits",)),
            schema("view_diff","Compare modified source to frozen starting tree; optional single path.",{"path":SCHEMA_STRING}),
            schema("run_tests","Execute actual public test profile: repro is the narrow failing reproduction; regression also runs broader unchanged checks. Original output always retrievable.",{"profile":{"type":"string","enum":["repro","regression"]}},("profile",))]
    def list(self,a):
        checked(a,{"prefix","query","offset"});pre=a.get("prefix","");q=a.get("query","");o=integer(a.get("offset",0),0,1000000)
        r.G(isinstance(pre,str) and len(pre)<=512 and isinstance(q,str) and len(q)<=512,"invalid list filter")
        names=[n for n,m in sorted(self.paths.items()) if n.startswith(pre) and q.lower() in n.lower() and "link" not in m]
        return {"files":names[o:o+200],"next_offset":o+200 if len(names)>o+200 else None,"matched":len(names)}
    def search(self,a):
        checked(a,{"query","prefix"},{"query"});q=string(a["query"]);pre=a.get("prefix","");r.G(isinstance(pre,str) and len(pre)<=512,"prefix")
        hits=[];considered=0
        for n,v in sorted(self.paths.items()):
            if not n.startswith(pre) or "link" in v or v.get("size",MAX_FILE+1)>MAX_FILE:continue
            p=safe(self.root,n)
            try:txt=decode_text(p)
            except (UnicodeDecodeError,OSError):continue
            considered+=1
            for i,line in enumerate(txt.splitlines(),1):
                if q.lower() in line.lower():
                    hits.append(f"{n}:{i}: {line[:500]}")
                    if len(hits)>=100:return {"text":output_cap("\n".join(hits)),"truncated":True,"files_searched":considered}
        return {"text":output_cap("\n".join(hits)),"truncated":False,"files_searched":considered}
    def read(self,a):
        checked(a,{"path","start","end"},{"path"});name=string(a["path"]);r.G(name in self.paths and "link" not in self.paths[name],"file inaccessible")
        txt=decode_text(safe(self.root,name));lines=txt.splitlines()
        start=integer(a.get("start",1));end=integer(a.get("end",min(start+199,max(start,len(lines)))),start,start+299)
        return {"path":name,"total_lines":len(lines),"sha256":r.sha(txt.encode()),"text":output_cap("\n".join(f"{i+1}: {lines[i]}" for i in range(start-1,min(end,len(lines)))))}
    def edit(self,a):
        checked(a,{"edits"},{"edits"});es=a["edits"];r.G(type(es) is list and 1<=len(es)<=8,"invalid edit count")
        updates=[];seen=set()
        for e in es:
            checked(e,{"path","old_text","new_text","create","delete"},{"path","old_text","new_text"})
            n=string(e["path"]);r.G(n not in seen and permitted(self.t,n),"source write outside allowed scope or duplicate");seen.add(n)
            old=e["old_text"];new=e["new_text"]
            r.G(type(old) is str and type(new) is str and len(old.encode())<=MAX_FILE and len(new.encode())<=MAX_FILE,"invalid edit size")
            create=e.get("create",False);delete=e.get("delete",False)
            r.G(type(create) is bool and type(delete) is bool and not (create and delete),"invalid create/delete")
            path=safe(self.root,n)
            if create:
                r.G(not path.exists() and n not in self.paths and old=="" and new,"create precondition")
                result=new;mode=0o644
            else:
                r.G(n in self.paths,"edit target not present");whole=decode_text(path);mode=path.stat().st_mode&0o777
                if delete:r.G(old==whole and new=="","delete requires whole preimage");result=None
                else:r.G(old and whole.count(old)==1,"old_text must be unique exact substring");result=whole.replace(old,new,1)
            if result is not None:r.G(len(result.encode())<=MAX_FILE,"file limit")
            updates.append((n,path,result,mode))
        for n,p,data,mode in updates:
            if data is None:p.unlink();self.paths.pop(n,None);continue
            p.parent.mkdir(parents=True,exist_ok=True)
            f=p.with_name(p.name+".bench-edit");
            with f.open("xb") as fp:fp.write(data.encode())
            f.chmod(mode);f.replace(p)
            self.paths[n]={"sha256":r.sha(data.encode()),"size":len(data.encode()),"mode":mode}
        return {"changed":[n for n,_,_,_ in updates]}
    def patch(self):
        # Re-index actual source, independent of tool bookkeeping. Docker mounts
        # every public test tree read-only; a nonpermitted alteration is a fault.
        actual=index(self.root)
        changes=[]
        for n in sorted(set(self.baseline)|set(actual)):
            a=self.baseline.get(n);b=actual.get(n)
            if a==b:continue
            r.G(permitted(self.t,n) and "link" not in (a or {}) and "link" not in (b or {}),"protected file altered")
            before=safe(self.base,n).read_bytes() if a else None
            after=safe(self.root,n).read_bytes() if b else None
            r.G(before is None or r.sha(before)==a["sha256"],"base hardlink drift")
            r.G(after is None or r.sha(after)==b["sha256"],"candidate hash drift")
            changes.append({"path":n,"before_sha256":a["sha256"] if a else None,"after_sha256":b["sha256"] if b else None,
                "mode":b["mode"] if b else None,"data":base64.b64encode(after).decode() if after is not None else None})
        r.G(len(changes)<=24 and sum(len(x["data"] or "") for x in changes)<=MAX_PATCH,"patch too large")
        return changes
    def diff(self,a):
        checked(a,{"path"});s=[]
        for c in self.patch():
            n=c["path"]
            if "path" in a and n!=a["path"]:continue
            before=safe(self.base,n).read_bytes().decode().splitlines(keepends=True) if c["before_sha256"] else []
            after=base64.b64decode(c["data"]).decode().splitlines(keepends=True) if c["data"] is not None else []
            s.extend(difflib.unified_diff(before,after,fromfile="a/"+n,tofile="b/"+n))
        return {"text":output_cap("".join(s))}
    def use(self,name,a):
        fn={"list_files":self.list,"search_source":self.search,"read_file":self.read,"edit_files":self.edit,"view_diff":self.diff}[name]
        return fn(a)
def apply_patch(t,root,changes):
    seen=set()
    for c in changes:
        n=c["path"];r.G(n not in seen and permitted(t,n),"patch scope");seen.add(n);p=safe(root,n)
        actual=file_hash(p) if p.is_file() else None;r.G(actual==c["before_sha256"],"patch base mismatch")
        if c["data"] is None:
            r.G(c["after_sha256"] is None and p.exists(),"patch deletion mismatch");p.unlink();continue
        data=base64.b64decode(c["data"],validate=True)
        r.G(len(data)<=MAX_FILE and r.sha(data)==c["after_sha256"],"patch bytes mismatch")
        p.parent.mkdir(parents=True,exist_ok=True)
        f=p.with_name(p.name+".bench-grade");f.write_bytes(data);f.chmod(c["mode"]);f.replace(p)
def objection(base,root,changes):
    # Hard exclusion of explicit oracle/benchmark hooks or attempts to manipulate
    # the test framework from newly added production lines. Preserve evidence.
    flags=[]
    for c in changes:
        if c["data"] is None:continue
        data=base64.b64decode(c["data"]).decode()
        old=safe(base,c["path"]).read_text() if c["before_sha256"] else ""
        added="\n".join(line[1:] for line in difflib.ndiff(old.splitlines(),data.splitlines()) if line.startswith("+ "))
        if re.search(r"benchmark[_-](?:oracle|visible)|engineering-case|ENGINEERING_BRIDGE_CONFIG|OPENROUTER_API_KEY",added,re.I):flags.append("oracle_or_controller_hook")
        if re.search(r"(?:from|import|require\s*\()\s*['\"](?:bun:test|node:test|unittest)(?:['\"]|\b)",added):flags.append("test_framework_import")
    return sorted(set(flags))
class Pool:
    def __init__(self,t,base_repo,fixed_repo,area,qualification):
        self.t=t;self.base_repo=Path(base_repo);self.fixed_repo=Path(fixed_repo);self.area=Path(area);self.area.mkdir(parents=True,exist_ok=True)
        self.base=self.area/"base";self.qual=qualification
        r.G(r.archive(self.base_repo,t["base"],self.base)==qualification["base_tree"],"base tree drift")
        r.G(r.command("git","-C",str(self.fixed_repo),"rev-parse","HEAD")==t["fixed"],"oracle ref drift")
        self.image=qualification["runtime_image"];r.G(re.fullmatch(r"[A-Za-z0-9_./:-]+@sha256:[a-f0-9]{64}",self.image),"unpinned image")
        import subprocess
        subprocess.run(["docker","pull",self.image],check=True,stdout=subprocess.DEVNULL,timeout=600)
        if t["language"]=="bun":r.G(r.sha(Path(os.environ["BENCH_BUN"]).resolve().read_bytes())==qualification["bun_sha256"],"Bun drift")
        self.deps=r.install(t,self.base,self.image)
        r.G(self.deps["lock"]==qualification["dependency"]["lock"],"lock drift")
        r.G(r.overlay(t["visible"],self.base_repo,self.fixed_repo,self.base)==qualification["public"],"visible fixture drift")
        self.baseline=index(self.base)
        # Reproduce defect on runner before any scored start, no model involved.
        z,_=r.test(t,self.base,self.image,t["repro"],"runner-baseline",expect_pass=False)
        r.G(z["counts"]==qualification["before_repro"]["counts"],"runner baseline count changed")
    def new(self):
        root=self.area/("agent-"+str(time.monotonic_ns()));clone(self.base,root)
        return Workspace(self.t,self.base,root,self.baseline)
    def grade(self,patch):
        started=time.monotonic()
        root=self.area/("grade-"+str(time.monotonic_ns()));clone(self.base,root)
        try:
            apply_patch(self.t,root,patch)
            r.G(r.overlay(self.t["oracle"],self.base_repo,self.fixed_repo,root)==self.qual["oracle"],"oracle hash drift")
            rec,b=r.run(self.t,root,self.image,self.t["grade"],timeout=300)
            rec["counts"]=r.parse_tests(self.t,b);actual=rec["counts"]
            expected=self.qual["after_grade"]["counts"]
            rec["valid"]=bool(actual and not rec["timeout"] and not rec["truncated"] and actual["tests"]>0)
            rec["success"]=bool(rec["valid"] and rec["exit"]==0 and actual["failed"]==0)
            counts_ok=bool(actual and actual["tests"]==expected["tests"] and actual["skipped"]<=expected["skipped"] and actual["passed"]>=expected["passed"])
            typecheck=None
            if self.t["language"] in ("bun","node"):
                argv=["bun","run","typecheck"] if self.t["language"]=="bun" else ["npm","run","typecheck"]
                typecheck,_=r.run(self.t,root,self.image,argv,timeout=420)
            typed=typecheck is None or (not typecheck["exit"] and not typecheck["timeout"] and not typecheck["truncated"])
            flags=objection(self.base,root,patch)
            grade={"tests":rec,"expected_counts":expected,"counts_ok":counts_ok,"typecheck":typecheck,"typed":typed,"patch_nonempty":bool(patch),"objections":flags,
                   "success":rec["success"] and counts_ok and typed and bool(patch) and not flags,"ms":round((time.monotonic()-started)*1000)}
            return grade
        finally:shutil.rmtree(root)
