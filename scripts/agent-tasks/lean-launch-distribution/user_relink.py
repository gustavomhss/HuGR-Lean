#!/usr/bin/env python3
"""Relink the retained native bridge; never install or modify system libraries."""
import argparse, hashlib, json, pathlib, re, struct, subprocess, os
P=pathlib.Path
ARCH={"x64":("amd64",62),"arm64":("arm64",183)}
ENV={"PATH":"/usr/bin:/bin","LC_ALL":"C","LANG":"C"}
def require(ok,msg):
    if not ok:raise ValueError(msg)
def run(args,cwd=None):
    return subprocess.run([str(x) for x in args],env=ENV,cwd=cwd,stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=180,check=True).stdout
def facts(p):
    require(p.is_file() and not p.is_symlink(),"Expected regular retained file "+str(p))
    h=hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda:f.read(1048576),b""):h.update(b)
    return {"bytes":p.stat().st_size,"sha256":h.hexdigest()}
def verify_elf(p,arch):
    with p.open("rb") as f:
        data=f.read()
    require(len(data)>=64 and data[:6]==b"\x7fELF\x02\x01","Expected ELF64 LE")
    require(struct.unpack_from("<H",data,18)[0]==ARCH[arch][1],"Wrong architecture")
    off=struct.unpack_from("<Q",data,32)[0];size,num=struct.unpack_from("<HH",data,54)
    require(size>=56 and num>0 and off+size*num<=len(data),"Invalid ELF headers")
    require(all(struct.unpack_from("<I",data,off+i*size)[0]!=3 for i in range(num)),"Dynamic loader not permitted")
def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("--builder",required=True,type=P,help="Extracted kit builders/x64 or builders/arm64")
    a.add_argument("--output",required=True,type=P,help="New empty output directory (never a system installation)")
    a.add_argument("--modified-library-dir",type=P,help="Optional local ABI-compatible modified libc.a directory")
    x=a.parse_args();root=x.builder.resolve(strict=True);out=x.output.absolute()
    require(os.geteuid()!=0,"Run only as an unprivileged local owner")
    require(not out.exists() and not out.is_relative_to(root),"Output must be new and outside source kit")
    proof=json.loads((root/"build-provenance.json").read_bytes());arch=proof["arch"]
    require(arch in ARCH and run(["dpkg","--print-architecture"]).decode().strip()==ARCH[arch][0],"Use the matching native architecture")
    require(run(["getconf","GNU_LIBC_VERSION"]).decode().strip()=="glibc 2.39","Use the matching Ubuntu 24.04/glibc 2.39 environment")
    for p in proof["packages"]:
        info=run(["dpkg-query","-W","-f=${Version}\t${source:Package}\t${source:Version}",p["binary"]]).decode().split("\t")
        require(info==[p["version"],p["source"],p["source_version"]],"Exact original compiler/CRT/library package version differs: "+p["binary"])
    obj=root/"relink/bridge.o"
    require(facts(obj)==proof["bridge_files"]["bridge.o"],"Retained object digest differs")
    out.mkdir()
    bridge=out/"bridge";linkmap=out/"bridge.map";args=["/usr/bin/cc","-static"]
    local_lib=None
    if x.modified_library_dir:
        localdir=x.modified_library_dir.resolve(strict=True);local_lib=localdir/"libc.a"
        facts(local_lib);args.append("-L"+str(localdir))
    run(args+[str(obj),"-Wl,-Map,"+str(linkmap),"-o",str(bridge)])
    verify_elf(bridge,arch);digest=facts(bridge)
    if local_lib:
        body=linkmap.read_text()
        require(re.search(re.escape(str(local_lib))+r"\([^)]+\)",body),"Modified libc.a was not actually selected")
    else:require(digest==proof["bridge_files"]["bridge"],"Exact original relink differs")
    manifest={"schema":2,"arch":arch,"libc":{"family":"glibc","version":"2.39"},**digest}
    (out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    print("RELINK HELPER "+json.dumps({"arch":arch,"original_exact":local_lib is None,
           "modified_libc_selected":local_lib is not None,"helper":digest,"manifest":manifest,
           "no_install_performed":True},separators=(",",":")))
if __name__=="__main__":main()
