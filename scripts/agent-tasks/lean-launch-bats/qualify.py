"""Candidate qualification at the installed CLI entry point, with native fallback controls."""
import argparse,json,os,pathlib,socket,subprocess,tempfile,hashlib
from diagnose import PIN,CMD,FUNC,KEY,run,summarize
P=pathlib.Path
CARGO="   Compiling cli_fixture v0.1.0 (/tmp/fixture)\n    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n"
SUMMARY="    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.46s\n"
def sha(b):return hashlib.sha256(b).hexdigest()
def main():
    a=argparse.ArgumentParser();a.add_argument("--cli",required=True);a.add_argument("--source",required=True);a.add_argument("--out",required=True);args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["LEAN_DIAG_PARENT_NS"] and sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    cwd=P(args.source);cli=P(args.cli);installed=cli.resolve().parent/"launch-shells"/"native"
    arch=subprocess.run(["node","-p","process.arch"],capture_output=True,check=True).stdout.decode().strip()
    manifest=installed/arch/"manifest.json";assert manifest.is_file(),"matching native bridge not packaged"
    lock=manifest.read_bytes();meta=json.loads(lock)
    assert meta["arch"]==arch and meta["schema"]==1
    for name in ("bash","sh","shell"):
        binary=installed/arch/name/name;b=binary.read_bytes()
        assert binary.is_file() and os.access(binary,os.X_OK) and b[:4]==b"\x7fELF" and len(b)==meta["bytes"] and sha(b)==meta["sha256"]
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
        # No package edits survive: prove metadata unavailable or incompatible
        # fails open to the original selection; do not replace the helper with unsafe script.
        fallback=[]
        try:
            for mode in ("missing","wrong_arch","bad_digest"):
                if mode=="missing":manifest.unlink()
                else:
                    m=dict(meta);m["arch"]="invalid" if mode=="wrong_arch" else arch
                    if mode=="bad_digest":m["sha256"]="0"*64
                    manifest.write_text(json.dumps(m))
                native=run([str(cli),"launch","--",*CMD],cwd,env)
                p=run([str(cli),"launch","--","node","-e","process.stdout.write(JSON.stringify({shell:process.env.SHELL||null,path:process.env.PATH}))"],cwd,env)
                got=json.loads(p.stdout)
                after_list=run([str(cli),"raw","list"],cwd,env)
                fallback.append({"mode":mode,"same_native":(native.returncode,native.stdout,native.stderr)==(raw.returncode,raw.stdout,raw.stderr),"no_new_activation":got=={"shell":None,"path":env["PATH"]},"receipt_count_unchanged":after_list.returncode==0 and len(json.loads(after_list.stdout))==1})
        finally:manifest.write_bytes(lock)
        obj["fallback_controls"]=fallback;obj["manifest_restored"]=manifest.read_bytes()==lock;obj["source_unchanged"]=not git("status","--porcelain").stdout
        obj["new_model_calls"]=0
    P(args.out).write_text(json.dumps(obj,sort_keys=True,indent=2)+"\n")
    print("BATS CANDIDATE "+json.dumps(obj,sort_keys=True,separators=(",",":")),flush=True)
    assert raw.returncode==0 and obj["exact_streams_exit"] and obj["activation_verified"] and obj["function_contract"]["exact"] and obj["no_receipt_for_native_passthrough"]
    assert obj["positive_capture"]["reduced"] and obj["positive_capture"]["exact_recall"] and obj["positive_capture"]["receipt_count"]==1
    assert all(x["same_native"] and x["no_new_activation"] and x["receipt_count_unchanged"] for x in fallback) and obj["manifest_restored"] and obj["source_unchanged"]
    print("BATS CANDIDATE qualified: same raw bytes/exit, active helper, native unsafe fallback, positive capture + exact recall, missing/incompatible controls",flush=True)
if __name__=="__main__":main()
