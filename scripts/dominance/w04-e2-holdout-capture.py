#!/usr/bin/env python3
"""Independent E2 lifecycle holdout, local built-in resources only."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("prior", Path(__file__).with_name("w04-holdout-iac-capture.py"))
prior = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prior)
base = prior.base
ENGINES = prior.ENGINES
PINS = prior.BINARY_PINS
digest = base.digest
write_json = base.write_json

def row(i, group, updated=False, replaced=False):
    item = {"batch": 73+i*11, "class": ["allocation","receipt","return","reserve"][i%4],
            "region": ["litoral","interior","東京"][i%3], "group": group,
            "capacity": 40+i*3+(9 if updated else 0),
            "policy": {"reconcile": True,"window": 12},
            "labels": ["holdout","local",str(i%5)],
            "positions": [{"seq": j,"value": i*13+j} for j in range(2+i%3)]}
    if i%5==0:
        item["note"] = "verificação independente"
    return {"input":item,"triggers_replace":"changed" if replaced else "original"}

def key(i):
    return ["rack","côte nord","雪","dock west","Δ reserva"][i%5]+"-"+str(53+i*17)

def records(n,u,r,d,a,group,modified):
    return {i: row(i,group,modified and i<u,modified and u<=i<u+r)
            for i in range(n+(a if modified else 0))
            if not (modified and n-d<=i<n)}

def build(scenario,modified):
    expected={}
    if scenario=="lifecycle":
        literals=records(12,5,2,2,2,"static",modified)
        keyed=records(16,7,2,2,2,"keyed",modified)
        static={f"stock_{i:02d}":v for i,v in literals.items()}
        keys={key(i):v for i,v in keyed.items()}
        expected.update({"terraform_data."+k:v for k,v in static.items()})
        expected.update({"terraform_data.stock["+json.dumps(k,ensure_ascii=False)+"]":v for k,v in keys.items()})
        config={"locals":{"entries":keys},"resource":{"terraform_data":{**static,
            "stock":{"for_each":"${local.entries}","input":"${each.value.input}",
                     "triggers_replace":"${each.value.triggers_replace}"}}}}
    else:
        value=row(0,"output-control")
        expected["terraform_data.anchor"]=value
        config={"resource":{"terraform_data":{"anchor":value}}}
    outputs={"balance":{"value":791 if modified else 583,"sensitive":False},
             "fixed_marker":{"value":"unchanged synthetic marker","sensitive":False}}
    if modified:
        outputs["introduced_manifest"]={"value":{"revision":2,"tag":"synthetic public fixture"},"sensitive":True}
    else:
        outputs["retired_manifest"]={"value":{"revision":1,"tag":"synthetic public fixture"},"sensitive":True}
    config["output"]=outputs
    return config,expected,outputs

def truth_for(scenario,b,a,bo,ao):
    actions={}
    for addr in sorted(set(b)|set(a)):
        x,y=b.get(addr),a.get(addr)
        actions[addr]=(["create"] if x is None else ["delete"] if y is None else
                       ["delete","create"] if x["triggers_replace"]!=y["triggers_replace"] else
                       ["update"] if x["input"]!=y["input"] else ["no-op"])
    n,u,r,d,c,s=(28,12,4,4,4,8) if scenario=="lifecycle" else (1,0,0,0,0,1)
    assert len(b)==len(a)==n
    for act,count in [(["update"],u),(["delete","create"],r),(["delete"],d),(["create"],c),(["no-op"],s)]:
        assert sum(v==act for v in actions.values())==count
    return {"before":b,"after":a,"actions":actions,"summary":{"add":c+r,"change":u,"remove":d+r},
            "beforeOutputs":bo,"afterOutputs":ao,
            "outputActions":{"balance":"update","fixed_marker":"no-op","introduced_manifest":"create","retired_manifest":"delete"}}

def plan_oracle(raw,truth):
    doc=json.loads(raw)
    resources,modules=prior.resources(doc,"planned_values")
    assert not modules and set(resources)==set(truth["after"])
    for addr,r in resources.items():
        prior.check_values(r["values"],truth["after"][addr])
    observed={}
    for r in doc.get("resource_changes",[]):
        addr,c=r["address"],r["change"]
        assert addr in truth["actions"] and addr not in observed
        assert c["actions"]==truth["actions"][addr]
        if addr in truth["before"]:
            prior.check_values(c["before"],truth["before"][addr])
        if addr in truth["after"]:
            prior.check_values(c["after"],truth["after"][addr])
        observed[addr]=c["actions"]
    assert {a:x for a,x in observed.items() if x!=["no-op"]}=={a:x for a,x in truth["actions"].items() if x!=["no-op"]}
    for addr in set(truth["actions"])-set(observed):
        assert truth["actions"][addr]==["no-op"]
    outputs=doc["planned_values"].get("outputs",{})
    assert set(outputs)==set(truth["afterOutputs"])
    for name,e in truth["afterOutputs"].items():
        assert outputs[name]["value"]==e["value"] and outputs[name]["sensitive"]==e["sensitive"]
    changes=doc.get("output_changes",{})
    expected=truth["outputActions"]
    assert set(changes)<=set(expected)
    for name,act in expected.items():
        if name not in changes:
            assert act=="no-op"
            continue
        c=changes[name]
        assert c["actions"]==[act],(name,c)
        before,after=truth["beforeOutputs"].get(name),truth["afterOutputs"].get(name)
        assert c.get("before")== (before["value"] if before else None)
        assert c.get("after")== (after["value"] if after else None)
        if before: assert c["before_sensitive"]==before["sensitive"]
        if after: assert c["after_sensitive"]==after["sensitive"]
    return {"resourceActions":observed,"outputChanges":changes}

def event_oracle(raw,truth,plan):
    result=base.verify_stream(raw,truth)
    rows=[json.loads(x) for x in raw.splitlines()]
    changes={}
    for r in rows:
        if r["type"]=="planned_change":
            addr=r["change"]["resource"]["addr"]
            assert addr not in changes
            changes[addr]=r["change"]["action"]
    expected={a:"replace" if len(c)==2 else c[0] for a,c in truth["actions"].items() if c!=["no-op"]}
    assert changes==expected
    outputs=[r for r in rows if r["type"]=="outputs"]
    assert len(outputs)==1 and rows[-1]==outputs[0] and rows[-2]["type"]=="change_summary"
    tail=outputs[0]
    observed=tail["outputs"]
    assert set(observed)<=set(truth["outputActions"])
    for name,act in truth["outputActions"].items():
        if name not in observed:
            assert act=="no-op"
            continue
        v=observed[name]
        assert v["action"]==("noop" if act=="no-op" else act),(name,v,act)
        assert name in plan["outputChanges"]
        # For a deleted output, the native renderer's sensitivity is the
        # saved plan's before or after flag. Record the actual flag, do not
        # invent a mapping for versions with different deletion presentation.
        c=plan["outputChanges"][name]
        assert isinstance(v["sensitive"],bool)
        assert v["sensitive"] in [c.get("before_sensitive"),c.get("after_sensitive")]
        if act!="delete":
            assert v["sensitive"]==truth["afterOutputs"][name]["sensitive"]
    return {**result,"actions":changes,"outputMetadata":observed}

def run_case(c):
    scenario,engine,root,out=c.scenario,c.engine,c.root,c.out
    version=json.loads(c.run(["version","-json"]))
    assert (version.get("terraform_version") or version.get("tofu_version"))==ENGINES[engine]
    before,b,bo=build(scenario,False)
    after,a,ao=build(scenario,True)
    truth=truth_for(scenario,b,a,bo,ao)
    stem=engine+"-"+scenario
    write_json(out/(stem+"-before.json"),before)
    write_json(out/(stem+"-after.json"),after)
    write_json(out/(stem+"-expected.json"),truth)
    write_json(root/"main.tf.json",before)
    c.run(["init","-input=false","-backend=false","-no-color"])
    c.run(["apply","-input=false","-auto-approve","-refresh=false","-lock=false","-no-color"])
    state=root/"terraform.tfstate"
    state_sha=digest(state.read_bytes())
    write_json(root/"main.tf.json",after)
    events,er=c.run(["plan","-input=false","-refresh=false","-lock=false","-json","-out=change.plan"],"events")
    saved,pr=c.run(["show","-json","change.plan"],"oracle-plan")
    er["eligible"]=scenario=="lifecycle"
    pr["eligible"]=False
    pr["state"]="ORACLE"
    pr["oracle"]=plan_oracle(saved,truth)
    er["oracle"]=event_oracle(events,truth,pr["oracle"])
    assert digest(state.read_bytes())==state_sha
    if scenario=="lifecycle":
        after["resource"]["terraform_data"]["invalid_control"]={"input":"${var.missing_lifecycle_fixture}"}
        write_json(root/"main.tf.json",after)
        argv=["plan","-input=false","-refresh=false","-lock=false","-json"]
        r=subprocess.run([str(c.binary),*argv],cwd=root,env=c.env,stdin=subprocess.DEVNULL,
                         stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=180,check=False)
        ident=stem+"-diagnostic"
        (out/(ident+".stdout")).write_bytes(r.stdout)
        (out/(ident+".stderr")).write_bytes(r.stderr)
        c.rows.append({"id":ident,"engine":engine,"scenario":scenario,"operation":"diagnostic","eligible":False,
                       "state":"CONTROL","invocations":1,"argv":[engine,*argv],"exit":r.returncode,
                       "stdout":ident+".stdout","stderr":ident+".stderr","stdoutBytes":len(r.stdout),
                       "stderrBytes":len(r.stderr),"stdoutSha":digest(r.stdout),"stderrSha":digest(r.stderr)})
        assert r.returncode>0
        assert any(e.get("type")=="diagnostic" and e.get("@level")=="error" for e in map(json.loads,r.stdout.splitlines()))
        assert digest(state.read_bytes())==state_sha
    return {"engine":engine,"scenario":scenario,"version":version,"stateSha":state_sha,
            "binarySha":digest(c.binary.read_bytes()),"setup":c.setup}

def main():
    out,bin_dir=[Path(x).resolve() for x in sys.argv[1:]]
    out.mkdir(parents=True,exist_ok=True)
    cases,recipes,failures=[],[],[]
    for engine in ENGINES:
        binary=bin_dir/engine
        assert digest(binary.read_bytes())==PINS[engine]
        for scenario in ("lifecycle","output-only"):
            with tempfile.TemporaryDirectory(prefix="lean-iac-e2-holdout-") as tmp:
                c=base.Capture(engine,binary,Path(tmp),out,scenario)
                try:
                    recipes.append(run_case(c))
                except Exception as e:
                    failures.append({"engine":engine,"scenario":scenario,"error":repr(e),"setup":c.setup})
                cases.extend(c.rows)
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w04-e2-holdout/1",
               "candidate":os.environ.get("GITHUB_SHA"),"cases":cases,"recipes":recipes,"failures":failures,
               "scope":"new local-only output lifecycle"})
    print(json.dumps({"captures":len(cases),"failures":failures},ensure_ascii=False))
    return int(bool(failures) or len(cases)!=10)

if __name__=="__main__":
    raise SystemExit(main())
