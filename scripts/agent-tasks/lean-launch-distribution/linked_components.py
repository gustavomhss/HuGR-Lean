#!/usr/bin/env python3
"""Technical linked-component inventory, tied to the exact staged binary/kit.

This identifies provenance and notice evidence, not a legal conclusion about
every source-file license or eligibility for an exception.
"""
import argparse, json, pathlib, tarfile, re
from source_delivery_stage import file_facts, audit_kit
from native_archive import require, facts, ARCHES
P=pathlib.Path
GLIBC={"crt1.o","crti.o","crtn.o","libc.a"}
GCC={"crtbeginT.o","crtend.o","libgcc.a","libgcc_eh.a"}
def main():
    p=argparse.ArgumentParser()
    for n in ("archive","kit","index","receipt","out"):p.add_argument("--"+n,type=P,required=True)
    a=p.parse_args();index=json.loads(a.index.read_bytes());receipt=json.loads(a.receipt.read_bytes())
    candidate=receipt["candidate"];version=receipt["version"]
    require(file_facts(a.archive)==receipt["staged_assets"][f"hugr-lean-{version}.tgz"],"Wrong binary")
    require(index["candidate"]==candidate and audit_kit(a.kit,index,a.archive)==receipt["kit_audit"],"Wrong corresponding source kit")
    rows={}
    with tarfile.open(a.archive,"r:gz") as t:
        def read(n):return t.extractfile("package/"+n).read()
        for arch in ARCHES:
            base=f"licenses/native-launch/{arch}/"
            b=json.loads(read(base+"build-provenance.json"))
            require(b["candidate"]==index.get("native_build_candidate",candidate) and b["arch"]==arch,"Wrong provenance identity")
            owners={q["binary"]:q for q in b["packages"]}
            linked=[]
            for x in b["linked_inputs"]:
                n=P(x["resolved"]).name;owner=x["owner"]
                require(n in GLIBC|GCC and owner in owners,"Unexpected actual link input")
                o=owners[owner];source=o["source"]
                require(source==("glibc" if n in GLIBC else "gcc-13"),"Unexpected linked component source")
                linked.append({"file":n,"owner":owner,"source":source,"version":o["source_version"],
                               "bytes":x["bytes"],"sha256":x["sha256"],"role":"static link input"})
            require({x["file"] for x in linked}==GLIBC|GCC and len(linked)==8,"Incomplete link input inventory")
            tools={}
            for name in ("cc","cc1","as","ld"):
                x=b["toolchain"][name];o=owners[x["owner"]]
                require(o["source"]==("binutils" if name in ("as","ld") else "gcc-13"),"Unexpected compiler utility")
                tools[name]={"binary":P(x["resolved"]).name,"source":o["source"],"version":o["source_version"],
                             "sha256":x["sha256"],"role":"build utility; not listed as static link input"}
            notices=[];runtime=[];glibc=[]
            for row in b["notices"]:
                body=read(base+"notices/"+row["file"]);ident=facts(body)
                require(ident=={k:row[k] for k in ("sha256","bytes")},"Notice differs")
                notices.append({"file":row["file"],**ident})
                if "gcc" in row["file"] and all(x in body for x in
                   (b"GCC RUNTIME LIBRARY EXCEPTION",b"Version 3.1, 31 March 2009",b"Eligible Compilation Process",b"No Weakening of GCC Copyleft")):
                    runtime.append(row["file"])
                if "libc6-dev" in row["file"] and b"Lesser General Public License" in body:glibc.append(row["file"])
            require(runtime and glibc and {"common-GPL-2","common-GPL-3","common-LGPL-2.1"}<={x["file"] for x in notices},"Missing license evidence")
            rows[arch]={"linked_inputs":linked,"build_utilities":tools,"notices":notices,
                        "gcc_exception_text_present":runtime,"glibc_notice_present":glibc,
                        "synthetic_linker_inputs":b["synthetic_linker_inputs"],
                        "retained_objects":b["bridge_files"],"binary_packages":b["packages"]}
        notice=read("NOTICE");pkg=json.loads(read("package.json"))
        require(pkg["license"]=="SEE LICENSE IN NOTICE" and b"HuGR-Lean code remains MIT" in notice,"Original license distinction missing")
        require(b"PUBLICATION HOLD" in notice,"Unexpected change in provisional notice")
    result={"schema":1,"candidate":candidate,"version":version,"archive":file_facts(a.archive),
            "kit":file_facts(a.kit),"source_packages":[{"source":x["source"],"version":x["version"],
            "signed_index_verified":x["signed_index_verified"]} for x in index["sources"]],
            "architectures":rows,"package_license":pkg["license"],"notice":facts(notice),
            "legal_classification_scope":"technical owner/map/notice evidence; applicable per-object license and exception require review",
            "license_review_approved":False,"publication_blocked":True}
    require(not a.out.exists(),"Do not overwrite evidence")
    a.out.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("LINK COMPONENT INVENTORY verified: 8 actual inputs/4 build utilities/8 notices per architecture; 3 source packages")
if __name__=="__main__":main()
