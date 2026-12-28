#!/usr/bin/env python3
"""Strict same-archive native helper assembly and archive verification."""
import argparse, hashlib, json, os, pathlib, re, shutil, struct, tarfile, tempfile, io, subprocess
from delivery_contract import make_plan, verify_plan, mutation_test as delivery_mutations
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
def validate_security(proof,arch):
    from toolchain_pin import LOCK, ARCH, version_set
    lock_bytes=read(LOCK);lock=json.loads(lock_bytes);s=proof.get("security_pin",{})
    require(s.get("schema")==1 and s.get("arch")==arch and s.get("dpkg_arch")==ARCH[arch][0] and
            s.get("official_uri")==ARCH[arch][2] and s.get("release")==lock["release"] and
            s.get("lock_sha256")==facts(lock_bytes)["sha256"] and s.get("source_revisions")==lock["revisions"] and
            s.get("components")==lock["components"][arch] and
            s.get("apt_authenticated") is True and s.get("reinstalled") is True,
            "Authenticated exact security pin absent/different")
    indexes=s.get("signed_indexes",{})
    require(len(indexes)==3 and all(SHA.fullmatch(h) for h in indexes.values()) and
            all(any(n.endswith("_dists_"+suite+"_InRelease") for n in indexes) for suite in ("noble","noble-updates","noble-security")) and
            SHA.fullmatch(s.get("keyring_sha256","")),"Missing signed-index identity")
    expected=version_set(lock,arch);rows=s.get("packages",[])
    require(len(rows)==len(expected) and {r["package"]:(r["source"],r["version"]) for r in rows}==expected,
            "Actual installed security package pins differ")
    require({(r["source"],r["version"]) for r in proof["source_requirements"]}==set(lock["revisions"].items()),
            "Actual linked source revisions differ from frozen security pin")
    require({(r["source"],r["source_version"]) for r in proof["packages"]}==set(lock["revisions"].items()),"Actual linked package source coverage differs")
    for r in proof["packages"]:
        name=r["binary"].split(":")[0]
        require(name in expected and r["arch"]==ARCH[arch][0] and
                (r["source"],r["source_version"])==expected[name] and r["version"]==expected[name][1],
                "Actual linker/compiler package differs from frozen security pin")
def validate_builder(root,arch,candidate):
    files=regular_inventory(root)
    proof=json_file(root/"build-provenance.json")
    require(proof.get("schema")==1 and proof.get("candidate")==candidate and proof.get("arch")==arch and proof.get("libc")=="glibc 2.39" and proof.get("relink",{}).get("exact") is True,"Builder identity/relink mismatch")
    validate_security(proof,arch)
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
    gcc_notices=[read(root/"notices"/n) for n in expected if "gcc" in n and n.endswith(".copyright")]
    markers=(b"GCC RUNTIME LIBRARY EXCEPTION",b"Version 3.1, 31 March 2009",b"Eligible Compilation Process",b"No Weakening of GCC Copyleft")
    require(gcc_notices and all(all(m in body for m in markers) for body in gcc_notices),"GCC runtime exception text missing from actual linked component notices")
    require(regular_inventory(root/"notices").keys()==expected,"Unexpected notice inventory")
    require(files.keys()=={"build-provenance.json",*(f"relink/{n}" for n in bridge),
                            *(f"native/{n}" for n in expected_native(arch)),*(f"notices/{n}" for n in expected)},"Unexpected builder artifact inventory")
    req=proof["source_requirements"]
    require(req and any(x["source"]=="glibc" for x in req),"Missing exact libc source requirement")
    return proof

def source_pairs(proofs):
    return {(x["source"],x["version"]) for p in proofs for x in p["source_requirements"]}

# Historical objects may be reused ONLY for the exact privately preserved Q2
# native build, and only after a local Git equality proof at assembly. The
# original build-candidate identity and raw provenance bytes remain unchanged.
Q2_NATIVE = "1d69bdaba9c41c0d09a9327df67d411f9bc99e09"
Q2_PROVENANCE = {"x64":"a42ff8e5f33abc2bf97adb17e943aee392eab0fae5d20ea6b8933bca4230a892",
                 "arm64":"79a213057ff7d05590c4bc28c5689895508a136215da88648a54d4c2cddce655"}
NATIVE_INPUTS = ["src", "tests", "package.json", "package-lock.json", "tsconfig.json", "tsconfig.build.json",
                 "scripts/build.mjs", "scripts/agent-tasks/lean-launch-distribution/build_provenance.py",
                 "scripts/agent-tasks/lean-launch-distribution/toolchain-lock.json",
                 "scripts/agent-tasks/lean-launch-distribution/toolchain_pin.py",
                 "scripts/agent-tasks/lean-launch-distribution/user_relink.py",
                 ".github/workflows/native-launch-build.yml"]
def build_candidate(index,candidate):
    require(index.get("candidate")==candidate,"Source-kit candidate mismatch")
    schema=index.get("schema")
    if schema==1:return candidate
    require(schema==2 and SHA.fullmatch(index.get("kit_readme_sha256","")),"Unknown/incomplete source index schema")
    actual=index.get("native_build_candidate")
    require(actual in (candidate,Q2_NATIVE),"Unqualified native build origin")
    if actual!=candidate:
        require(os.environ.get("HUGR_LEAN_PRIVATE_Q2_REUSE")=="1" and os.environ.get("GITHUB_ACTIONS")!="true",
                "Reused Q2 native evidence is a private qualification mode only")
    return actual
def verify_prior_provenance(index,candidate,raw):
    actual=build_candidate(index,candidate)
    if actual!=candidate:
        require(set(raw)==set(Q2_PROVENANCE) and all(facts(raw[a])["sha256"]==h for a,h in Q2_PROVENANCE.items()),"Reused build provenance differs from exact Q2")
    return actual
def verify_reuse_inputs(checkout,candidate,actual):
    if actual==candidate:return
    require(actual==Q2_NATIVE,"Unexpected reuse origin")
    def git(*args):return subprocess.check_output(["git","-C",str(checkout),*args])
    require(git("rev-parse","HEAD").decode().strip()==candidate,"Wrong private candidate checkout")
    git("merge-base","--is-ancestor",actual,candidate)
    git("diff","--exit-code",actual,candidate,"--",*NATIVE_INPUTS)
    git("diff","--exit-code",candidate,"--",*NATIVE_INPUTS)
def validate_source_index(index,proofs,candidate):
    actual=build_candidate(index,candidate)
    require(index.get("complete") is True and all(p["candidate"]==actual for p in proofs),"Missing source kit proof or native origin mismatch")
    require(SHA.fullmatch(index.get("kit_sha256","")) and type(index.get("kit_bytes")) is int and index["kit_bytes"]>0,"Invalid kit identity")
    src=index["sources"]
    pairs={(r["source"],r["version"]) for r in src}
    require(pairs==source_pairs(proofs) and len(src)==len(pairs),"Exact source package inventory mismatch")
    for r in src:
        require(r.get("file_inventory") and any(x["file"].endswith(".dsc") for x in r["file_inventory"]),"Missing corresponding DSC inventory")
        for f in r["file_inventory"]:
            require(SHA.fullmatch(f["sha256"]) and type(f["bytes"]) is int and f["bytes"]>=0,"Invalid source checksum")
    require(index.get("materialization_verified") is True and type(index.get("source_unique_bytes")) is int and type(index.get("source_original_bytes")) is int and 0<index["source_unique_bytes"]<=index["source_original_bytes"],"Source materialization/dedup proof missing")
    require(index.get("signed_index_all") is True and all(r.get("signed_index_verified") is True for r in src),"Unauthenticated corresponding sources")
    require(index.get("source_extraction_verified") is True and SHA.fullmatch(index.get("relink_helper_sha256","")),"Source extraction/user relink recipe proof missing")
    require(index.get("durable_delivery_verified") is False,"Rehearsal must not claim durable delivery")
def security_mutations(proofs,index,candidate):
    import copy
    count=0
    for proof in proofs:
        arch=proof["arch"]
        for change in ("stale-source","stale-linked","wrong-arch","missing-index","missing-pin","extra-package","untrusted-apt"):
            bad=copy.deepcopy(proof);pin=bad["security_pin"]
            if change=="stale-source":bad["source_requirements"][0]["version"]="0"
            elif change=="stale-linked":bad["packages"][0]["source_version"]="0"
            elif change=="wrong-arch":pin["arch"]="other"
            elif change=="missing-index":pin["signed_indexes"].pop(next(iter(pin["signed_indexes"])))
            elif change=="missing-pin":pin["packages"].pop()
            elif change=="extra-package":pin["packages"].append(pin["packages"][0])
            elif change=="untrusted-apt":pin["apt_authenticated"]=False
            try:validate_security(bad,arch)
            except (ValueError,KeyError,TypeError):count+=1
            else:raise AssertionError("Security mutation accepted "+change)
    bad=copy.deepcopy(index);bad["signed_index_all"]=False;bad["sources"][0]["signed_index_verified"]=False
    try:validate_source_index(bad,proofs,candidate)
    except ValueError:count+=1
    else:raise AssertionError("Unsigned source mutation accepted")
    print("NATIVE SECURITY MUTATIONS rejected "+str(count),flush=True)
def assemble(builders,index_path,checkout,candidate):
    require(CANDIDATE.fullmatch(candidate),"Invalid candidate identity")
    roots={arch:builders/("native-launch-helper-"+arch) for arch in ARCHES}
    require({p.name for p in builders.iterdir()}=={p.name for p in roots.values()},"Missing or unexpected native builder artifacts")
    index=json_file(index_path)
    actual=verify_prior_provenance(index,candidate,{a:read(roots[a]/"build-provenance.json") for a in ARCHES})
    verify_reuse_inputs(checkout,candidate,actual)
    proofs=[validate_builder(roots[arch],arch,actual) for arch in ARCHES]
    validate_source_index(index,proofs,candidate)
    security_mutations(proofs,index,candidate)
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
    pkg=json_file(checkout/"package.json")
    require(pkg["name"]=="hugr-lean" and pkg["license"]=="SEE LICENSE IN NOTICE","Native component license metadata differs")
    delivery=make_plan(pkg["version"],candidate,index)
    verify_plan(delivery,pkg["version"],candidate,index);delivery_mutations(delivery,pkg["version"],candidate,index)
    write_json(licenses/"source-delivery.json",delivery)
    (licenses/"README.md").write_text(
        "# Native static launch objects\n\n"
        "The bridge source is original MIT material. See per-architecture build-provenance.json "
        "and notices for the exact native static link inputs and Ubuntu source identities. "
        "source-index.json binds the corresponding source/relink kit, which includes the actual "
        "generated C, object, linker map, source packages and relink instructions. "
        "The exact version-specific asset and checksum are recorded in source-delivery.json. "
        "The GCC package copyright contains "
        "the GCC Runtime Library Exception 3.1. See the kit's README and relink-helper.py for original or "
        "local ABI-compatible modified-library relink, without requiring a publisher key. "
        "Package-assembly metadata is an immutable snapshot, not a live availability statement; "
        "see the shipped NOTICE for release terms and fulfillment. Public delivery receipts are separate.\n")
    inventory={p:facts(read(f)) for p,f in sorted(regular_inventory(licenses).items())}
    write_json(licenses/"manifest.json",{"schema":1,"candidate":candidate,"architectures":list(ARCHES),
                "files":inventory,"source_kit_sha256":index["kit_sha256"],"durable_delivery_verified":False})
    for arch,proof in zip(ARCHES,proofs):validate_native(lambda p:read(native/p),arch,proof["manifest"],lambda p:(native/p).stat().st_mode)
    print("NATIVE ASSEMBLY "+json.dumps({"candidate":candidate,"architectures":list(ARCHES),"source_kit_sha256":index["kit_sha256"]},separators=(",",":")),flush=True)

def verify_archive(path,candidate):
    native={};licenses={};modes={};pkg=None
    with tarfile.open(path,"r:gz") as tar:
        for member in tar:
            if not member.name.startswith("package/"):continue
            name=member.name[len("package/"):]
            if name=="package.json":
                require(pkg is None and member.isfile() and member.size<=MAX,"Duplicate/invalid package manifest")
                pkg=json.loads(tar.extractfile(member).read(MAX+1))
            if name.startswith(NATIVE+"/") or name.startswith(LICENSE+"/"):
                require(member.isfile() and 0<=member.size<=MAX,"Nonregular/oversized native archive member")
                data=tar.extractfile(member).read(MAX+1)
                require(len(data)==member.size,"Truncated native archive member")
                base=NATIVE if name.startswith(NATIVE+"/") else LICENSE
                table=native if base==NATIVE else licenses
                key=name[len(base)+1:]
                require(key not in table and all(p and p not in (".","..") for p in key.split("/")),"Duplicate/unsafe native archive member")
                table[key]=data;modes[key]=member.mode
    require(pkg is not None and pkg["name"]=="hugr-lean" and pkg["license"]=="SEE LICENSE IN NOTICE","Native archive license manifest differs")
    require(native.keys()==set().union(*(expected_native(a) for a in ARCHES)),"Missing/extra native architecture entries")
    require("manifest.json" in licenses,"Missing native source/notice manifest")
    manifest=json.loads(licenses["manifest.json"])
    require(manifest.get("schema")==1 and manifest.get("candidate")==candidate and manifest.get("architectures")==list(ARCHES) and manifest.get("durable_delivery_verified") is False,"Native archive provenance identity mismatch")
    require(licenses.keys()==set(manifest["files"])|{"manifest.json"},"Missing/extra packaged native notices")
    for key,meta in manifest["files"].items():require(facts(licenses[key])==meta,"Packaged notice/provenance differs")
    index=json.loads(licenses["source-index.json"])
    actual=verify_prior_provenance(index,candidate,{a:licenses[f"{a}/build-provenance.json"] for a in ARCHES})
    proofs=[]
    for arch in ARCHES:
        proof=json.loads(licenses[f"{arch}/build-provenance.json"]);proofs.append(proof)
        require(proof["candidate"]==actual and proof["arch"]==arch and proof["relink"]["exact"] is True,"Packaged builder identity mismatch")
        validate_security(proof,arch)
        validate_native(lambda p:native[p],arch,proof["manifest"],lambda p:modes[p])
        for row in proof["notices"]:
            key=f"{arch}/notices/"+row["file"]
            require(key in licenses and facts(licenses[key])=={"sha256":row["sha256"],"bytes":row["bytes"]},"Packaged linked-component notice missing/different")
    validate_source_index(index,proofs,candidate)
    require(index["kit_sha256"]==manifest["source_kit_sha256"],"Source kit binding differs")
    delivery=json.loads(licenses["source-delivery.json"]);verify_plan(delivery,pkg["version"],candidate,index)
    return {"candidate":candidate,"source_delivery":delivery,"helpers":{a:json.loads(native[f"{a}/manifest.json"]) for a in ARCHES},"source_kit_sha256":index["kit_sha256"],"native_notice_files":len(licenses),"durable_delivery_verified":False}

def mutation_test(archive,candidate):
    # Rebuild private mutated copies only; never modify the real canonical tgz.
    tests=("missing-helper","wrong-libc","wrong-elf","nonexecutable","missing-notice","extra-arch","missing-source-delivery")
    with tempfile.TemporaryDirectory(prefix="native-archive-mutations-") as td:
        for kind in tests:
            out=P(td)/(kind+".tgz");target=f"package/{NATIVE}/x64/bash/bash"
            with tarfile.open(archive,"r:gz") as src,tarfile.open(out,"w:gz") as dst:
                for member in src:
                    data=src.extractfile(member).read() if member.isfile() else None
                    if kind=="missing-helper" and member.name==target:continue
                    if kind=="missing-notice" and member.name==f"package/{LICENSE}/x64/notices/common-LGPL-2.1":continue
                    if kind=="missing-source-delivery" and member.name==f"package/{LICENSE}/source-delivery.json":continue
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
