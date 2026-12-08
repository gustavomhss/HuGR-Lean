#!/usr/bin/env python3
"""Showcase replay only: exact installed archive and already-public source fixtures."""
import argparse
import hashlib
import json
import pathlib
import subprocess
import zipfile

SOURCE="54681f88d23f7b9041d68251c3075917d15bb2ce"
ARCHIVE_SHA="5f39ac38ca2a93dade86ac327ae0b540c038b9c27ee7aca18808f7dbb0e3a919"
ARTIFACT_SHA="d00d32e1a51d6c6c85a78751ba7b1cc12853d692faf72a76ad0241fc2bf08313"

def sha(data): return hashlib.sha256(data).hexdigest()

def git(root,*args):
    return subprocess.check_output(["git","-C",str(root),*args])

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=pathlib.Path,required=True)
    p.add_argument("--artifact",type=pathlib.Path,required=True)
    p.add_argument("--consumer",type=pathlib.Path,required=True)
    p.add_argument("--output",type=pathlib.Path,required=True)
    a=p.parse_args()
    root=a.source.resolve()
    out=a.output.resolve()
    consumer=a.consumer.resolve()
    assert git(root,"rev-parse","HEAD").decode().strip()==SOURCE
    assert not git(root,"status","--porcelain")
    raw=a.artifact.read_bytes()
    assert len(raw)==383173 and sha(raw)==ARTIFACT_SHA
    consumer.mkdir(parents=True,exist_ok=False)
    out.mkdir(parents=True,exist_ok=False)
    stage=consumer/"archive"
    stage.mkdir()
    names={"hugr-lean-0.7.0.tgz","hugr-lean-0.7.0.tgz.sha256","source-commit.txt","pack.json"}
    with zipfile.ZipFile(a.artifact) as z:
        assert len(z.namelist())==len(names) and set(z.namelist())==names
        for name in sorted(names):
            info=z.getinfo(name)
            assert not info.is_dir() and info.file_size<64*1024*1024
            assert (info.external_attr>>16)&0o170000!=0o120000
            (stage/name).write_bytes(z.read(info))
    archive=stage/"hugr-lean-0.7.0.tgz"
    assert sha(archive.read_bytes())==ARCHIVE_SHA
    subprocess.run(["python3",str(root/"scripts/verify-release-archive.py"),str(stage),SOURCE,"0.7.0",ARCHIVE_SHA],check=True)
    (consumer/"package.json").write_text('{"name":"lean-showcase-replay","private":true,"version":"1.0.0"}\n')
    subprocess.run(["npm","install","--ignore-scripts","--no-audit","--no-fund","--package-lock=false",str(archive)],cwd=consumer,check=True)
    lean=consumer/"node_modules/.bin/hugr-lean"
    assert subprocess.check_output([str(lean),"--version"]).strip()==b"0.7.0"
    assert sha(archive.read_bytes())==ARCHIVE_SHA
    cases=[]
    def run(command,data,exit_code=None,complete=False):
        args=[str(lean),"filter","--command",command]
        if exit_code is not None: args+=["--exit-code",str(exit_code)]
        if complete: args+=["--complete"]
        result=subprocess.run(args,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=30,check=True,cwd=consumer)
        assert not result.stderr
        return result.stdout
    def record(name,command,native,expected,source,qualification):
        visible=run(command,native,0,True)
        assert visible==expected, name+" exact expected view mismatch"
        assert len(visible)<len(native), name+" not smaller"
        assert run(command,native,1,True)==native
        assert run(command,native)==native
        for label,data in (("native",native),("lean",visible)):
            (out/(name+"."+label+".txt")).write_bytes(data)
        cases.append({"name":name,"command":command,"source":source,
                      "qualification":qualification,"nativeBytes":len(native),"leanBytes":len(visible),
                      "reductionPct":round(100*(1-len(visible)/len(native)),2),
                      "nativeSha256":sha(native),"leanSha256":sha(visible),
                      "exactExpected":True,"nonzeroPreservesOriginal":True,"unknownPreservesOriginal":True})
    d=root/"fixtures/profiles/docker-ps"
    receipt=json.loads((d/"receipt.json").read_bytes())
    for name in ("ps","ps-a","ps-all"):
        item=next(x for x in receipt["cases"] if x["name"]==name)
        assert item["termination"]=={"kind":"exited","code":0}
        assert item["completeness"]=="complete" and item["presentation"]=="unknown"
        native=(d/item["stdout"]).read_bytes()
        stderr=(d/item["stderr"]).read_bytes()
        assert len(native)==item["boundary"]["bytes"] and sha(native)==item["boundary"]["sha256"]
        assert len(stderr)==item["stderrBoundary"]["bytes"] and sha(stderr)==item["stderrBoundary"]["sha256"]
        expected=(d/(name+".expected.txt")).read_bytes()
        assert all(len(row.split(b"\t"))==7 for row in expected.splitlines())
        assert any(row.split(b"\t")[5]==b"" for row in expected.splitlines()[1:])
        record("docker-"+name," ".join(item["command"]),native,expected,
               "fixtures/profiles/docker-ps/receipt.json","frozen native capture replay; field-exact, not original padding")
    t=root/"fixtures/profiles/turbo/cases.json"
    for item in json.loads(t.read_bytes())["cases"]:
        assert item["name"] in {"turbo-stream","turbo-grouped"}
        assert item["termination"]=={"kind":"exited","code":0}
        assert item["completeness"]=="complete" and item["presentation"]=="unknown" and item["status"]=="reduced"
        native=item["output"].encode()
        expected=item["expected"].encode()
        assert b"Warnings by package (examples)" in expected
        assert b"Task output" in expected
        for warning in (b"unused_api",b"unused_web"):
            assert warning in native and expected.count(warning)>=native.count(warning)
        record(item["name"]," ".join(item["command"]),native,expected,
               "fixtures/profiles/turbo/cases.json","frozen three-package capture replay; not the large historical benchmark")
    assert len(cases)==5
    assert sha(archive.read_bytes())==ARCHIVE_SHA
    assert not git(root,"status","--porcelain")
    result={"schema":"hugr-lean/showcase-replay/1","candidate":SOURCE,
            "archiveSha256":ARCHIVE_SHA,"artifactZipSha256":ARTIFACT_SHA,
            "version":"0.7.0","published":False,"modelRequests":0,
            "unit":"UTF-8 bytes, not tokens","scope":"captured-output CLI replay; not live interception",
            "cases":cases}
    (out/"receipt.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,sort_keys=True))
if __name__=="__main__": main()
