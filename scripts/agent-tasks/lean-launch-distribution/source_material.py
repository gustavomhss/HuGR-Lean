#!/usr/bin/env python3
"""Retrieve exact public Ubuntu source counterparts and assemble temporary relink kit."""
import argparse, datetime as dt, hashlib, json, os, pathlib, re, shutil, subprocess, tarfile, tempfile, urllib.parse, urllib.request, gzip
from native_archive import ARCHES, require, validate_builder, source_pairs, write_json, SHA, CANDIDATE
P=pathlib.Path
KEY=P("/usr/share/keyrings/ubuntu-archive-keyring.gpg")
ARCHIVE="https://archive.ubuntu.com/ubuntu"
LP="https://api.launchpad.net/1.0/ubuntu/+archive/primary"
SERIES="https://api.launchpad.net/1.0/ubuntu/noble"
SAFE=re.compile(r"[A-Za-z0-9][A-Za-z0-9.+_~-]*\Z")
SOURCE=re.compile(r"[a-z0-9][a-z0-9+.-]*\Z")
VERSION=re.compile(r"[A-Za-z0-9.+:~_-]+\Z")
ENV={"PATH":"/usr/bin:/bin","LC_ALL":"C","LANG":"C"}
MAX_SOURCE=400*1024*1024
MAX_META=4*1024*1024
def file_facts(p):
    require(p.is_file() and not p.is_symlink(),"Missing/unsafe source file")
    h=hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda:f.read(1048576),b""):h.update(b)
    return {"sha256":h.hexdigest(),"bytes":p.stat().st_size}
def run(args,env,cwd=None,timeout=180):
    r=subprocess.run(args,env=env,cwd=cwd,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=timeout)
    if r.returncode:raise RuntimeError(r.stdout.decode("utf-8","replace")[-1200:])
def fields(dsc):
    text=dsc.read_text(encoding="utf-8");lines=text.splitlines()
    if lines and lines[0]=="-----BEGIN PGP SIGNED MESSAGE-----":
        start=lines.index("")+1;end=lines.index("-----BEGIN PGP SIGNATURE-----")
        lines=[x[2:] if x.startswith("- ") else x for x in lines[start:end]]
    data={};key=None
    for line in lines:
        if not line:continue
        if line[0].isspace():
            require(key is not None,"Malformed DSC continuation");data[key]+="\n"+line.strip()
        else:
            key,sep,value=line.partition(":");require(sep and key not in data,"Malformed/duplicate DSC field");data[key]=value.strip()
    return data
def dsc_inventory(dsc,source,version):
    f=fields(dsc)
    require(f.get("Source")==source and f.get("Version")==version,"DSC Source/Version differs")
    rows={};total=0
    for line in f.get("Checksums-Sha256","").splitlines():
        if not line.strip():continue
        digest,length,name=line.split()
        require(SHA.fullmatch(digest) and length.isdigit() and SAFE.fullmatch(name) and name not in rows,"Unsafe/duplicate DSC entry")
        total+=int(length);require(total<=MAX_SOURCE,"Source exceeds bound")
        rows[name]={"sha256":digest,"bytes":int(length)}
    require(rows,"DSC has no SHA256 inventory")
    return rows
def verify_source(directory,source,version):
    dscs=list(directory.glob("*.dsc"));require(len(dscs)==1,"Expected one DSC")
    dsc=dscs[0];require(SAFE.fullmatch(dsc.name),"Unsafe DSC filename")
    rows=dsc_inventory(dsc,source,version)
    require({p.name for p in directory.iterdir()}==set(rows)|{dsc.name},"Unexpected source member")
    for name,meta in rows.items():require(file_facts(directory/name)==meta,"DSC checksum mismatch: "+name)
    return [{"file":dsc.name,**file_facts(dsc)}]+[{"file":name,**meta} for name,meta in sorted(rows.items())]
class AptSource:
    def __init__(self,root,snapshot=None):
        root.mkdir();require(KEY.is_file(),"Missing Ubuntu archive keyring")
        sources=root/"ubuntu.sources"
        sources.write_text("Types: deb-src\n"+f"URIs: {ARCHIVE}\nSuites: noble noble-updates noble-security\nComponents: main\nSigned-By: {KEY}\nSnapshot: yes\n")
        lists=root/"lists";(lists/"partial").mkdir(parents=True)
        cache=root/"cache";(cache/"archives"/"partial").mkdir(parents=True)
        conf=root/"apt.conf"
        conf.write_text('Dir::Etc::Parts "-";\nDir::Etc::Main "-";\n'+f'Dir::Etc::SourceList "{sources}";\nDir::Etc::SourceParts "-";\nDir::State::Lists "{lists}";\nDir::Cache "{cache}";\n'+
            'Acquire::Retries "1";\nAcquire::https::Timeout "45";\nAcquire::AllowInsecureRepositories "false";\nAcquire::AllowDowngradeToInsecureRepositories "false";\nAPT::Get::AllowUnauthenticated "false";\n')
        self.env=dict(ENV,APT_CONFIG=str(conf),HOME=str(root))
        self.args=["apt-get"]+(["-S",snapshot] if snapshot else [])
        self.snapshot=snapshot
        run(self.args+["--error-on=any","update"],self.env,timeout=180)
    def fetch(self,source,version,directory):
        run(self.args+["--only-source","--download-only","source",source+"="+version],self.env,directory,timeout=300)
        return {"method":"authenticated-apt-snapshot" if self.snapshot else "authenticated-apt-current",
                "snapshot":self.snapshot,"archive":ARCHIVE,"keyring":file_facts(KEY),
                "signed_index_verified":True,"file_inventory":verify_source(directory,source,version)}
def safe_url(url,api=False):
    p=urllib.parse.urlsplit(url)
    allowed={"api.launchpad.net"} if api else {"api.launchpad.net","launchpad.net","launchpadlibrarian.net"}
    require(p.scheme=="https" and p.hostname in allowed and not p.username and not p.password and not p.port,"Unexpected official source URL")
    return p
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        safe_url(newurl);return super().redirect_request(req,fp,code,msg,headers,newurl)
def download(url,out=None,max_bytes=MAX_META,api=False):
    safe_url(url,api);opener=urllib.request.build_opener(Redirect())
    with opener.open(url,timeout=45) as response:
        safe_url(response.geturl(),api)
        if out is None:
            data=response.read(max_bytes+1);require(len(data)<=max_bytes,"Metadata too large");return data
        total=0
        with out.open("xb") as f:
            for block in iter(lambda:response.read(1048576),b""):
                total+=len(block);require(total<=max_bytes,"Source response exceeds declared bound");f.write(block)
def lp_json(url):return json.loads(download(url,api=True))
def publications(source,version):
    rows=[]
    for status in ("Published","Superseded","Deleted","Obsolete"):
        q=urllib.parse.urlencode({"ws.op":"getPublishedSources","source_name":source,"version":version,"exact_match":"true","distro_series":SERIES,"status":status,"ws.size":20})
        try:data=lp_json(LP+"?"+q)
        except Exception:
            if status=="Published":raise
            continue
        for row in data.get("entries",[]):
            if row.get("source_package_name")!=source or row.get("source_package_version")!=version or row.get("distro_series_link")!=SERIES:continue
            require(row.get("archive_link")==LP,"Unverified publication archive")
            url=row["self_link"];safe_url(url,True);require(url.startswith(LP+"/+sourcepub/"),"Unexpected publication identity")
            rows.append({"self_link":url,"status":status,"date_published":row.get("date_published"),"date_superseded":row.get("date_superseded")})
    require(rows,"No exact source publication")
    return rows
def dates(rows):
    found=[]
    for row in rows:
        if not row["date_published"]:continue
        start=dt.datetime.fromisoformat(row["date_published"].replace("Z","+00:00"))
        end=dt.datetime.fromisoformat(row["date_superseded"].replace("Z","+00:00")) if row["date_superseded"] else dt.datetime.now(dt.timezone.utc)
        if end<=start:continue
        for delta in (dt.timedelta(hours=12),dt.timedelta(days=1)):
            s=(start+min(delta,(end-start)/2)).strftime("%Y%m%dT%H%M%SZ")
            if s not in found:found.append(s)
    return found[:2]
def lp_source(rows,source,version,directory):
    # Official publication and DSC checksum proof, explicitly not a signed
    # archive-index proof. Preserve provenance and require separate review.
    errors=[]
    for row in rows[:3]:
        try:
            urls=lp_json(row["self_link"]+"?ws.op=sourceFileUrls")
            require(isinstance(urls,list) and urls,"Empty source file URLs")
            table={}
            for url in urls:
                p=safe_url(url);name=urllib.parse.unquote(p.path.rsplit("/",1)[-1])
                require(SAFE.fullmatch(name) and name not in table,"Unsafe source URL filename");table[name]=url
            dscs=[x for x in table if x.endswith(".dsc")];require(len(dscs)==1,"Expected exact DSC URL")
            dsc=directory/dscs[0];download(table[dsc.name],dsc,max_bytes=MAX_META)
            inv=dsc_inventory(dsc,source,version)
            require(set(inv)<=table.keys(),"Official source URLs missing DSC member")
            for name,meta in inv.items():
                download(table[name],directory/name,max_bytes=meta["bytes"])
                require(file_facts(directory/name)==meta,"Source checksum differs")
            return {"method":"official-launchpad-publication-dsc-sha256","signed_index_verified":False,
                    "publication":row,"file_urls":{n:table[n] for n in [dsc.name,*sorted(inv)]},
                    "file_inventory":verify_source(directory,source,version)}
        except Exception as e:
            errors.append(str(e));clear(directory)
    raise RuntimeError("Exact official source unavailable: "+"; ".join(errors))
def clear(directory):
    for p in directory.iterdir():
        require(p.is_file() and not p.is_symlink(),"Unexpected partial source artifact");p.unlink()
def obtain(source,version,directory,temp,current):
    require(SOURCE.fullmatch(source) and VERSION.fullmatch(version),"Invalid source identity")
    directory.mkdir();errors=[]
    if current:
        try:return current.fetch(source,version,directory)
        except Exception as e:errors.append({"current":str(e)});clear(directory)
    rows=publications(source,version)
    for i,snapshot in enumerate(dates(rows)):
        try:
            apt=AptSource(temp/f"snapshot-{i}",snapshot)
            record=apt.fetch(source,version,directory);return dict(record,publication_records=rows,earlier_failures=errors)
        except Exception as e:errors.append({"snapshot":snapshot,"failure":str(e)});clear(directory)
    raise RuntimeError("Exact signed Ubuntu source unavailable: "+json.dumps(errors,sort_keys=True))
def tar_kit(root,destination):
    # Deterministic archive ordering/metadata; source files are already compressed.
    with destination.open("xb") as f:
        with gzip.GzipFile(fileobj=f,mode="wb",mtime=0,compresslevel=1) as gz:
            with tarfile.open(fileobj=gz,mode="w") as t:
                for path in sorted(root.rglob("*")):
                    if path.is_dir():continue
                    require(path.is_file() and not path.is_symlink(),"Unsafe kit file")
                    info=t.gettarinfo(str(path),arcname=path.relative_to(root).as_posix())
                    info.uid=info.gid=0;info.uname=info.gname="";info.mtime=0
                    with path.open("rb") as body:t.addfile(info,body)
def main():
    a=argparse.ArgumentParser()
    for name in ("builders","out","candidate"):a.add_argument("--"+name,required=True)
    a.add_argument("--source-only",action="store_true")
    a.add_argument("--source-only-version",choices=("0.16.3","0.16.4"),default="0.16.3")
    args=a.parse_args();require(CANDIDATE.fullmatch(args.candidate),"Invalid candidate")
    require(args.source_only or args.source_only_version=="0.16.3","Version selection applies only to source-only mode")
    builders=P(args.builders);out=P(args.out);out.mkdir()
    if args.source_only:
        if args.source_only_version=="0.16.4":
            from public_ci_source_first_0164 import source_builder,text_terms,kit_audit
        else:
            from public_ci_source_first import source_builder,text_terms,kit_audit
        proofs=[source_builder(builders/("native-launch-helper-"+arch),arch,args.candidate) for arch in ARCHES]
    else:
        proofs=[validate_builder(builders/("native-launch-helper-"+arch),arch,args.candidate) for arch in ARCHES]
    pairs=sorted(source_pairs(proofs));require(pairs,"No linked source requirements")
    with tempfile.TemporaryDirectory(prefix="native-source-material-") as td:
        temp=P(td);kit=temp/"kit";kit.mkdir();sources=temp/"downloads";sources.mkdir()
        blobs=kit/"sources"/"blobs";blobs.mkdir(parents=True)
        records=[]
        try:current=AptSource(temp/"current")
        except Exception as e:current=None;print("Current signed archive unavailable: "+str(e)[-300:])
        for i,(source,version) in enumerate(pairs):
            sub=temp/f"lookup-{i}";sub.mkdir()
            name=source+"-"+hashlib.sha256(version.encode()).hexdigest()[:12]
            record=obtain(source,version,sources/name,sub,current)
            require(record["signed_index_verified"] is True,"Exact signed Ubuntu source required")
            records.append({"source":source,"version":version,"directory":name,**record})
            # Ubuntu patch revisions often share the same upstream tarball.
            # Store each distinct source file by content hash once; retain
            # every exact DSC filename/size/hash in the source inventory.
            for f in record["file_inventory"]:
                blob=blobs/f["sha256"]
                if not blob.exists():shutil.copyfile(sources/name/f["file"],blob)
                require(file_facts(blob)=={"sha256":f["sha256"],"bytes":f["bytes"]},"Source blob mismatch")
            print("NATIVE SOURCE "+json.dumps({"source":source,"version":version,"method":record["method"],"files":len(record["file_inventory"])},separators=(",",":")),flush=True)
        # Complete exact generated source, actual object, map, notices and linked
        # package provenance for both architectures; not a runtime dependency.
        (kit/"builders").mkdir()
        for arch in ARCHES:
            src=builders/("native-launch-helper-"+arch)
            dst=kit/"builders"/arch;dst.mkdir()
            shutil.copytree(src/"relink",dst/"relink")
            shutil.copytree(src/"notices",dst/"notices")
            shutil.copyfile(src/"build-provenance.json",dst/"build-provenance.json")
        write_json(kit/"sources.json",{"candidate":args.candidate,"sources":records})
        (kit/"materialize_sources.py").write_text("#!/usr/bin/env python3\n\"\"\"Materialize each exact Ubuntu source directory from verified content blobs.\"\"\"\nimport hashlib,json,pathlib,re,shutil,sys\nP=pathlib.Path\nroot=P(__file__).resolve().parent\nout=P(sys.argv[1]).absolute()\nif out.exists():raise ValueError(\"Output must not exist\")\nout.mkdir()\ndata=json.loads((root/\"sources.json\").read_text())\ndef facts(p):\n    h=hashlib.sha256()\n    with p.open(\"rb\") as f:\n        for b in iter(lambda:f.read(1048576),b\"\"):h.update(b)\n    return {\"sha256\":h.hexdigest(),\"bytes\":p.stat().st_size}\nfor row in data[\"sources\"]:\n    name=row[\"directory\"]\n    if not re.fullmatch(r\"[a-z0-9][a-z0-9+.-]*-[0-9a-f]{12}\",name):raise ValueError(\"Unsafe source directory\")\n    dest=out/name;dest.mkdir()\n    for f in row[\"file_inventory\"]:\n        n=f[\"file\"];sha=f[\"sha256\"]\n        if not re.fullmatch(r\"[A-Za-z0-9][A-Za-z0-9.+_~-]*\",n) or not re.fullmatch(r\"[0-9a-f]{64}\",sha):raise ValueError(\"Unsafe source file\")\n        blob=root/\"sources\"/\"blobs\"/sha\n        expected={\"sha256\":sha,\"bytes\":f[\"bytes\"]}\n        if blob.is_symlink() or facts(blob)!=expected:raise ValueError(\"Source blob differs\")\n        shutil.copyfile(blob,dest/n)\n        if facts(dest/n)!=expected:raise ValueError(\"Materialized source differs\")\nprint(\"Exact source directories materialized:\",len(data[\"sources\"]))\n")
        # Exercise the actual consumer reconstruction and independently
        # recheck the DSC inventory for every reconstructed source package.
        run(["python3",str(kit/"materialize_sources.py"),str(temp/"materialized")],ENV,timeout=180)
        for row in records:
            materialized=temp/"materialized"/row["directory"]
            require(verify_source(materialized,row["source"],row["version"])==row["file_inventory"],
                    "Reconstructed source package inventory differs")
            # Exercise actual vendor-source extraction, not only checksum lists.
            # APT already authenticated the DSC bytes and component hashes.
            dscs=list(materialized.glob("*.dsc"));require(len(dscs)==1,"Expected exact DSC")
            extracted=temp/("extracted-"+row["directory"])
            run(["dpkg-source","-x",str(dscs[0]),str(extracted)],ENV,timeout=300)
            require((extracted/"debian").is_dir(),"Vendor Debian source/patch recipe missing")
            print("NATIVE SOURCE EXTRACTED "+row["source"]+" "+row["version"],flush=True)
            shutil.rmtree(extracted)
        # The same standalone relink entrypoint is exercised by each native builder.
        recipe=P(__file__).with_name("user_relink.py")
        shutil.copyfile(recipe,kit/"relink-helper.py");recipe_facts=file_facts(kit/"relink-helper.py")
        (kit/"README.md").write_text(
            "# Native Linux corresponding source and relink materials\n\n"
            "Source package identities and vendor patch archives are in sources.json and content-addressed sources/blobs/. "
            "Run python3 materialize_sources.py /new/source-dir to reconstruct every complete DSC source directory; this reconstruction was exercised and verified. "
            "Run dpkg-source -x /new/source-dir/<directory>/<exact-file>.dsc /new/extracted-source to unpack each vendor package and patches. "
            "The three actual source extractions were exercised. For a modified library, consult the extracted glibc debian/rules and upstream build instructions, "
            "and build an ABI-compatible static libc.a using matching native architecture/toolchain. "
            "Each builders/<arch>/build-provenance.json names the actual linked input packages/toolchain "
            "and hashes. In an isolated matching native Ubuntu 24.04 environment, install those exact "
            "binary package versions from authenticated archive/snapshot. Run python3 relink-helper.py --builder builders/<arch> --output /new/relink-output "
            "to link the retained object and verify the original helper SHA256. To use your own ABI-compatible modified libc.a, "
            "add --modified-library-dir /your/private/modified-lib-dir; the link map must confirm that exact archive is used. "
            "The recipe emits the new helper and a truthful local manifest, never installs anything. In your own disposable installed package copy, "
            "back up dist/cli/launch-shells/native/<arch>, replace only bash/bash, sh/sh and shell/shell with the new helper preserving mode 0755, "
            "and replace that arch's manifest.json with the generated local manifest. Never use sudo or change system libraries, foreign installations or the other architecture. "
            "The manifest is a local byte/architecture consistency check, not a publisher signature; no publisher key needed. "
            "Test ordinary capture/exact recall and native passthrough for unsupported callers before use. Arbitrary modified-library compatibility is not certified. "
            "The original generated C and actual linked object/map accompany these sources. "
            "The exact Ubuntu source archives contain their build/patch instructions. "
            "Notices and applicable package license texts accompany each architecture. "
            "This kit is bound to the version-specific source index. Package-assembly records describe preparation, not later availability. "
            "See the shipped NOTICE for distribution terms and fulfillment. Current or snapshot signed APT index proof is mandatory.\n")
        if args.source_only:
            notice,license=text_terms()
            (kit/"NOTICE").write_bytes(notice);(kit/"LICENSE").write_bytes(license)
        dest=out/"native-source-kit.tar.gz";tar_kit(kit,dest);facts=file_facts(dest)
        require(facts["bytes"]<=200*1024*1024,"Source evidence kit exceeds bounded rehearsal storage budget")
        idx={"schema":2,"candidate":args.candidate,"native_build_candidate":args.candidate,
             "kit_readme_sha256":file_facts(kit/"README.md")["sha256"],"complete":True,"sources":records,
             "kit_sha256":facts["sha256"],"kit_bytes":facts["bytes"],"durable_delivery_verified":False,
             "signed_index_all":all(x["signed_index_verified"] for x in records),
             "materialization_verified":True,"source_extraction_verified":True,"relink_helper_sha256":recipe_facts["sha256"],"unique_source_files":len(list(blobs.iterdir())),
             "source_unique_bytes":sum(p.stat().st_size for p in blobs.iterdir()),
             "source_original_bytes":sum(f["bytes"] for r in records for f in r["file_inventory"])}
        if args.source_only:
            idx.update(kit_format="source-only-v1", notice_sha256=file_facts(kit/"NOTICE")["sha256"],
                       license_sha256=file_facts(kit/"LICENSE")["sha256"], materialize_sha256=file_facts(kit/"materialize_sources.py")["sha256"])
            kit_audit(dest,idx,args.candidate)
        write_json(out/"source-index.json",idx)
        print("NATIVE SOURCE KIT "+json.dumps({"candidate":args.candidate,"kit_sha256":facts["sha256"],"kit_bytes":facts["bytes"],"source_packages":len(records),"signed_index_all":idx["signed_index_all"],"durable_delivery_verified":False},separators=(",",":")),flush=True)
if __name__=="__main__":main()
