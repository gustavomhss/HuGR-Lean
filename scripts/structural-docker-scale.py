"""Actual Docker daemon: disposable scale workloads, independent same-invocation PTY proof."""
import json
import os
import pathlib
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import time

from docker_ps_terminal import Terminal, record

lean, out = pathlib.Path(sys.argv[1]).absolute(), pathlib.Path(sys.argv[2]).absolute()
hybrid = sys.argv[3:] == ['--hybrid']
assert not sys.argv[3:] or hybrid
out.mkdir(parents=True, exist_ok=False)
env = dict(os.environ)
docker = shutil.which("docker")
assert docker and shutil.which("strace") and shutil.which("ruby")
assert lean.is_file()
rows, owned = [], []
image = "busybox:1.37.0"
prefix = "lean-scale-" + str(os.getpid()) + "-" + str(time.time_ns())
headers = [b"CONTAINER ID", b"IMAGE", b"COMMAND", b"CREATED", b"STATUS", b"PORTS", b"NAMES"]

def run(argv, e=env, input=None):
    r = subprocess.run([str(x) for x in argv], env=e, input=input, stdout=subprocess.PIPE,
                       stderr=subprocess.PIPE, timeout=120)
    assert r.returncode == 0, (argv, r.returncode, r.stderr[-2000:])
    return r

def table(data):
    raw = data.splitlines()
    starts = [raw[0].index(h) for h in headers]
    result = [[row[start:starts[i+1] if i+1<len(starts) else len(row)].rstrip(b" ")
               for i,start in enumerate(starts)] for row in raw]
    assert result[0] == headers
    return result

def save():
    (out / "receipt.json").write_text(json.dumps({"schema":"hugr-lean/structural-docker-scale/1",
        "source":os.environ.get("GITHUB_SHA"),"image":image,"imageId":image_id,
        "version":version,"rows":rows,"scope":"real Docker daemon, disposable controlled workloads; exact same-invocation observer",
        "modelRequests":0,"hybrid":hybrid},indent=2)+"\n")

def create(name, args):
    cid = run([docker,"create","--network","none","--name",name,image,*args]).stdout.decode().strip()
    assert len(cid)==64 and all(c in "0123456789abcdef" for c in cid)
    owned.append(cid)

def remove_all():
    if owned:
        run([docker,"rm","--force",*owned])
        owned.clear()

# Never measure or remove containers belonging to another workload.
assert not run([docker,"ps","-aq"]).stdout.strip(), "nonempty Docker daemon; refuse unrelated data"
run([docker,"pull",image])
image_id = run([docker,"image","inspect",image,"--format","{{.Id}}"]).stdout.decode().strip()
version = run([docker,"version"]).stdout.decode()
save()
try:
    with tempfile.TemporaryDirectory(prefix="lean-structural-real-docker-") as temp:
        home = pathlib.Path(temp)/"home"
        home.mkdir()
        e = dict(env, HOME=str(home), XDG_CONFIG_HOME=str(pathlib.Path(temp)/"config"),
                 SHELL="/bin/bash", TERM="xterm-256color", LC_ALL="C", TZ="UTC")
        for key in ("BASH_ENV","ENV","NODE_OPTIONS","HUGR_LEAN_LAUNCH_SHELL","PS0","PS1","PROMPT_COMMAND"):
            e.pop(key,None)
        (home/".profile").write_text("export PATH="+shlex.quote(e["PATH"])+"\n"
            "unset PROMPT_COMMAND\nPS0=''\nPS1=$'\\036LEAN_DOCKER_PROMPT:$?\\037 '\n"
            "PS2='continuation> '\nbind 'set enable-bracketed-paste off'\n")
        assert run([lean,"on"],e).stdout == b"on\n"
        t = Terminal(e,out,"structural-scale",docker)
        try:
            def observe(name, argv, expected_ids):
                visible, source = t.observe(" ".join(argv), argv)
                raw=source["stdout"]
                assert source["status"] == 0 and not source["stderr"]
                cells=table(raw)
                assert len(cells)-1==len(expected_ids)
                assert {r[0].decode() for r in cells[1:]}=={i[:12] for i in expected_ids}
                assert all(r[-1].decode().startswith(prefix) for r in cells[1:])
                admitted=visible!=raw if hybrid else visible.startswith(b"HuGR-Lean structural v1 ")
                if admitted:
                    if hybrid:
                        locator=re.search(rb"\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$",visible)
                        if locator:
                            inverse=run([lean,"recall",locator[1].decode()],e)
                        else:
                            assert visible.endswith(b"hugr-lean recover structural<v\n"), "not a hybrid display"
                            inverse=run([lean,"recover","structural"],e,input=visible)
                    else:
                        inverse=run([lean,"recover","structural"],e,input=visible)
                    assert not inverse.stderr and inverse.stdout==raw
                    assert len(visible)<len(raw)
                elif hybrid:
                    assert visible==raw, "hybrid refusal must preserve native bytes"
                else:
                    compact=b"\n".join(b"\t".join(row) for row in cells)+b"\n"
                    assert visible in (raw,compact), "unexpected fallback"
                rec=record(out,name," ".join(argv),visible,source,visible!=raw)
                rec.update({"structuralAdmitted":admitted,"containers":len(cells)-1,"exactRecovery":admitted,
                            "nativeFile":name+".native.stdout","visibleFile":name+".visible"})
                rows.append(rec);save()
                print(json.dumps({"case":name,"containers":len(cells)-1,"structural":admitted,
                                  "nativeBytes":len(raw),"visibleBytes":len(visible)}),flush=True)

            for i in range(16):
                create(prefix+"-job-"+str(i),["sh","-c","exit "+str(i%7)])
            run([docker,"start",*owned[:8]])
            for i,cid in enumerate(owned[:8]):
                assert run([docker,"wait",cid]).stdout.strip()==str(i%7).encode()
            observe("docker-real-mixed-16",["docker","ps","-a"],owned)
            remove_all()
            for i in range(32):
                create(prefix+"-replica-"+str(i).zfill(3),["sleep","600"])
            observe("docker-real-replicas-32",["docker","ps","-a"],owned)
            for i in range(32,64):
                create(prefix+"-replica-"+str(i).zfill(3),["sleep","600"])
            observe("docker-real-replicas-64",["docker","ps","--all"],owned)
            run([docker,"start",*owned[:8]])
            observe("docker-real-running-8",["docker","ps"],owned[:8])
            observe("docker-real-mixed-64",["docker","ps","-a"],owned)
            for name,command in [("pipe","docker ps -a | cat"),("compound","docker ps -a && true")]:
                visible,source=t.observe(command,["docker","ps","-a"])
                assert source["status"]==0 and visible==source["stdout"] and not source["stderr"]
                key="docker-real-control-"+name
                rows.append(dict(record(out,key,command,visible,source,False),
                                 control=True,structuralAdmitted=False,nativeFile=key+".native.stdout",
                                 visibleFile=key+".visible"))
                save()
        finally:
            t.close()
            assert run([lean,"off"],e).stdout==b"off\n"
finally:
    remove_all()
assert run([docker,"image","inspect",image,"--format","{{.Id}}"]).stdout.decode().strip()==image_id
assert not run([docker,"ps","-aq"]).stdout.strip()
save()
