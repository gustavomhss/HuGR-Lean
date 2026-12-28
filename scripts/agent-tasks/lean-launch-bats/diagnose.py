"""Read-only reproduction of Atlas M2 Bats startup failure and benign shell controls."""
import argparse,json,os,pathlib,re,socket,subprocess,tempfile,hashlib
P=pathlib.Path
PIN="713504bc0224a19b3d7c7958c18dc07f64f54b44"
CMD=["bash","bin/bats","--formatter","tap","test/formatter.bats"]
FUNC="lean_boundary_probe() { printf '%s' 'exported-function-sentinel'; }; export -f lean_boundary_probe; "
KEY=b"BASH_FUNC_lean_boundary_probe%%="
def digest(b):return hashlib.sha256(b).hexdigest()
def run(argv,cwd,env):
    return subprocess.run(argv,cwd=cwd,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=120)
def summarize(p,root):
    stderr=p.stderr.decode(errors="replace").replace(str(root),"<bats-source>")
    safe=[l[:250] for l in stderr.splitlines() if re.search(r"(?i)(command not found|no such file|not found|error|failed|warning)",l)]
    stdout=p.stdout.decode(errors="replace").replace(str(root),"<bats-source>")
    safe += [l[:250] for l in stdout.splitlines() if re.search(r"(?i)^(not ok|#.*(?:failed|error|not found|line ))",l)][:12]
    return {"exit":p.returncode,"stdout_bytes":len(p.stdout),"stdout_sha256":digest(p.stdout),"stderr_bytes":len(p.stderr),"stderr_sha256":digest(p.stderr),"diagnostic":safe[:8]}
def main():
    a=argparse.ArgumentParser();a.add_argument("--cli",required=True);a.add_argument("--source",required=True);a.add_argument("--out",required=True);args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["LEAN_DIAG_PARENT_NS"] and sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    cwd=P(args.source);cli=P(args.cli)
    with tempfile.TemporaryDirectory(prefix="lean-bats-diag-") as td:
        P(td+"/tmp").mkdir()
        env={"PATH":os.environ["PATH"],"HOME":td,"LANG":"C.UTF-8","LC_ALL":"C.UTF-8","NO_COLOR":"1","TERM":"dumb","CI":"1","TMPDIR":td+"/tmp","XDG_CACHE_HOME":td+"/cache","XDG_CONFIG_HOME":td+"/config","XDG_DATA_HOME":td+"/data","XDG_STATE_HOME":td+"/state","DO_NOT_TRACK":"1"}
        git=lambda *args:run(["git",*args],cwd,env)
        assert git("rev-parse","HEAD").stdout.decode().strip()==PIN and not git("status","--porcelain").stdout
        pairs={"raw":summarize(run(CMD,cwd,env),cwd),"launch":summarize(run([str(cli),"launch","--",*CMD],cwd,env),cwd)}
        assert not git("status","--porcelain").stdout
        # A function exported by a parent shell is a normal Bash contract; no content from the environment is printed.
        body=FUNC+"exec /usr/bin/env bash -c 'lean_boundary_probe'"
        absolute=FUNC+"exec /bin/bash -c 'lean_boundary_probe'"
        checks={}
        for name,argv in {"raw_path":["/bin/bash","-c",body],"launch_path":[str(cli),"launch","--","/bin/bash","-c",body],"launch_absolute_control":[str(cli),"launch","--","/bin/bash","-c",absolute]}.items():
            r=run(argv,cwd,env);checks[name]={**summarize(r,cwd),"sentinel_executed":r.stdout==b"exported-function-sentinel"}
        # Inspect only the presence of this synthetic environment variable, never return env contents.
        commands={"native_env":FUNC+"exec /usr/bin/env -0","dash_boundary":FUNC+"exec /bin/dash -c 'exec /usr/bin/env -0'",
                  "bash_privileged_boundary":FUNC+"exec /bin/bash -p -c 'exec /usr/bin/env -0'",
                  "native_bash_boundary":FUNC+"exec /bin/bash -c 'exec /usr/bin/env -0'"}
        presence={}
        for name,command in commands.items():
            r=run(["/bin/bash","-c",command],cwd,env)
            presence[name]={"exit":r.returncode,"function_key_present":any(x.startswith(KEY) for x in r.stdout.split(b"\0"))}
        # The original caller is still passed the literal shell invocation; this is an observation of the bridge's environment.
        r=run([str(cli),"launch","--","/bin/bash","-c",FUNC+"exec /usr/bin/env bash -c 'exec /usr/bin/env -0'"],cwd,env)
        presence["launch_path_boundary"]={"exit":r.returncode,"function_key_present":any(x.startswith(KEY) for x in r.stdout.split(b"\0"))}
        r=run([str(cli),"launch","--","/bin/bash","-c",FUNC+"exec /bin/bash -c 'exec /usr/bin/env -0'"],cwd,env)
        presence["launch_absolute_boundary"]={"exit":r.returncode,"function_key_present":any(x.startswith(KEY) for x in r.stdout.split(b"\0"))}
        obj={"source":PIN,"raw_and_launch":pairs,"function_controls":checks,"function_environment_presence":presence,"bats_source_unchanged":not git("status","--porcelain").stdout,"new_model_calls":0}
        # Additional benign startup-option controls: the privileged Bash bridge must
        # not silently rewrite readonly inherited options. Compare only supplied sentinels.
        option_env={**env,"SHELLOPTS":"errexit","BASHOPTS":"extglob"}
        option_controls={}
        for name,argv in {"native_env":["/usr/bin/env","-0"],"dash":["/bin/dash","-c","exec /usr/bin/env -0"],"bash_privileged":["/bin/bash","-p","-c","exec /usr/bin/env -0"],"bash_privileged_drop":["/bin/bash","-p","-c","set +p; exec /usr/bin/env -0"]}.items():
            p=run(argv,cwd,option_env)
            vals=dict(x.split(b"=",1) for x in p.stdout.split(b"\0") if b"=" in x)
            option_controls[name]={"exit":p.returncode,"SHELLOPTS":vals.get(b"SHELLOPTS",b"").decode(),"BASHOPTS":vals.get(b"BASHOPTS",b"").decode()}
        obj["startup_option_controls"]=option_controls
    P(args.out).write_text(json.dumps(obj,sort_keys=True,indent=2)+"\n")
    print("BATS BASE OBSERVATIONS "+json.dumps(obj,sort_keys=True,separators=(",",":")),flush=True)
    assert pairs["raw"]["exit"]==0
    assert pairs["launch"]["exit"]==127
    assert checks["raw_path"]["sentinel_executed"] and not checks["launch_path"]["sentinel_executed"] and checks["launch_absolute_control"]["sentinel_executed"]
    assert presence["native_env"]["function_key_present"] and not presence["dash_boundary"]["function_key_present"] and not presence["launch_path_boundary"]["function_key_present"] and presence["launch_absolute_boundary"]["function_key_present"]
    print("BATS BASE FAIL qualified",flush=True)
if __name__=="__main__":main()
