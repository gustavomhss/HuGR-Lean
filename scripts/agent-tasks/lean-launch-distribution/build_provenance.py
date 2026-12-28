#!/usr/bin/env python3
"""Inventory the actual native link, retain object/source/map and verified relink."""
import argparse, hashlib, json, os, pathlib, re, shutil, subprocess
P=pathlib.Path
ENV={"PATH":"/usr/bin:/bin","LC_ALL":"C","LANG":"C"}
ARCH={"amd64":"x64","arm64":"arm64"}
NAME=re.compile(r"[a-z0-9][a-z0-9+.-]*(?::[a-z0-9-]+)?\Z")

def require(value,message):
    if not value:raise ValueError(message)
def run(args,cwd=None,timeout=60):
    r=subprocess.run([str(x) for x in args],cwd=cwd,env=ENV,stdin=subprocess.DEVNULL,
                     stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,check=True)
    return r.stdout.decode("utf-8","strict")
def digest(path):
    require(path.is_file() and not path.is_symlink(),"Expected regular file: "+str(path))
    h=hashlib.sha256()
    with path.open("rb") as f:
        for b in iter(lambda:f.read(1048576),b""):h.update(b)
    return {"sha256":h.hexdigest(),"bytes":path.stat().st_size}
def write_json(p,obj):p.write_text(json.dumps(obj,sort_keys=True,indent=2)+"\n")
def owner(path):
    found=set()
    for query in {str(path),os.path.normpath(str(path)),str(path.resolve())}:
        r=subprocess.run(["dpkg-query","-S",query],env=ENV,capture_output=True,text=True,timeout=15)
        if r.returncode:continue
        for line in r.stdout.splitlines():
            packages,sep,listed=line.rpartition(": ")
            if sep and listed==query:
                found.update(x for x in packages.split(", ") if NAME.fullmatch(x))
    require(len(found)==1,"Missing/ambiguous package owner: "+str(path))
    return found.pop()
def package(name):
    fields=run(["dpkg-query","-W","-f=${binary:Package}\t${Version}\t${Architecture}\t${source:Package}\t${source:Version}\t${db:Status-Status}\n",name]).strip().split("\t")
    require(len(fields)==6 and fields[5]=="installed","Package not installed: "+name)
    binary,version,arch,source,source_version,_=fields
    require(NAME.fullmatch(binary) and NAME.fullmatch(source) and ":" not in source and source_version,"Invalid installed package metadata")
    return {"binary":binary,"version":version,"arch":arch,"source":source,"source_version":source_version}
def native_file(raw):
    path=P(raw);real=path.resolve(strict=True)
    require(str(real).startswith(("/usr/","/lib/","/lib64/")),"Unexpected native input path: "+str(real))
    return {"linker_path":str(path),"resolved":str(real),**digest(real),"owner":owner(path)}
def tool(raw):
    p=P(raw) if "/" in raw else P(shutil.which(raw,path=ENV["PATH"]) or "")
    return native_file(str(p.resolve(strict=True)))
def link_inputs(path,arch):
    actual=set();objects=0;synthetic=[]
    for line in path.read_text(encoding="utf-8").splitlines():
        m=re.match(r"^\s*LOAD\s+(.+?)\s*$",line)
        if m:
            name=m.group(1)
            if P(name).name=="bridge.o":objects+=1;continue
            # AArch64 GNU ld emits a synthetic fake input for generated stubs,
            # not a filesystem object. Preserve its exact label and tool identity.
            if arch=="arm64" and name=="linker stubs":synthetic.append(name);continue
            require(P(name).is_absolute(),"Unknown relative linker input: "+name)
            actual.add(name)
        m=re.match(r"^\s*(/[^\s()]+\.a)\([^)]+\)",line)
        if m:actual.add(m.group(1))
    require(objects==1 and actual,"Missing actual bridge object or linked inputs")
    return [native_file(x) for x in sorted(actual)],synthetic
def copy_notices(packages,out):
    out.mkdir()
    rows=[]
    for p in packages:
        original=P("/usr/share/doc")/p["binary"].split(":")[0]/"copyright"
        source=original.resolve(strict=True)
        require(str(source).startswith("/usr/share/doc/") and source.is_file(),"Unexpected copyright file")
        dest=out/(p["binary"].replace(":","_")+".copyright")
        shutil.copyfile(source,dest)
        rows.append({"package":p["binary"],"file":dest.name,**digest(dest)})
    for name in ("LGPL-2.1","GPL-2","GPL-3"):
        source=P("/usr/share/common-licenses")/name
        require(source.is_file(),"Missing standard license text "+name)
        dest=out/("common-"+name)
        shutil.copyfile(source,dest);rows.append({"package":"standard-license-text","file":dest.name,**digest(dest)})
    return rows
def main():
    a=argparse.ArgumentParser()
    for name in ("build","dist-native","out","candidate","arch","security-proof"):a.add_argument("--"+name,required=True)
    args=a.parse_args();build=P(args.build).resolve(strict=True);out=P(args.out).absolute()
    require(re.fullmatch(r"[0-9a-f]{40}",args.candidate),"Invalid source identity")
    require(run(["git","rev-parse","HEAD"]).strip()==args.candidate,"Builder source mismatch")
    arch=ARCH.get(run(["dpkg","--print-architecture"]).strip())
    require(arch==args.arch,"Native architecture mismatch")
    require(run(["getconf","GNU_LIBC_VERSION"]).strip()=="glibc 2.39","Unqualified libc")
    out.mkdir();kit=out/"relink";kit.mkdir()
    for name in ("bridge.c","bridge.o","bridge.map","bridge"):
        f=build/name
        digest(f);shutil.copy2(f,kit/name)
    bridge={name:digest(kit/name) for name in ("bridge.c","bridge.o","bridge.map","bridge")}
    linked,synthetic=link_inputs(kit/"bridge.map",arch)
    require(any(P(x["resolved"]).name=="libc.a" for x in linked),"Actual static libc absent")
    cc=tool("/usr/bin/cc");ld=tool(run(["/usr/bin/cc","-print-prog-name=ld"]).strip())
    cc1=tool(run(["/usr/bin/cc","-print-prog-name=cc1"]).strip())
    assembler=tool(run(["/usr/bin/cc","-print-prog-name=as"]).strip())
    names=sorted({x["owner"] for x in [*linked,cc,ld,cc1,assembler]})
    packages=[package(x) for x in names]
    # Exact linked source packages plus compiler/linker sources for relink and
    # any linker-generated stubs; deduplicate identical source payloads later.
    required=sorted({(p["source"],p["source_version"]) for p in packages})
    require(any(x[0]=="glibc" for x in required),"No corresponding glibc source identity")
    security=json.loads(P(args.security_proof).read_bytes())
    from native_archive import validate_security
    validate_security({"security_pin":security,"packages":packages,
                       "source_requirements":[{"source":s,"version":v} for s,v in required]},arch)
    notices=copy_notices(packages,out/"notices")
    run(["/usr/bin/cc","-static","bridge.o","-o","bridge.relinked"],cwd=kit)
    require(digest(kit/"bridge.relinked")==bridge["bridge"],"Actual object relink changed executable")
    (kit/"bridge.relinked").unlink()
    native=P(args.dist_native)/arch
    manifest=json.loads((native/"manifest.json").read_bytes())
    require(manifest=={"schema":2,"arch":arch,"libc":{"family":"glibc","version":"2.39"},"bytes":bridge["bridge"]["bytes"],"sha256":bridge["bridge"]["sha256"]},"Native manifest differs from actual link")
    for name in ("bash","sh","shell"):
        require(digest(native/name/name)==bridge["bridge"],"Helper copy differs from actual link")
    shutil.copytree(native,out/"native"/arch)
    facts={"schema":1,"candidate":args.candidate,"arch":arch,"libc":"glibc 2.39",
           "manifest":manifest,"bridge_files":bridge,"linked_inputs":linked,"synthetic_linker_inputs":synthetic,"packages":packages,
           "source_requirements":[{"source":s,"version":v} for s,v in required],
           "security_pin":security,
           "toolchain":{"cc":cc,"ld":ld,"cc1":cc1,"as":assembler,"cc_version":run(["/usr/bin/cc","--version"]).splitlines()[0],
                        "ld_version":run([ld["resolved"],"--version"]).splitlines()[0],
                        "target":run(["/usr/bin/cc","-dumpmachine"]).strip()},
           "notices":notices,"relink":{"command":"cc -static bridge.o -o bridge.relinked","exact":True},
           "publication":"blocked until durable corresponding-source delivery and license review"}
    write_json(out/"build-provenance.json",facts)
    print("NATIVE BUILD "+json.dumps({"candidate":args.candidate,"arch":arch,"manifest":manifest,
           "source_requirements":facts["source_requirements"],"relink_exact":True,"linked_inputs":len(linked),"synthetic_linker_inputs":synthetic},separators=(",",":")),flush=True)
if __name__=="__main__":main()
