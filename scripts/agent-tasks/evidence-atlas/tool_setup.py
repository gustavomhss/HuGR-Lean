"""Acquire pinned public binary/package dependencies. Preflight performs only version/help checks."""
import argparse,hashlib,json,os,pathlib,shutil,subprocess,tarfile,tempfile
from rubric import sha,compact
P=pathlib.Path
W=P(os.environ["GITHUB_WORKSPACE"])
D=W/"docs/benchmark/evidence-atlas"
def read(p):return json.loads(p.read_text())
def write(p,o):p.write_text(json.dumps(o,sort_keys=True,indent=2,ensure_ascii=False)+"\n")
def invoke(args,cwd,env,timeout=240):
    return subprocess.run(args,cwd=cwd,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,check=True)
def download_env(home):
    home.mkdir(exist_ok=True)
    return {"PATH":os.environ["PATH"],"HOME":str(home),"LANG":"C.UTF-8","CI":"1","NO_COLOR":"1","npm_config_registry":"https://registry.npmjs.org","npm_config_audit":"false","npm_config_fund":"false","npm_config_ignore_scripts":"true"}
def no_net_prefix():
    return ["sudo","-n","unshare","--net","--setuid",str(os.getuid()),"--setgid",str(os.getgid()),"env","-i"]
def isolated(cmd,env,cwd,timeout=45):
    return subprocess.run(no_net_prefix()+[k+"="+v for k,v in env.items()]+cmd,cwd=cwd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout)
def prove_namespace(home):
    env={"PATH":os.environ["PATH"],"HOME":str(home),"LANG":"C.UTF-8"}
    host=os.readlink("/proc/self/ns/net")
    p=isolated(["python3","-c","import os,socket,json;print(json.dumps({'ns':os.readlink('/proc/self/ns/net'),'ifaces':sorted(x[1] for x in socket.if_nameindex()),'routes':open('/proc/net/route').read().splitlines()[1:]}))"],env,home)
    if p.returncode!=0:raise RuntimeError("offline namespace unavailable")
    proof=json.loads(p.stdout)
    if proof['ns']==host or proof['ifaces']!=['lo'] or any(r.split()[1]=='00000000' for r in proof['routes'] if len(r.split())>1):raise RuntimeError("offline namespace not isolated")
def npm_tar(pkg,ver,root,env):
    p=invoke(["npm","pack",pkg+"@"+ver,"--pack-destination",str(root),"--json","--ignore-scripts"],root,env)
    x=json.loads(p.stdout);assert len(x)==1
    f=root/x[0]["filename"];assert f.is_file() and str(f.parent)==str(root)
    return {"pkg":pkg,"version":ver,"integrity":x[0]["integrity"],"sha256":sha(f.read_bytes()),"name":f.name}
def install(arm,root,expected=None):
    spec=read(D/"tools.json");item=next(s for s in spec["arms"] if s["arm"]==arm)
    root.mkdir(parents=True,exist_ok=False);home=root/"home";env=download_env(home);download=root/"downloads";download.mkdir()
    result={"arm":arm,"kind":item["kind"],"status":"unavailable","source_commit":item.get("h"),"version":item.get("ref"),"network_isolated":False}
    try:
        prove_namespace(home);result["network_isolated"]=True
        token=spec["tokenizer"];tar=npm_tar(token["pkg"],token["version"],download,env)
        assert tar["sha256"]==token["sha"];tars=[tar];deps={token["pkg"]:token["version"]}
        if item["kind"]=="npm":
            pkg=npm_tar(item["pkg"],item["version"],download,env)
            if item.get("tarSha"):assert pkg["sha256"]==item["tarSha"]
            tars.append(pkg);deps[item["pkg"]]=item["version"]
        result["tarballs"]=tars
        if expected is not None:assert expected["tarballs"]==tars
        npm=root/"npm";npm.mkdir()
        package={"name":"atlas-"+arm,"version":"1.0.0","private":True,"dependencies":deps}
        write(npm/"package.json",package)
        if expected is None:
            invoke(["npm","install","--ignore-scripts","--no-audit","--no-fund"],npm,env,timeout=300)
        else:
            write(npm/"package-lock.json",expected["npm_lock"])
            invoke(["npm","ci","--ignore-scripts","--no-audit","--no-fund"],npm,env,timeout=300)
        lock=read(npm/"package-lock.json")
        assert all(not p.get("resolved") or p["resolved"].startswith("https://registry.npmjs.org/") for p in lock.get("packages",{}).values())
        if expected is not None:assert lock==expected["npm_lock"]
        result["npm_lock"]=lock
        result["npm_lock_digest"]=sha(compact(lock).encode())
        for t in tars:
            ent=lock["packages"]["node_modules/"+t["pkg"]]
            assert ent["version"]==t["version"] and ent["integrity"]==t["integrity"]
        if item["kind"] in ("archive","binary"):
            f=download/item["asset"]
            invoke(["curl","-fLsS","--retry","2","--max-time","240",item["url"],"-o",str(f)],download,env,timeout=300)
            assert sha(f.read_bytes())==item["sha"];result["asset_sha"]=item["sha"]
            bin_dir=root/"bin";bin_dir.mkdir();binary=bin_dir/item["bin"]
            if item["kind"]=="binary":shutil.copyfile(f,binary)
            else:
                with tarfile.open(f,"r:gz") as t:
                    members=[m for m in t.getmembers() if m.isfile() and P(m.name).name==item["bin"]]
                    if len(members)!=1:raise RuntimeError("release archive binary not unique")
                    with t.extractfile(members[0]) as a,binary.open("wb") as b:shutil.copyfileobj(a,b)
            binary.chmod(0o700)
        elif item["kind"]=="npm":binary=npm/"node_modules/.bin"/item["bin"]
        else:binary=None
        probe_env={"PATH":os.environ["PATH"],"HOME":str(home),"LANG":"C.UTF-8","XDG_CONFIG_HOME":str(home/"config"),"XDG_DATA_HOME":str(home/"data"),"XDG_CACHE_HOME":str(home/"cache"),"XDG_STATE_HOME":str(home/"state"),"DO_NOT_TRACK":"1","RTK_TELEMETRY_DISABLED":"1","L0_COMPRESSOR_NO_TELEMETRY":"1"}
        if binary:
            args=[str(binary),"--help"] if arm=="cca" else [str(binary),"--version"]
            p=isolated(args,probe_env,home,60)
            result["version_exit"]=p.returncode;result["version_sha"]=sha(p.stdout+p.stderr)
            if p.returncode!=0:raise RuntimeError("version or help exit "+str(p.returncode))
            if item["kind"]!="npm" and item["ref"].removeprefix("v") not in (p.stdout+p.stderr).decode(errors="replace"):raise RuntimeError("version not identified")
            result["binary_sha"]=sha(binary.resolve().read_bytes())
            if expected is not None:assert result["binary_sha"]==expected["binary_sha"]
            if arm=="sift":
                p=isolated([str(binary),"sift","--help"],probe_env,home)
                if p.returncode!=0 or b"keep_originals" not in p.stdout+p.stderr:raise RuntimeError("sift command not qualified")
        result["status"]="installed"
    except (Exception,AssertionError) as e:
        # Do not print command stdout/stderr. Exact stage and class only.
        result["reason"]=type(e).__name__+":"+str(e)[:160] if isinstance(e,RuntimeError) else type(e).__name__
    write(root/"install.json",result)
    return result
def main():
    a=argparse.ArgumentParser();a.add_argument("--arm",required=True);a.add_argument("--root",required=True);a.add_argument("--locked",action="store_true");args=a.parse_args()
    expected=None
    if args.locked:
        expected=read(D/"tools-lock.json")["arms"][args.arm]
        if expected["status"]!="installed":
            root=P(args.root);root.mkdir();write(root/"install.json",expected);print("ATLAS INSTALL preserved unavailable",args.arm,flush=True);return
    r=install(args.arm,P(args.root),expected)
    print("ATLAS INSTALL "+args.arm+" "+r["status"],flush=True)
if __name__=="__main__":main()
