#!/usr/bin/env python3
"""Strict same-archive native helper assembly and archive verification."""
import argparse, hashlib, json, os, pathlib, re, shutil, struct, tarfile, tempfile, io
P=pathlib.Path
ARCHES={"x64":62,"arm64":183}
NAMES=("bash","sh","shell")
NATIVE="dist/cli/launch-shells/native"
LICENSE="licenses/native-launch"
MAX=64*1024*1024
SHA=re.compile(r"[a-f0-9]{64}\Z")
CANDIDATE=re.compile(r"[a-f0-9]{40}\Z")

def require(x,message):
    if not x:raise ValueError(message)
def facts(data):return {"sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data)}
def read(p):
    require(p.is_file() and not p.is_symlink() and p.stat().st_size<=MAX,"Missing/unsafe native file "+str(p))
    return p.read_bytes()
def json_file(p):return json.loads(read(p))
def write_json(p,o):p.write_text(json.dumps(o,sort_keys=True,indent=2)+"\n")
def regular_inventory(root):
    require(root.is_dir() and not root.is_symlink(),"Missing artifact directory "+str(root))
    items={}
    for f in root.rglob("*"):
        require(not f.is_symlink(),"Unexpected symlink "+str(f))
        if f.is_file():items[f.relative_to(root).as_posix()]=f
        else:require(f.is_dir(),"Unexpected artifact member "+str(f))
    return items
def static_elf(data,arch):
    require(len(data)>=64 and data[:6]==b"\x7fELF\x02\x01","Expected ELF64 LE")
    require(struct.unpack_from("<H",data,18)[0]==ARCHES[arch],"ELF machine mismatch")
    # ELF64 program headers; no dynamic loader may consume env before bridge.
    phoff=struct.unpack_from("<Q",data,32)[0];entry_size,entries=struct.unpack_from("<HH",data,54)
    require(entry_size>=56 and entries>0 and phoff+entry_size*entries<=len(data),"Invalid ELF program headers")
    require(all(struct.unpack_from("<I",data,phoff+i*entry_size)[0]!=3 for i in range(entries)),"Dynamic PT_INTERP forbidden")
def expected_native(arch):return {f"{arch}/manifest.json",*(f"{arch}/{name}/{name}" for name in NAMES)}
def validate_native(read_file,arch,manifest=None,mode=None):
    got=json.loads(read_file(f"{arch}/manifest.json"))
    require(got.get("schema")==2 and got.get("arch")==arch and got.get("libc")=={"family":"glibc","version":"2.39"},"Native manifest architecture/libc/schema mismatch")
    require(type(got.get("bytes")) is int and 0<got["bytes"]<=MAX and SHA.fullmatch(got.get("sha256","")),"Native manifest digest/size invalid")
    if manifest is not None:require(got==manifest,"Native manifest differs from build provenance")
    for name in NAMES:
        key=f"{arch}/{name}/{name}";data=read_file(key)
        require(facts(data)=={"sha256":got["sha256"],"bytes":got["bytes"]},"Native helper bytes differ")
        static_elf(data,arch)
        if mode is not None:require(mode(key)&0o111,"Native helper executable mode missing")
    return got
def validate_builder(root,arch,candidate):
    files=regular_inventory(root)
    proof=json_file(root/"build-provenance.json")
    require(proof.get("schema")==1 and proof.get("candidate")==candidate and proof.get("arch")==arch and proof.get("libc")=="glibc 2.39" and proof.get("relink",{}).get("exact") is True,"Builder identity/relink mismatch")
    bridge=proof["bridge_files"]
    require(set(bridge)=={"bridge","bridge.c","bridge.o","bridge.map"},"Incomplete actual link evidence")
    for name,meta in bridge.items():require(facts(read(root/"relink"/name))==meta,"Actual link evidence changed "+name)
    require(regular_inventory(root/"native").keys()==expected_native(arch),"Unexpected native builder files")
    manifest=validate_native(lambda p:read(root/"native"/p),arch,proof["manifest"])
    require(bridge["bridge"]=={"sha256":manifest["sha256"],"bytes":manifest["bytes"]},"Relink/helper digest mismatch")
    notices=proof["notices"];require(len(notices)>0,"Missing linked component notices")
    expected=set()
    for row in notices:
        n=row["file"];require(re.fullmatch(r"[A-Za-z0-9_.+-]+",n) and n not in expected,"Unsafe/duplicate notice file")
        require(facts(read(root/"notices"/n))=={"sha256":row["sha256"],"bytes":row["bytes"]},"Notice differs")
        expected.add(n)
    require({"common-LGPL-2.1","common-GPL-2","common-GPL-3"}<=expected,"Missing LGPL/runtime license texts")
    require(regular_inventory(root/"notices").keys()==expected,"Unexpected notice inventory")
    require(files.keys()=={"build-provenance.json",*(f"relink/{n}" for n in bridge),
                            *(f"native/{n}" for n in expected_native(arch)),*(f"notices/{n}" for n in expected)},"Unexpected builder artifact inventory")
    req=proof["source_requirements"]
    require(req and any(x["source"]=="glibc" for x in req),"Missing exact libc source requirement")
    return proof

def source_pairs(proofs):
    return {(x["source"],x["version"]) for p in proofs for x in p["source_requirements"]}

def validate_source_index(index,proofs,candidate):
    require(index.get("schema")==1 and index.get("candidate")==candidate and index.get("complete") is True,"Missing source kit proof")
    require(SHA.fullmatch(index.get("kit_sha256","")) and type(index.get("kit_bytes")) is int and index["kit_bytes"]>0,"Invalid kit identity")
    src=index["sources"]
    pairs={(r["source"],r["version"]) for r in src}
    require(pairs==source_pairs(proofs) and len(src)==len(pairs),"Exact source package inventory mismatch")
    for r in src:
        require(r.get("file_inventory") and any(x["file"].endswith(".dsc") for x in r["file_inventory"]),"Missing corresponding DSC inventory")
        for f in r["file_inventory"]:
            require(SHA.fullmatch(f["sha256"]) and type(f["bytes"]) is int and f["bytes"]>=0,"Invalid source checksum")
    require(index.get("materialization_verified") is True and type(index.get("source_unique_bytes")) is int and type(index.get("source_original_bytes")) is int and 0<index["source_unique_bytes"]<=index["source_original_bytes"],"Source materialization/dedup proof missing")
    require(index.get("durable_delivery_verified") is False,"Rehearsal must not claim durable delivery")
def assemble(builders,index_path,checkout,candidate):
    require(CANDIDATE.fullmatch(candidate),"Invalid candidate identity")
    roots={arch:builders/("native-launch-helper-"+arch) for arch in ARCHES}
    require({p.name for p in builders.iterdir()}=={p.name for p in roots.values()},"Missing or unexpected native builder artifacts")
    proofs=[validate_builder(roots[arch],arch,candidate) for arch in ARCHES]
    index=json_file(index_path);validate_source_index(index,proofs,candidate)
    native=checkout/NATIVE;licenses=checkout/LICENSE
    require(native.exists() and not native.is_symlink(),"Expected source build staging")
    require(not licenses.exists(),"Refuse overwriting tracked/previous native notices")
    shutil.rmtree(native);native.mkdir()
    licenses.mkdir()
    for arch,proof in zip(ARCHES,proofs):
        source=roots[arch]
        shutil.copytree(source/"native"/arch,native/arch)
        for name in NAMES:os.chmod(native/arch/name/name,0o755)
        dst=licenses/arch;dst.mkdir()
        shutil.copyfile(source/"build-provenance.json",dst/"build-provenance.json")
        shutil.copytree(source/"notices",dst/"notices")
    shutil.copyfile(index_path,licenses/"source-index.json")
    (licenses/"README.md").write_text(
        "# Native static launch objects\n\n"
        "The bridge source is original MIT material. See per-architecture build-provenance.json "
        "and notices for the exact native static link inputs and Ubuntu source identities. "
        "source-index.json binds the corresponding source/relink kit, which includes the actual "
        "generated C, object, linker map, source packages and relink instructions. "
        "This is an unpublished rehearsal: durable delivery and license review remain prerequisites "
        "before distributing a release. Temporary Actions evidence is not a durable source offer.\n")
    inventory={p:facts(read(f)) for p,f in sorted(regular_inventory(licenses).items())}
    write_json(licenses/"manifest.json",{"schema":1,"candidate":candidate,"architectures":list(ARCHES),
                "files":inventory,"source_kit_sha256":index["kit_sha256"],"durable_delivery_verified":False})
    for arch,proof in zip(ARCHES,proofs):validate_native(lambda p:read(native/p),arch,proof["manifest"],lambda p:(native/p).stat().st_mode)
    print("NATIVE ASSEMBLY "+json.dumps({"candidate":candidate,"architectures":list(ARCHES),"source_kit_sha256":index["kit_sha256"]},separators=(",",":")),flush=True)

def verify_archive(path,candidate):
    native={};licenses={};modes={}
    with tarfile.open(path,"r:gz") as tar:
        for member in tar:
            if not member.name.startswith("package/"):continue
            name=member.name[len("package/"):]
            if name.startswith(NATIVE+"/") or name.startswith(LICENSE+"/"):
                require(member.isfile() and 0<=member.size<=MAX,"Nonregular/oversized native archive member")
                data=tar.extractfile(member).read(MAX+1)
                require(len(data)==member.size,"Truncated native archive member")
                base=NATIVE if name.startswith(NATIVE+"/") else LICENSE
                table=native if base==NATIVE else licenses
                key=name[len(base)+1:]
                require(key not in table and all(p and p not in (".","..") for p in key.split("/")),"Duplicate/unsafe native archive member")
                table[key]=data;modes[key]=member.mode
    require(native.keys()==set().union(*(expected_native(a) for a in ARCHES)),"Missing/extra native architecture entries")
    require("manifest.json" in licenses,"Missing native source/notice manifest")
    manifest=json.loads(licenses["manifest.json"])
    require(manifest.get("schema")==1 and manifest.get("candidate")==candidate and manifest.get("architectures")==list(ARCHES) and manifest.get("durable_delivery_verified") is False,"Native archive provenance identity mismatch")
    require(licenses.keys()==set(manifest["files"])|{"manifest.json"},"Missing/extra packaged native notices")
    for key,meta in manifest["files"].items():require(facts(licenses[key])==meta,"Packaged notice/provenance differs")
    proofs=[]
    for arch in ARCHES:
        proof=json.loads(licenses[f"{arch}/build-provenance.json"]);proofs.append(proof)
        require(proof["candidate"]==candidate and proof["arch"]==arch and proof["relink"]["exact"] is True,"Packaged builder identity mismatch")
        validate_native(lambda p:native[p],arch,proof["manifest"],lambda p:modes[p])
        for row in proof["notices"]:
            key=f"{arch}/notices/"+row["file"]
            require(key in licenses and facts(licenses[key])=={"sha256":row["sha256"],"bytes":row["bytes"]},"Packaged linked-component notice missing/different")
    index=json.loads(licenses["source-index.json"]);validate_source_index(index,proofs,candidate)
    require(index["kit_sha256"]==manifest["source_kit_sha256"],"Source kit binding differs")
    return {"candidate":candidate,"helpers":{a:json.loads(native[f"{a}/manifest.json"]) for a in ARCHES},"source_kit_sha256":index["kit_sha256"],"native_notice_files":len(licenses),"durable_delivery_verified":False}

def mutation_test(archive,candidate):
    # Rebuild private mutated copies only; never modify the real canonical tgz.
    tests=("missing-helper","wrong-libc","wrong-elf","nonexecutable","missing-notice","extra-arch")
    with tempfile.TemporaryDirectory(prefix="native-archive-mutations-") as td:
        for kind in tests:
            out=P(td)/(kind+".tgz");target=f"package/{NATIVE}/x64/bash/bash"
            with tarfile.open(archive,"r:gz") as src,tarfile.open(out,"w:gz") as dst:
                for member in src:
                    data=src.extractfile(member).read() if member.isfile() else None
                    if kind=="missing-helper" and member.name==target:continue
                    if kind=="missing-notice" and member.name==f"package/{LICENSE}/x64/notices/common-LGPL-2.1":continue
                    if kind=="nonexecutable" and member.name==target:member.mode=0o644
                    if kind=="wrong-elf" and member.name==target:
                        data=data[:18]+b"\xb7\x00"+data[20:]
                    if kind=="wrong-libc" and member.name==f"package/{NATIVE}/x64/manifest.json":
                        row=json.loads(data);row["libc"]["family"]="musl";data=(json.dumps(row)+"\n").encode()
                    if data is not None:member.size=len(data);dst.addfile(member,io.BytesIO(data))
                    else:dst.addfile(member)
                if kind=="extra-arch":
                    p=tarfile.TarInfo(f"package/{NATIVE}/unknown/manifest.json");p.size=2;dst.addfile(p,io.BytesIO(b"{}"))
            try:verify_archive(out,candidate)
            except (ValueError,KeyError,TypeError):continue
            raise AssertionError("Native archive mutation accepted: "+kind)
    print("NATIVE ARCHIVE MUTATIONS rejected "+str(len(tests)),flush=True)

def main():
    a=argparse.ArgumentParser()
    a.add_argument("mode",choices=["assemble","verify","mutations"])
    a.add_argument("--candidate",required=True);a.add_argument("--builders");a.add_argument("--source-index");a.add_argument("--checkout");a.add_argument("--archive")
    args=a.parse_args();require(CANDIDATE.fullmatch(args.candidate),"Invalid candidate")
    if args.mode=="assemble":assemble(P(args.builders),P(args.source_index),P(args.checkout),args.candidate)
    elif args.mode=="verify":print("NATIVE ARCHIVE "+json.dumps(verify_archive(P(args.archive),args.candidate),separators=(",",":")),flush=True)
    else:mutation_test(P(args.archive),args.candidate)
if __name__=="__main__":main()
