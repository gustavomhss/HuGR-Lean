"""Installed review controls; synthetic bytes and names only, no inherited credentials."""
import argparse, ctypes, hashlib, json, os, pathlib, shutil, signal, socket, subprocess, sys, tempfile

P = pathlib.Path
CARGO = b'   Compiling cli_fixture v0.1.0 (/tmp/fixture)\n    Finished \x60dev\x60 profile [unoptimized + debuginfo] target(s) in 0.46s\n'
SUMMARY = CARGO.split(b'\n', 1)[1]
INVALID = [b'\xff', b'\xc0\xaf', b'\xed\xa0\x80', b'\xf4\x90\x80\x80', b'\xe2\x82']
VALID = b'caf\xc3\xa9/\xe7\xa7\x98/\xf0\x9f\x94\xac'
ENV_CASES = {f"invalid-{i}": value for i, value in enumerate(INVALID)}
ENV_CASES.update({"valid-utf8": VALID, "production": b"production", "node-options": b"--no-warnings", "node-context": b"probe", "duplicate-env": b"second"})
SENTINEL = b"review-shell"

def sha(b): return hashlib.sha256(b).hexdigest()
def run(args, env, cwd, timeout=20, executable=None):
    try:
        p = subprocess.run(args, env=env, cwd=cwd, capture_output=True, timeout=timeout, executable=executable)
        return p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired as e:
        return "timeout", e.stdout or b"", e.stderr or b""

def duplicate():
    # Python dicts cannot express duplicate environ names. Construct just the
    # fixture's native execve; never print the inherited environment.
    target = os.fsencode(sys.argv[2])
    argv = [b"bash", b"-c", b"cargo build"]
    env = [k+b"="+v for k,v in os.environb.items() if k != b"LEAN_BYTE_PROBE"]
    env += [b"LEAN_BYTE_PROBE=first", b"LEAN_BYTE_PROBE=second"]
    for sig in (signal.SIGPIPE, signal.SIGXFSZ):
        signal.signal(sig, signal.SIG_DFL)
    c = ctypes.CDLL(None, use_errno=True)
    c.execve(ctypes.c_char_p(target), (ctypes.c_char_p*(len(argv)+1))(*argv,None),
             (ctypes.c_char_p*(len(env)+1))(*env,None))
    return 126

def inner(case, arm, wd):
    env = dict(os.environb)
    cwd = P(wd)
    target = b"/bin/bash" if arm=="raw" else os.fsencode(shutil.which("bash"))
    if case in ENV_CASES:
        if case in ("production", "node-options", "node-context"):
            key = {"production": b"NODE_ENV", "node-options": b"NODE_OPTIONS", "node-context": b"NODE_TEST_CONTEXT"}[case]
            env[key] = ENV_CASES[case]
            env[b"LEAN_BYTE_PROBE"] = VALID
        else:
            env[b"LEAN_BYTE_PROBE"] = ENV_CASES[case]
        env[b"LEAN_BYTE_RECORD"] = os.fsencode(cwd/"record")
        if case=="duplicate-env":
            return run([sys.executable, __file__, "--duplicate", os.fsdecode(target)], env, cwd)
        return run([b"bash", b"-c", b"cargo build"], env, cwd, executable=target)
    if case in ("custom-argv0","login-argv0","ordinary-argv0","invalid-argv"):
        real = b"/bin/bash" if arm=="raw" else env[b"SHELL"]
        name = {"custom-argv0": SENTINEL, "login-argv0": b"-bash", "ordinary-argv0": real, "invalid-argv": real}[case]
        if case=="invalid-argv":
            args = [name,b"-c",b"printf '%s' \"$1\"", b"-", b"\xff"]
            return run(args,env,cwd,executable=real)
        return run([name,b"--noprofile",b"--norc",b"-c",b"printf '%s:' \"$0\"; if shopt -q login_shell; then printf login; else printf normal; fi"],env,cwd,executable=real)
    if case in ("long-path-component","long-path-with-file-alias","long-path-no-cwd","long-path-with-file-alias-no-cwd"):
        # Symmetric native selection control: the raw alias directory exists
        # but has no shell file; launch's same directory has a link to the
        # helper. Compare after excluding only the helper from lookup, not
        # replacing it with a genuine shell ahead of the long component.
        # Explicit per-case cwd sentinel removes dependence on preceding tests.
        cwd=cwd/case;cwd.mkdir(exist_ok=True)
        g=cwd/"bash"
        if case.endswith("-no-cwd"): assert not g.exists()
        else:
            g.write_text("#!/bin/sh\nprintf '%s:%s' cwd-sentinel \"$PATH\"\n")
            g.chmod(0o700)
        retained="x"*5000+":/usr/bin:/bin"
        if "file-alias" in case:
            d=cwd/"long-alias";d.mkdir(exist_ok=True)
            f=d/"bash"
            if f.is_symlink() or f.exists():f.unlink()
            if arm=="launch":f.symlink_to(os.fsdecode(target))
            retained=str(d)+":"+retained
        clean={b"PATH":os.fsencode(retained),b"LC_ALL":b"C.UTF-8"}
        argv=[b"bash",b"-c",b"printf '%s:%s' long-native \"$PATH\""]
        if arm=="raw":return run([b"/usr/bin/env",*argv],clean,cwd)
        clean[b"PATH"]=os.fsencode(str(P(os.fsdecode(target)).parent)+":")+clean[b"PATH"]
        return run(argv,clean,cwd,timeout=2,executable=target)
    if case in ("denied-path","denied-then-genuine"):
        # A distinct non-executable candidate cannot be confused with our
        # helper. Native search either continues to the next genuine path
        # or returns EACCES (126) if none succeeds.
        ds=[cwd/"permission-alias",cwd/"permission-denied",cwd/"permission-genuine"]
        for d in ds:
            d.mkdir(exist_ok=True)
            f=d/"bash"
            if f.is_symlink() or f.exists():f.unlink()
        if arm=="launch":(ds[0]/"bash").symlink_to(os.fsdecode(target))
        (ds[1]/"bash").write_text("#!/bin/sh\nprintf erroneously-executed\n")
        (ds[1]/"bash").chmod(0o600)
        (ds[2]/"bash").symlink_to("/bin/bash")
        retained=os.pathsep.join(map(str,ds if case=="denied-then-genuine" else ds[:2]))
        clean={b"PATH":os.fsencode(retained),b"LC_ALL":b"C.UTF-8"}
        argv=[b"bash",b"-c",b"printf '%s:%s' permission-native \"$PATH\""]
        if arm=="raw":return run([b"/usr/bin/env",*argv],clean,cwd)
        clean[b"PATH"]=os.fsencode(str(P(os.fsdecode(target)).parent)+":")+clean[b"PATH"]
        return run(argv,clean,cwd,timeout=2,executable=target)
    if case in ("empty-path-component","text-exec"):
        # POSIX empty PATH component searches the current directory; the
        # interpreter observes the exact script path spelling. For ENOEXEC
        # the native execvp control runs the same executable text via /bin/sh.
        genuine=cwd/"bash"
        genuine.write_text(("#!/bin/sh\n" if case=="empty-path-component" else "")+"printf '%s:%s' \"$0\" \"$PATH\"\n")
        genuine.chmod(0o700)
        clean={b"PATH":b":/usr/bin:/bin",b"LC_ALL":b"C.UTF-8"}
        if arm=="raw":
            return run([b"/usr/bin/env",b"bash"],clean,cwd)
        clean[b"PATH"]=os.fsencode(str(P(os.fsdecode(target)).parent)+":") + clean[b"PATH"]
        return run([b"bash"],clean,cwd,timeout=2,executable=target)
    # Metadata-free invocation: same native command; two unrelated directory
    # entries that contain a FILE alias, not directory aliases. Keep them in PATH.
    dirs=[cwd/"shadow-a",cwd/"shadow-b",cwd/"genuine"]
    for d in dirs: d.mkdir(exist_ok=True)
    for d in dirs:
        f=d/"bash"
        if f.is_symlink() or f.exists(): f.unlink()
    if case=="file-alias":
        for d in dirs[:2]: (d/"bash").symlink_to(os.fsdecode(target))
        (dirs[2]/"bash").symlink_to("/bin/bash")
    elif case=="distinct-target":
        (dirs[0]/"bash").write_text("#!/bin/sh\nprintf genuinely-selected\n")
        (dirs[0]/"bash").chmod(0o700)
        (dirs[1]/"bash").symlink_to(os.fsdecode(target))
        (dirs[2]/"bash").symlink_to("/bin/bash")
    elif case=="aliases-only":
        for d in dirs[:2]: (d/"bash").symlink_to(os.fsdecode(target))
    else: raise ValueError(case)
    retained=os.pathsep.join(map(str,dirs))
    if case!="aliases-only": retained += ":/usr/bin:/bin"
    if arm=="raw":
        if case=="aliases-only": return 127,b"",b"" # no genuine executable in this fixture
        chosen=os.fsencode(dirs[0]/"bash" if case=="distinct-target" else "/bin/bash")
        clean={b"PATH":os.fsencode(retained),b"LC_ALL":b"C.UTF-8"}
    else:
        chosen=target
        clean={b"PATH":os.fsencode(str(P(os.fsdecode(target)).parent)+":"+retained),b"LC_ALL":b"C.UTF-8"}
    return run([b"bash",b"-c",b"printf '%s:%s' \"$0\" \"$PATH\""],clean,cwd,timeout=2,executable=chosen)

def emit_inner():
    status,out,err=inner(*sys.argv[2:5])
    # JSON contains ONLY synthetic fixture data, not the process environment.
    print(json.dumps({"status":status,"stdout":out.hex(),"stderr":err.hex()}))

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--cli",required=True); a.add_argument("--mode",choices=["base","current","c7","candidate"],required=True)
    a.add_argument("--out",required=True);a.add_argument("--case",default=None)
    args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["LEAN_DIAG_PARENT_NS"]
    assert sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    cli=str(P(args.cli).absolute());script=str(P(__file__).resolve())
    cases=list(ENV_CASES)+["custom-argv0","login-argv0","ordinary-argv0","invalid-argv","file-alias","distinct-target","aliases-only","empty-path-component","text-exec","long-path-component","long-path-with-file-alias","long-path-no-cwd","long-path-with-file-alias-no-cwd","denied-path","denied-then-genuine"]
    if args.case: assert args.case in cases;cases=[args.case]
    rows=[]
    with tempfile.TemporaryDirectory(prefix="lean-review-") as tmp:
        d=P(tmp);fixture=d/"fixtures";fixture.mkdir()
        cargo=fixture/"cargo"
        cargo.write_text("#!/usr/bin/python3\nimport os,sys\nopen(os.environb[b'LEAN_BYTE_RECORD'],'wb').write(os.environb[b'LEAN_BYTE_PROBE'])\nsys.stdout.buffer.write("+repr(CARGO)+")\n")
        cargo.chmod(0o700)
        env={"HOME":tmp,"PATH":str(fixture)+":"+os.environ["PATH"],"SHELL":"/bin/bash","LANG":"C.UTF-8","LC_ALL":"C.UTF-8","TERM":"dumb","CI":"1","XDG_CACHE_HOME":tmp+"/cache","XDG_CONFIG_HOME":tmp+"/config","XDG_DATA_HOME":tmp+"/data","XDG_STATE_HOME":tmp+"/state"}
        rec=d/"record"
        for case in cases:
            raw_run=lambda *x:run(list(x),env,d)
            def receipts():
                rc,out,err=raw_run(cli,"raw","list")
                assert rc==0 and not err
                return json.loads(out)
            before=receipts()
            def observe(arm):
                rec.unlink(missing_ok=True)
                command=[sys.executable,script,"--inner",case,arm,tmp]
                if arm=="launch":command=[cli,"launch","--",*command]
                rc,out,err=raw_run(*command)
                assert rc==0 and not err, (case,arm,rc,err.decode(errors="replace")[:200])
                data=json.loads(out); data["stdout"]=bytes.fromhex(data["stdout"]);data["stderr"]=bytes.fromhex(data["stderr"])
                data["record"]=rec.read_bytes() if rec.exists() else None
                return data
            raw=observe("raw");lean=observe("launch")
            after=receipts(); added=[x for x in after if x["id"] not in {y["id"] for y in before}]
            exact_recall=False
            if len(added)==1:
                rc,out,err=raw_run(cli,"raw","get",added[0]["id"]);exact_recall=rc==0 and out==CARGO and not err
            raw_expected=(raw["status"]==0 and raw["stdout"]==CARGO and raw["record"] is not None and raw["stderr"]==b"") if case in ENV_CASES else (raw["status"]==127 if case=="aliases-only" else raw["status"]==0 and not raw["stderr"])
            if case=="denied-path": raw_expected=raw["status"]==126 and not raw["stdout"] and b"Permission denied" in raw["stderr"]
            assert raw_expected, (case,raw["status"])
            exact_streams=(lean["status"],lean["stdout"],lean["stderr"])==(raw["status"],raw["stdout"],raw["stderr"])
            # For the ordinary SHELL alias only: translate the actual alias
            # path to the native target. Custom argv0 and login markers are not ordinary.
            keep_bytes=lean["record"]==raw["record"]
            reduction=lean["status"]==0 and lean["stdout"]==SUMMARY and not lean["stderr"] and len(added)==1 and exact_recall
            if case in ("production","valid-utf8"): good=reduction and keep_bytes
            elif case=="aliases-only": good=lean["status"]==127 and not lean["stdout"] and not added
            elif case=="denied-path": good=lean["status"]==126 and not lean["stdout"] and b"Permission denied" in lean["stderr"] and not added
            else: good=exact_streams and keep_bytes and not added
            def safe(x): return {"status":x["status"],"stdout_bytes":len(x["stdout"]),"stdout_sha256":sha(x["stdout"]),"stderr_bytes":len(x["stderr"]),"record_sha256":sha(x["record"]) if x["record"] is not None else None}
            row={"case":case,"raw":safe(raw),"launch":safe(lean),"exact_streams":exact_streams,"exact_probe_record":keep_bytes,"receipt_delta":len(added),"recall_exact":exact_recall,"reduced":reduction,"pass":good}
            if case.startswith("long-path"):
                expected_prefix=lambda data: data["stdout"].split(b":",1)[0].decode("ascii",errors="replace")
                row["native_selection"]={"raw":expected_prefix(raw),"launch":expected_prefix(lean)}
            rows.append(row)
        result={"mode":args.mode,"libc":os.confstr("CS_GNU_LIBC_VERSION"),"cases":rows,"pass_count":sum(x["pass"] for x in rows),"total":len(rows),"new_model_calls":0}
        P(args.out).write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
        print("REVIEW CONTROLS "+json.dumps(result,separators=(",",":")),flush=True)
        if args.mode=="candidate": assert all(x["pass"] for x in rows), [x["case"] for x in rows if not x["pass"]]
if __name__=="__main__":
    if len(sys.argv)>1 and sys.argv[1]=="--inner":emit_inner()
    elif len(sys.argv)>1 and sys.argv[1]=="--duplicate":sys.exit(duplicate())
    else:main()
