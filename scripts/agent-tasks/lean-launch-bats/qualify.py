"""Candidate qualification at the installed CLI entry point, with native fallback controls."""
import argparse,json,os,pathlib,socket,subprocess,tempfile,hashlib
from diagnose import PIN,CMD,FUNC,KEY,run,summarize
P=pathlib.Path
CARGO="   Compiling cli_fixture v0.1.0 (/tmp/fixture)\n    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n"
SUMMARY="    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n"
def sha(b):return hashlib.sha256(b).hexdigest()
def main():
    a=argparse.ArgumentParser();a.add_argument("--cli",required=True);a.add_argument("--source",required=True);a.add_argument("--out",required=True);a.add_argument("--require-multiarch",action="store_true");args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["LEAN_DIAG_PARENT_NS"] and sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    cwd=P(args.source);cli=P(args.cli);installed=cli.resolve().parent/"launch-shells"/"native"
    arch=subprocess.run(["node","-p","process.arch"],capture_output=True,check=True).stdout.decode().strip()
    manifest=installed/arch/"manifest.json";assert manifest.is_file(),"matching native bridge not packaged"
    lock=manifest.read_bytes();meta=json.loads(lock)
    assert meta["arch"]==arch and meta["schema"]==2 and meta["libc"]=={"family":"glibc","version":"2.39"}
    assert subprocess.run(["getconf","GNU_LIBC_VERSION"],capture_output=True,check=True).stdout.strip()==b"glibc 2.39"
    other="arm64" if arch=="x64" else "x64";foreign_root=installed/other
    if args.require_multiarch: assert (foreign_root/"manifest.json").is_file(),"second architecture missing"
    for name in ("bash","sh","shell"):
        binary=installed/arch/name/name;b=binary.read_bytes()
        assert binary.is_file() and os.access(binary,os.X_OK) and b[:4]==b"\x7fELF" and len(b)==meta["bytes"] and sha(b)==meta["sha256"]
    original_helpers={name:(installed/arch/name/name).read_bytes() for name in ("bash","sh","shell")}
    with tempfile.TemporaryDirectory(prefix="lean-bats-candidate-") as td:
        P(td+"/tmp").mkdir();env={"PATH":os.environ["PATH"],"HOME":td,"LANG":"C.UTF-8","LC_ALL":"C.UTF-8","NO_COLOR":"1","TERM":"dumb","CI":"1","TMPDIR":td+"/tmp","XDG_CACHE_HOME":td+"/cache","XDG_CONFIG_HOME":td+"/config","XDG_DATA_HOME":td+"/data","XDG_STATE_HOME":td+"/state","DO_NOT_TRACK":"1"}
        git=lambda *x:run(["git",*x],cwd,env)
        assert git("rev-parse","HEAD").stdout.decode().strip()==PIN and not git("status","--porcelain").stdout
        raw=run(CMD,cwd,env);lean=run([str(cli),"launch","--",*CMD],cwd,env)
        obj={"source":PIN,"raw":summarize(raw,cwd),"launch":summarize(lean,cwd),"exact_streams_exit":(raw.returncode,raw.stdout,raw.stderr)==(lean.returncode,lean.stdout,lean.stderr),"native_helper":meta}
        # Prove this is an activated package, not simply a globally disabled wrapper.
        p=run([str(cli),"launch","--","node","-e","process.stdout.write(JSON.stringify({shell:process.env.SHELL,path:process.env.PATH}))"],cwd,env)
        obs=json.loads(p.stdout);actual_shell=str(installed/arch/"shell/shell")
        obj["activation_verified"]=p.returncode==0 and P(obs["shell"]).resolve()==P(actual_shell).resolve() and str(installed/arch/"bash") in obs["path"].split(os.pathsep)
        fn=FUNC+"exec /usr/bin/env bash -c 'lean_boundary_probe'"
        fr=run(["/bin/bash","-c",fn],cwd,env);fl=run([str(cli),"launch","--","/bin/bash","-c",fn],cwd,env)
        obj["function_contract"]={"raw":summarize(fr,cwd),"launch":summarize(fl,cwd),"exact":(fr.returncode,fr.stdout,fr.stderr)==(fl.returncode,fl.stdout,fl.stderr)}
        before=run([str(cli),"raw","list"],cwd,env);obj["no_receipt_for_native_passthrough"]=before.returncode==0 and json.loads(before.stdout)==[]
        # Qualified ordinary capture and exact readback through the installed package.
        pdir=P(td)/"fixture-bin";pdir.mkdir();cargo=pdir/"cargo"
        cargo.write_text("#!/bin/sh\nprintf '%s' '"+CARGO+"'\n");cargo.chmod(0o700)
        capenv={**env,"PATH":str(pdir)+os.pathsep+env["PATH"],"SHELL":"/bin/bash"}
        driver="const p=require('node:child_process').spawnSync('bash',['-c','cargo build']);process.stdout.write(p.stdout);process.stderr.write(p.stderr);process.exitCode=p.status"
        reduced=run([str(cli),"launch","--","node","-e",driver],cwd,capenv)
        listed=run([str(cli),"raw","list"],cwd,capenv)
        try:records=json.loads(listed.stdout)
        except ValueError:records=[]
        rec=run([str(cli),"raw","get",records[0]["id"]],cwd,capenv) if len(records)==1 else None
        obj["positive_capture"]={"view":summarize(reduced,cwd),"reduced":reduced.returncode==0 and reduced.stdout==SUMMARY.encode() and not reduced.stderr,"receipt_count":len(records),"exact_recall":bool(rec and rec.returncode==0 and rec.stdout==CARGO.encode())}
        foreign_env=None
        if args.require_multiarch:
            foreign_meta=json.loads((foreign_root/"manifest.json").read_bytes())
            assert foreign_meta["arch"]==other and foreign_meta["schema"]==2 and foreign_meta["libc"]==meta["libc"]
            for name in ("bash","sh","shell"):
                f=foreign_root/name/name
                assert sha(f.read_bytes())==foreign_meta["sha256"] and os.access(f,os.X_OK)
            distinct=P(td)/"distinct-file-alias";distinct.mkdir()
            (distinct/"bash").symlink_to(foreign_root/"bash/bash")
            foreign_env={**env,"PATH":os.pathsep.join([str(foreign_root/"bash"),str(foreign_root/"sh"),str(distinct),env["PATH"]]),
                         "SHELL":str(foreign_root/"shell/shell"),"HUGR_LEAN_LAUNCH_SHELL":"/bin/bash"}
            p=run([str(cli),"launch","--","node","-e","process.stdout.write(JSON.stringify({shell:process.env.SHELL,path:process.env.PATH}))"],cwd,foreign_env)
            got=json.loads(p.stdout)
            expected=os.pathsep.join([str(installed/arch/"bash"),str(installed/arch/"sh"),str(distinct),env["PATH"]])
            q=run([str(cli),"launch","--","bash","-c","printf native-selection"],cwd,foreign_env)
            # From an active alias, remove metadata and keep both architecture
            # dirs + the distinct file link; native C lookup strips only owned dirs.
            body='first=${PATH%%:*}; rest=${PATH#*:}; exec env -i PATH="$first:$1:$2:$rest" bash -c \'printf "%s" "$PATH"\''
            r=run([str(cli),"launch","--","/bin/sh","-c",body,"-",str(foreign_root/"bash"),str(distinct)],cwd,env)
            obj["cross_arch"]={"active_route":p.returncode==0 and got=={"shell":actual_shell,"path":expected},
                               "genuine_entry":q.returncode==0 and q.stdout==b"native-selection" and not q.stderr,
                               "metadata_free_exact":r.returncode==0 and r.stdout==os.fsencode(str(distinct)+os.pathsep+env["PATH"]) and not r.stderr}
            assert all(obj["cross_arch"].values()),obj["cross_arch"]
        # No package edits survive: prove metadata unavailable or incompatible
        # fails open to the original selection; do not replace the helper with unsafe script.
        fallback=[]
        def restore():
            manifest.write_bytes(lock)
            for name,data in original_helpers.items():
                f=installed/arch/name/name
                if f.read_bytes()!=data:f.write_bytes(data)
        try:
            modes=["missing","wrong_arch","bad_digest","wrong_libc","wrong_libc_version","wrong_schema"]
            if args.require_multiarch:modes.append("foreign_elf_same_digest")
            for mode in modes:
                restore()
                if mode=="missing":manifest.unlink()
                else:
                    m=dict(meta)
                    if mode=="wrong_arch":m["arch"]="invalid"
                    if mode=="bad_digest":m["sha256"]="0"*64
                    if mode=="wrong_libc":m["libc"]={"family":"musl","version":"2.39"}
                    if mode=="wrong_libc_version":m["libc"]={"family":"glibc","version":"0.0"}
                    if mode=="wrong_schema":m["schema"]=1
                    if mode=="foreign_elf_same_digest":
                        data=(foreign_root/"bash/bash").read_bytes()
                        for name in original_helpers:(installed/arch/name/name).write_bytes(data)
                        m["sha256"]=sha(data);m["bytes"]=len(data)
                    manifest.write_text(json.dumps(m))
                native=run([str(cli),"launch","--",*CMD],cwd,env)
                p=run([str(cli),"launch","--","node","-e","process.stdout.write(JSON.stringify({shell:process.env.SHELL||null,path:process.env.PATH}))"],cwd,env)
                got=json.loads(p.stdout)
                after_list=run([str(cli),"raw","list"],cwd,env)
                row={"mode":mode,"same_native":(native.returncode,native.stdout,native.stderr)==(raw.returncode,raw.stdout,raw.stderr),"no_new_activation":got=={"shell":None,"path":env["PATH"]},"receipt_count_unchanged":after_list.returncode==0 and len(json.loads(after_list.stdout))==1}
                if foreign_env:
                    v=run([str(cli),"launch","--","node","-e","process.stdout.write(JSON.stringify({shell:process.env.SHELL,path:process.env.PATH}))"],cwd,foreign_env)
                    facts=json.loads(v.stdout)
                    row["foreign_owned_dirs_restored"]=facts=={"shell":"/bin/bash","path":str(distinct)+os.pathsep+env["PATH"]}
                fallback.append(row)
        finally:restore()
        obj["fallback_controls"]=fallback;obj["manifest_restored"]=manifest.read_bytes()==lock and all((installed/arch/name/name).read_bytes()==data for name,data in original_helpers.items());obj["source_unchanged"]=not git("status","--porcelain").stdout
        obj["new_model_calls"]=0
    P(args.out).write_text(json.dumps(obj,sort_keys=True,indent=2)+"\n")
    print("BATS CANDIDATE "+json.dumps(obj,sort_keys=True,separators=(",",":")),flush=True)
    assert raw.returncode==0 and obj["exact_streams_exit"] and obj["activation_verified"] and obj["function_contract"]["exact"] and obj["no_receipt_for_native_passthrough"]
    assert obj["positive_capture"]["reduced"] and obj["positive_capture"]["exact_recall"] and obj["positive_capture"]["receipt_count"]==1
    assert all(x["same_native"] and x["no_new_activation"] and x["receipt_count_unchanged"] and x.get("foreign_owned_dirs_restored",True) for x in fallback) and obj["manifest_restored"] and obj["source_unchanged"]
    print("BATS CANDIDATE qualified: same raw bytes/exit, active helper, native unsafe fallback, positive capture + exact recall, missing/incompatible controls",flush=True)
if __name__=="__main__":main()
