"""Resolve long-PATH oracle symmetry without changing product code."""
import argparse, hashlib, json, os, pathlib, shutil, socket, subprocess, sys, tempfile
P=pathlib.Path
def sha(b):return hashlib.sha256(b).hexdigest()
def run(args,cwd,env,executable=None):
    try:
        r=subprocess.run(args,cwd=cwd,env=env,capture_output=True,timeout=5,executable=executable)
        return (r.returncode,r.stdout,r.stderr)
    except subprocess.TimeoutExpired as e:return ("timeout",e.stdout or b"",e.stderr or b"")
def prefix(result):return result[1].split(b":",1)[0].decode("ascii",errors="replace")
def info(r):return {"exit":r[0],"stdout_bytes":len(r[1]),"stdout_sha256":sha(r[1]),"stderr_bytes":len(r[2]),"prefix":prefix(r)}
def clean(path):return {b"PATH":os.fsencode(path),b"LC_ALL":b"C.UTF-8"}
def setup(root,case,arm,target=None):
    d=root/case
    d.mkdir(exist_ok=True)
    a=d/"alias-file-dir";a.mkdir(exist_ok=True)
    f=a/"bash"
    if f.exists() or f.is_symlink():f.unlink()
    sentinel=case.endswith("-sentinel") and not case.endswith("-no-sentinel")
    g=d/"bash"
    if sentinel:
        g.write_text("#!/bin/sh\nprintf '%s:%s' cwd-sentinel \"$PATH\"\n")
        g.chmod(0o700)
    else:assert not g.exists()
    has_alias="alias" in case
    if has_alias and arm in ("launch","asymmetric"):
        f.symlink_to(os.fsdecode(target) if arm=="launch" else "/bin/bash")
    tail=(":" if case=="explicit-empty-sentinel" else "x"*5000+":")+"/usr/bin:/bin"
    retained=(str(a)+":" if has_alias else "")+tail
    return d,retained,tail
def inner():
    root=P(sys.argv[2]);case=sys.argv[3]
    target=os.fsencode(shutil.which("bash"))
    d,retained,_=setup(root,case,"launch",target)
    lookup=str(P(os.fsdecode(target)).parent)+":"+retained
    r=run([b"bash",b"-c",b"printf '%s:%s' libc-native \"$PATH\""],d,clean(lookup),target)
    print(json.dumps({"status":r[0],"stdout":r[1].hex(),"stderr":r[2].hex()}))
def main():
    a=argparse.ArgumentParser()
    for name in ("cli","static","dynamic","out"):a.add_argument("--"+name,required=True)
    args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["LEAN_DIAG_PARENT_NS"]
    assert sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    cli=str(P(args.cli).absolute())
    probes={"dynamic":str(P(args.dynamic).absolute()),"static":str(P(args.static).absolute())}
    command=[b"/usr/bin/env",b"bash",b"-c",b"printf '%s:%s' libc-native \"$PATH\""]
    cases=["long-only-sentinel","long-only-no-sentinel","long-alias-sentinel","long-alias-no-sentinel","explicit-empty-sentinel"]
    rows=[]
    with tempfile.TemporaryDirectory(prefix="lean-path-oracle-") as td:
        root=P(td)
        env={"HOME":td,"PATH":os.environ["PATH"],"SHELL":"/bin/bash","LANG":"C.UTF-8","LC_ALL":"C.UTF-8"}
        for case in cases:
            d,retained,filtered=setup(root,case,"raw")
            raw=run(command,d,clean(retained))
            observed={name:run([probe],d,clean(retained)) for name,probe in probes.items()}
            lookup_control={name:run([probe],d,clean(filtered)) for name,probe in probes.items()}
            asym=None
            if case=="long-alias-sentinel":
                setup(root,case,"asymmetric")
                asym=run(command,d,clean(retained))
                setup(root,case,"raw")
            code,out,err=run([cli,"launch","--",sys.executable,str(P(__file__).resolve()),"--inner",td,case],d,env)
            assert code==0 and not err
            obj=json.loads(out)
            launch=(obj["status"],bytes.fromhex(obj["stdout"]),bytes.fromhex(obj["stderr"]))
            same_native=raw==launch
            both_libc=all(v==raw for v in observed.values())
            same_filtered_selection=all(v[0]==raw[0] and prefix(v)==prefix(raw) for v in lookup_control.values())
            rows.append({"case":case,"raw":info(raw),"launch":info(launch),"dynamic":info(observed["dynamic"]),"static":info(observed["static"]),
                         "lookup_dynamic":info(lookup_control["dynamic"]),"lookup_static":info(lookup_control["static"]),
                         "asymmetric_real_alias":info(asym) if asym else None,"exact_matched":same_native,"same_libc":both_libc,"same_lookup_selection":same_filtered_selection})
    result={"libc":os.confstr("CS_GNU_LIBC_VERSION"),"cases":rows,"new_model_calls":0}
    P(args.out).write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print("PATH ORACLE "+json.dumps(result,separators=(",",":")),flush=True)
    assert all(x["exact_matched"] and x["same_libc"] and x["same_lookup_selection"] for x in rows)
    assert rows[0]["raw"]["prefix"]=="cwd-sentinel" and rows[1]["raw"]["prefix"]=="libc-native"
    assert rows[2]["asymmetric_real_alias"]["prefix"]=="libc-native" and rows[2]["raw"]["prefix"]=="cwd-sentinel"
    assert rows[4]["raw"]["prefix"]=="cwd-sentinel"
if __name__=="__main__":
    if len(sys.argv)>1 and sys.argv[1]=="--inner":inner()
    else:main()
