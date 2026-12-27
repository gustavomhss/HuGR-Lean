#!/usr/bin/env python3
"""Private, benign ABI-compatible relink feasibility; never edit canonical archive."""
import argparse, hashlib, json, os, pathlib, re, shutil, struct, subprocess
from native_archive import ARCHES, require, validate_builder, static_elf
P=pathlib.Path
ENV={"PATH":"/usr/bin:/bin","LC_ALL":"C","LANG":"C"}
def facts(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda:f.read(1048576),b""):h.update(block)
    return {"bytes":path.stat().st_size,"sha256":h.hexdigest()}
def run(argv,cwd=None,timeout=120):
    return subprocess.run([str(x) for x in argv],env=ENV,cwd=cwd,timeout=timeout,
                          stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
def main():
    p=argparse.ArgumentParser()
    for key in ("builder","work","arch","candidate","out"):p.add_argument("--"+key,required=True)
    p.add_argument("--installed",help="Optional explicitly disposable installed consumer")
    p.add_argument("--recipe",type=P,help="Exercise the actual standalone user relink recipe")
    a=p.parse_args();arch=a.arch;builder=P(a.builder).resolve(strict=True);work=P(a.work).absolute()
    require(arch in ARCHES,"Unqualified architecture")
    proof=validate_builder(builder,arch,a.candidate);work.mkdir()
    # Explicitly disposable work, and optional private consumer. Never
    # modify checkout/system package or canonical tar.
    temp=P(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    require(work.is_relative_to(temp) and work!=temp,"Private work only")
    originals=[];manifest=None
    if a.installed:
        installed=P(a.installed).resolve(strict=True)
        require(installed.is_relative_to(temp) and installed!=temp,"Private consumer only")
        native=installed/"dist/cli/launch-shells/native"/arch
        manifest=native/"manifest.json"
        require(json.loads(manifest.read_bytes())==proof["manifest"],"Original installed helper manifest mismatch")
        originals=[native/name/name for name in ("bash","sh","shell")]
        require(all(facts(x)==proof["bridge_files"]["bridge"] for x in originals),"Original installed helper bytes mismatch")
    libc_rows=[x for x in proof["linked_inputs"] if P(x["resolved"]).name=="libc.a"]
    require(len(libc_rows)==1,"Actual linked libc.a identity missing")
    row=libc_rows[0];libc=P(row["resolved"]).resolve(strict=True)
    expected={"bytes":row["bytes"],"sha256":row["sha256"]}
    require(facts(libc)==expected,"Installed authenticated static libc differs from exact Q4 link input")
    obj=builder/"relink/bridge.o";require(facts(obj)==proof["bridge_files"]["bridge.o"],"Retained object differs")
    if a.recipe:
        baseout=work/"original-recipe"
        run(["/usr/bin/python3",a.recipe,"--builder",builder,"--output",baseout])
        baseline=baseout/"bridge"
    else:
        baseline=work/"baseline";run(["/usr/bin/cc","-static",obj,"-o",baseline])
    require(facts(baseline)==proof["bridge_files"]["bridge"],"Exact original relink differs")
    # Modify metadata in a real, actually linked libc member only. This does
    # not change library code/ABI or imply arbitrary modified libraries work.
    actual_map=(builder/"relink/bridge.map").read_text()
    member="libc-start.o"
    require(re.search(r"/libc\.a\("+re.escape(member)+r"\)",actual_map),"Chosen member was not linked")
    require(run(["/usr/bin/ar","t",libc]).decode().splitlines().count(member)==1,"Missing/ambiguous actual libc archive member")
    libdir=work/"modified-library";libdir.mkdir();modlib=libdir/"libc.a";shutil.copyfile(libc,modlib)
    original_obj=work/"original-member.o";original_obj.write_bytes(run(["/usr/bin/ar","p",libc,member]))
    marker=work/"metadata-note"
    owner=b"HuGR\0";desc=b"local modified-library relink qualification\0"
    aligned=lambda b:b+b"\0"*((-len(b))%4)
    marker.write_bytes(struct.pack("<III",len(owner),len(desc),1)+aligned(owner)+aligned(desc))
    changed_obj=work/member
    run(["/usr/bin/objcopy","--add-section",".note.hugr_relink="+str(marker),
         "--set-section-flags",".note.hugr_relink=readonly,contents",original_obj,changed_obj])
    require(facts(original_obj)!=facts(changed_obj),"Libc member did not change")
    run(["/usr/bin/ar","rcs",modlib,changed_obj])
    require(facts(modlib)!=expected and facts(libc)==expected,"Modified/original library identity mismatch")
    require(run(["/usr/bin/ar","p",modlib,member])==changed_obj.read_bytes(),"Modified member not in local library")
    if a.recipe:
        modout=work/"modified-recipe"
        run(["/usr/bin/python3",a.recipe,"--builder",builder,"--output",modout,"--modified-library-dir",libdir])
        linked=modout/"bridge";mapfile=modout/"bridge.map"
    else:
        linked=work/"bridge.modified";mapfile=work/"bridge.modified.map"
        run(["/usr/bin/cc","-static","-L"+str(libdir),obj,"-Wl,-Map,"+str(mapfile),"-o",linked])
    map_body=mapfile.read_text()
    require(re.search(re.escape(str(modlib))+r"\("+re.escape(member)+r"\)",map_body),"Modified libc member not actually linked")
    require(not re.search(re.escape(str(libc))+r"\(",map_body),"Original libc still selected")
    # objcopy with no output operand rewrites its input (even when only
    # dumping a section). Inspect into a distinct disposable output and
    # prove that the delivered recipe executable remains byte-identical.
    new=facts(linked)
    note=work/"recovered-note";inspection=work/"section-inspection-output"
    run(["/usr/bin/objcopy","--dump-section",".note.hugr_relink="+str(note),linked,inspection])
    require(facts(linked)==new,"Section inspection altered recipe executable")
    require(note.read_bytes()==marker.read_bytes(),"Modified library's note not linked into executable")
    require(new!=proof["bridge_files"]["bridge"],"Modified link did not change executable")
    static_elf(linked.read_bytes(),arch)
    # Local owner may install their own ABI-compatible helper in their own
    # separate npm consumer, without publisher signature/private key. Keep the
    # runtime's exact architecture/digest/permission guard unchanged.
    local={"schema":2,"arch":arch,"libc":{"family":"glibc","version":"2.39"},**new}
    if a.recipe:
        require(json.loads((baseout/"manifest.json").read_bytes())==proof["manifest"],"Standalone original recipe manifest differs")
        require(json.loads((modout/"manifest.json").read_bytes())==local,"Standalone recipe local manifest differs")
    if manifest:
        for target in originals:shutil.copyfile(linked,target);target.chmod(0o755)
        manifest.write_text(json.dumps(local)+"\n")
        require(all(facts(x)==new for x in originals) and json.loads(manifest.read_bytes())==local,"Local owner relink installation differs")
    result={"candidate":a.candidate,"arch":arch,"original_relink_exact":True,"original_libc":expected,
            "modified_libc":facts(modlib),"member":member,"original_member":facts(original_obj),
            "modified_member":facts(changed_obj),"note":facts(marker),"modified_member_linked":True,"section_inspection_non_mutating":True,
            "original_helper":proof["bridge_files"]["bridge"],"modified_helper":new,"local_manifest":local,
            "original_system_libc_unchanged":True,"publisher_key_required":False,
            "standalone_recipe_exercised":bool(a.recipe),"private_install_modified":bool(a.installed),
            "scope":"metadata-only change to actually linked libc object; private relink proof, not canonical archive or arbitrary library compatibility"}
    P(a.out).write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
    print("MODIFIED RELINK "+json.dumps(result,separators=(",",":")),flush=True)
if __name__=="__main__":main()
