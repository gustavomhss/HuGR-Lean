"""Trusted hosted task pack and sandbox runtime, never a model-facing tool.
All test executions are on GitHub-hosted Actions; install is on trusted snapshots only.
"""
import hashlib,io,json,os,re,selectors,shutil,subprocess,tarfile,time,uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parent
TASKS=json.loads((ROOT/"tasks.json").read_text())
IMAGES={"node":"node@sha256:37ff334612f77d8f999c10af8797727b731629c26f2e83caa6af390998bdc49c","bun":"node:22.17.1-bookworm","python":"python:3.12.8-bookworm"}
CAPTURE_LIMIT=8*1024*1024
def G(ok,msg):
    if not ok:raise ValueError(msg)
def sha(data):return hashlib.sha256(data).hexdigest()
def digest(v):return sha(json.dumps(v,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode())
def write(path,v):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(v,indent=2,sort_keys=True)+"\n")
def command(*args,timeout=300):
    return subprocess.check_output(args,timeout=timeout,stderr=subprocess.PIPE).decode().strip()
def task(id):
    t=next(x for x in TASKS if x["id"]==id)
    for k in ("base","fixed"):G(re.fullmatch("[a-f0-9]{40}",t[k]),"unfrozen revision")
    return t
def path_under(root,name):
    G(type(name) is str and name and not name.startswith("/") and not "\x00" in name,"bad path")
    G(all(p not in ("",".","..",".git") for p in name.split("/")),"unsafe path component")
    root=Path(root).resolve();out=root/name
    G(out.resolve().is_relative_to(root),"escaped path")
    return out
def archive(repo,ref,dest):
    G(command("git","-C",str(repo),"rev-parse","HEAD")==ref,"checkout pin mismatch")
    dest=Path(dest);dest.mkdir(parents=True,exist_ok=False)
    # Git archive excludes .git, reflogs, untracked files and credentials. Python
    # data-filter rejects absolute/out-of-tree symlink targets or special files.
    f=dest.parent/(dest.name+".tar")
    with f.open("wb") as fp:
        subprocess.run(["git","-C",str(repo),"archive","--format=tar",ref],stdout=fp,check=True,timeout=300)
    with tarfile.open(f) as z:z.extractall(dest,filter="data")
    f.unlink()
    G(not (dest/".git").exists(),"git history leaked")
    return command("git","-C",str(repo),"rev-parse",ref+"^{tree}")
def combine(content,snippet):
    s=(ROOT/"cases"/snippet).read_text()
    if snippet=="board-visible.ts":
        anchor='        const read = yield* call(registry, maestro, "board_read", { project, issue: issue.number })'
        G(content.count(anchor)==1,"visible board anchor drift")
        return content.replace(anchor,s+anchor)
    if snippet=="board-hidden.ts":
        anchor='      expect(made.type).not.toBe("error")\n      const creation = (yield* board.activity("BTA")).find((entry) => entry.action === "issue.create")!\n'
        G(content.count(anchor)==1,"hidden board anchor drift")
        first,rest=anchor.split("\n",1)
        return content.replace(anchor,first+"\n"+s+rest)
    if snippet.startswith("patch-"):
        anchor='  it.live("rejects an add target that appears during permission approval"'
        G(content.count(anchor)==1,"patch test anchor changed")
        return content.replace(anchor,s+"\n"+anchor)
    if snippet.startswith("responses-"):
        end=content.rfind("\n})")
        G(end!=-1 and not content[end+3:].strip(),"Responses test anchor")
        return content[:end]+"\n"+s+content[end:]
    return content+"\n"+s
def overlay(rows,base,fixed,dest):
    results={}
    for row in rows:
        path=path_under(dest,row["target"])
        if "base" in row:data=path_under(base,row["base"]).read_bytes()
        elif "ref" in row:data=path_under(fixed,row["ref"]).read_bytes()
        else:data=b""
        if "snippet" in row:
            if data:data=combine(data.decode(),row["snippet"]).encode()
            else:data=(ROOT/"cases"/row["snippet"]).read_bytes()
        path.parent.mkdir(parents=True,exist_ok=True)
        # Replace inode (also avoids changing source snapshots if copied as links).
        tmp=path.with_name(path.name+".bench-new")
        tmp.write_bytes(data);tmp.replace(path)
        results[row["target"]]=sha(data)
    return results
def ref_source(t,fixed,dest):
    result={}
    for name in t["reference_sources"]:
        source=path_under(fixed,name);target=path_under(dest,name)
        G(source.is_file() and not source.is_symlink(),"reference source absent")
        target.parent.mkdir(parents=True,exist_ok=True)
        data=source.read_bytes()
        tmp=target.with_name(target.name+".bench-new");tmp.write_bytes(data);tmp.replace(target)
        result[name]=sha(data)
    return result
def lock_identity(root,t):
    files=("package.json","bun.lock","bunfig.toml") if t["language"]=="bun" else ("package.json","package-lock.json","tsconfig.json") if t["language"]=="node" else ()
    result={p:sha((Path(root)/p).read_bytes()) for p in files if (Path(root)/p).is_file()}
    G(t["language"]=="python" or "package.json" in result and ("bun.lock" in result or "package-lock.json" in result),"missing lockfile")
    return result
def resolve_image(t):
    tag=IMAGES[t["language"]]
    subprocess.run(["docker","pull",tag],check=True,stdout=subprocess.DEVNULL,timeout=600)
    ds=json.loads(command("docker","image","inspect","--format","{{json .RepoDigests}}",tag))
    G(isinstance(ds,list) and len(ds)==1 and re.fullmatch(r"[A-Za-z0-9_./:-]+@sha256:[a-f0-9]{64}",ds[0]),"image digest ambiguous")
    return ds[0]
def env_for(t):
    return {"CI":"true","GITHUB_ACTIONS":"false","NO_COLOR":"1","FORCE_COLOR":"0","TZ":"UTC","LANG":"C.UTF-8","HOME":"/tmp/home",
      "PYTHONDONTWRITEBYTECODE":"1","PYTHONUNBUFFERED":"1","ORCHESTRA_OMNI_CONTROL":"declared",
      "ORCHESTRA_EXPERIMENTAL_OMNI_SPAWNER":"0","ORCHESTRA_INHERIT_CREDENTIALS":"0","ORCHESTRA_DISABLE_MODELS_FETCH":"true",
      "PATH":"/bench-bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/work/node_modules/.bin"}
def run(t,root,image,argv,*,cwd=None,install=False,timeout=180):
    """Only allowlisted host-selected argv. No shell, model or secret in container."""
    root=Path(root).resolve();name="hugr-eng-"+uuid.uuid4().hex[:16]
    args=["docker","run","--rm","--name",name,"--network","bridge" if install else "none",
          "--read-only","--cap-drop=ALL","--security-opt=no-new-privileges",
          "--pids-limit=512","--cpus=2","--memory=6g","--user",f"{os.getuid()}:{os.getgid()}",
          "--tmpfs","/tmp:rw,exec,nosuid,nodev,size=2g",
          "--mount",f"type=bind,source={root},target=/work"+("" if install else ",readonly"),
          "--workdir","/work"+("/"+(cwd or t["cwd"]) if (cwd or t["cwd"])!="." else "")]
    for k,v in env_for(t).items():args+=["--env",k+"="+v]
    # Bun cold extraction is larger than the 2 GiB test tmpfs. Use the trusted
    # workspace disk only during installation; remove cache before any test.
    if install:args+=["--env","BUN_INSTALL_CACHE_DIR=/work/.bench-install-cache/bun","--env","npm_config_cache=/work/.bench-install-cache/npm"]
    if t["language"]=="bun":
        bun=Path(os.environ["BENCH_BUN"]).resolve()
        G(bun.is_file(),"Bun missing")
        args+=["--mount",f"type=bind,source={bun},target=/bench-bin/bun,readonly"]
    args+=[image,*argv]
    started=time.monotonic();proc=subprocess.Popen(args,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
        env={k:v for k,v in os.environ.items() if k in ("PATH","HOME","DOCKER_HOST","DOCKER_CONFIG","XDG_RUNTIME_DIR")})
    buf=bytearray();truncated=False;timed_out=False
    sel=selectors.DefaultSelector();sel.register(proc.stdout,selectors.EVENT_READ)
    try:
        while True:
            left=timeout-(time.monotonic()-started)
            if left<=0:timed_out=True;break
            ready=sel.select(min(1,left))
            if not ready:
                if proc.poll() is not None:break
                continue
            chunk=os.read(proc.stdout.fileno(),65536)
            if not chunk:break
            room=CAPTURE_LIMIT-len(buf)
            buf.extend(chunk[:room])
            if len(chunk)>room:truncated=True;break
    finally:
        sel.close()
        if timed_out or truncated:
            subprocess.run(["docker","rm","-f",name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30)
        try:code=proc.wait(timeout=10)
        except subprocess.TimeoutExpired:proc.kill();code=proc.wait()
        proc.stdout.close()
    return {"exit":code,"timeout":timed_out,"truncated":truncated,"ms":round((time.monotonic()-started)*1000),"bytes":len(buf),"sha256":sha(bytes(buf))},bytes(buf)
def install(t,root,image):
    before=lock_identity(root,t)
    if t["language"]=="python":return {"lock":before,"install":None}
    argv=["npm","ci","--ignore-scripts","--no-audit","--no-fund"] if t["language"]=="node" else ["bun","install","--frozen-lockfile","--ignore-scripts"]
    cache=Path(root)/".bench-install-cache"
    G(not cache.exists(),"unexpected dependency cache")
    r,b=run(t,root,image,argv,cwd=".",install=True,timeout=1200)
    if cache.exists():shutil.rmtree(cache)
    if r["exit"] or r["timeout"] or r["truncated"]:
        print("INSTALL BLOCKED",r,b[-8000:].decode(errors="replace"),flush=True);raise ValueError("locked dependency install failed")
    G(lock_identity(root,t)==before,"install changed dependency manifests")
    return {"lock":before,"install":r}
def parse_tests(t,b):
    s=b.decode(errors="replace");kind=t["language"]
    if kind=="node":
        def last(k):
            a=re.findall(r"(?m)^# "+k+r" (\d+)\s*$",s)
            return int(a[-1]) if a else None
        n,p,f,skip=map(last,("tests","pass","fail","skipped"))
        if n is None or p is None or f is None or skip is None:return None
        return dict(tests=n,passed=p,failed=f,skipped=skip)
    if kind=="bun":
        def last(k):
            a=re.findall(r"(?m)^\s*(\d+) "+k+r"\s*$",s)
            return int(a[-1]) if a else None
        p,f,skip=map(last,("pass","fail","skip"))
        if p is None or f is None:return None
        skip=skip or 0
        return dict(tests=p+f+skip,passed=p,failed=f,skipped=skip)
    n=re.findall(r"(?m)^Ran (\d+) tests? in",s)
    if not n:return None
    n=int(n[-1]);ok=re.search(r"(?m)^OK(?: \((.*?)\))?\s*$",s);failed=re.search(r"(?m)^FAILED \((.*?)\)\s*$",s)
    if not ok and not failed:return None
    totals=dict(re.findall(r"(\w+)=(\d+)",(ok or failed).group(1) or ""))
    f=int(totals.get("failures",0))+int(totals.get("errors",0))
    skip=int(totals.get("skipped",0))+int(totals.get("expected failures",0))
    return dict(tests=n,passed=n-f-skip,failed=f,skipped=skip)
def test(t,root,image,argv,label,*,expect_pass=None,min_tests=1,debug=False):
    r,b=run(t,root,image,argv,timeout=300)
    r["counts"]=parse_tests(t,b)
    p=r["counts"]
    ok=not r["timeout"] and not r["truncated"] and p is not None and p["tests"]>=min_tests
    r["valid"]=bool(ok)
    r["success"]=bool(ok and r["exit"]==0 and p["failed"]==0 and p["passed"]>0)
    print("ENGINEERING TEST",t["id"],label,json.dumps(r,sort_keys=True),flush=True)
    if not ok or (expect_pass is not None and r["success"]!=expect_pass):
        if debug:print("OFFLINE QUALIFICATION DIAGNOSTIC",b[-16000:].decode(errors="replace"),flush=True)
        raise ValueError("unexpected result for "+label)
    return r,b
