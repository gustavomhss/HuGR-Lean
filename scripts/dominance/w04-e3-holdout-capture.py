#!/usr/bin/env python3
"""Independent E3 holdout: new numeric/keyed and module-key workloads."""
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
    payload = {
        "identifier": group + "/" + str(319+i*23),
        "batch_number": 401+i*13,
        "destination": ["Santos","Valparaíso","雪 港","Cape Town"][i%4],
        "service": ["express","standard","economy"][i%3],
        "quantity": 57+i*7+(21 if updated else 0),
        "flags": {"confirmed": i%3!=0,"temperature_controlled": i%4==0},
        "manifest": [{"line": j+1,"volume": i+j*2+3,"unit": "carton"} for j in range(1+i%4)]
    }
    if i%4==0:
        payload["remark"] = "registro público sintético"
    if i%7==0:
        payload["factor"] = 0.875
    if i%9==0:
        payload["optional"] = None
    return {"input": payload, "triggers_replace": "reissued" if replaced else "initial"}

def key(i):
    return ["box","pátio leste","雪品","berth west","Δ lote"][i%5]+"-"+str(211+i*19)

def records(n,u,r,d,a,group,modified):
    return {i:row(i,group,modified and i<u,modified and u<=i<u+r)
            for i in range(n+(a if modified else 0))
            if not (modified and n-d<=i<n)}

def quote(v):
    return json.dumps(v,ensure_ascii=False,separators=(",",":"))

def build(scenario,modified):
    expected={}
    if scenario=="mixed-index":
        counted=[row(i,"numeric",modified and i<6,modified and 6<=i<9)
                 for i in range(16 if modified else 18)]
        keyed={key(i):v for i,v in records(20,5,3,3,5,"keyed",modified).items()}
        config={"locals":{"counted":counted,"keyed":keyed},"resource":{"terraform_data":{
            "parcel":{"count":len(counted),"input":"${local.counted[count.index].input}",
                      "triggers_replace":"${local.counted[count.index].triggers_replace}"},
            "shipment":{"for_each":"${local.keyed}","input":"${each.value.input}",
                        "triggers_replace":"${each.value.triggers_replace}"}}}}
        expected.update({f"terraform_data.parcel[{i}]":v for i,v in enumerate(counted)})
        expected.update({"terraform_data.shipment["+quote(k)+"]":v for k,v in keyed.items()})
    elif scenario=="module-keys":
        zones={z:{key(i):v for i,v in records(14,4,2,2,2,z,modified).items()}
               for z in ("pátio norte","海 station","depot-central")}
        config={"locals":{"zones":zones},"module":{"station":{"source":"./modules/station",
            "for_each":"${local.zones}","entries":"${each.value}"}}}
        for z,entries in zones.items():
            for k,v in entries.items():
                expected["module.station["+quote(z)+"].terraform_data.parcel["+quote(k)+"]"]=v
    else:
        assert scenario=="output-only"
        value=row(0,"control")
        expected["terraform_data.anchor"]=value
        config={"resource":{"terraform_data":{"anchor":value}}}
    outputs={
        "confirmed_total":{"value":1379 if modified else 991,"sensitive":False},
        "public_manifest":{"value":{"revision":4 if modified else 3,
            "zones":["norte","南","interior"],"fixture":"synthetic only"},"sensitive":True},
        "steady_labels":{"value":["public","fixed","controle"],"sensitive":False},
        "steady_sample":{"value":{"synthetic":True,"code":41},"sensitive":True}
    }
    if modified:
        outputs["new_routes"]={"value":["dock-4","dock-7","雪"],"sensitive":False}
        outputs["new_ledger"]={"value":{"amount":777,"currency":"BRL"},"sensitive":True}
    else:
        outputs["old_routes"]={"value":["dock-1","dock-2"],"sensitive":False}
        outputs["old_ledger"]={"value":{"amount":333,"currency":"BRL"},"sensitive":True}
    config["output"]=outputs
    return config,expected,outputs

def install_module(root):
    folder=root/"modules"/"station"
    folder.mkdir(parents=True,exist_ok=True)
    write_json(folder/"main.tf.json",{"variable":{"entries":{}},"resource":{"terraform_data":{
        "parcel":{"for_each":"${var.entries}","input":"${each.value.input}",
                  "triggers_replace":"${each.value.triggers_replace}"}}}})

def truth_for(scenario,b,a,bo,ao):
    actions={}
    for addr in sorted(set(b)|set(a)):
        x,y=b.get(addr),a.get(addr)
        actions[addr]=(["create"] if x is None else ["delete"] if y is None else
                       ["delete","create"] if x["triggers_replace"]!=y["triggers_replace"] else
                       ["update"] if x["input"]!=y["input"] else ["no-op"])
    n,u,r,d,c,s={"mixed-index":(38,11,6,5,5,16),"module-keys":(42,12,6,6,6,18),"output-only":(1,0,0,0,0,1)}[scenario]
    assert len(b)==len(a)==n
    for act,count in [(["update"],u),(["delete","create"],r),(["delete"],d),(["create"],c),(["no-op"],s)]:
        assert sum(v==act for v in actions.values())==count
    return {"before":b,"after":a,"actions":actions,"summary":{"add":c+r,"change":u,"remove":d+r},
            "beforeOutputs":bo,"afterOutputs":ao,
            "scenario":scenario,"outputActions":{"confirmed_total":"update","public_manifest":"update","steady_labels":"no-op","steady_sample":"no-op","new_routes":"create","new_ledger":"create","old_routes":"delete","old_ledger":"delete"}}

def plan_oracle(raw,truth):
    doc=json.loads(raw)
    resources,modules=prior.resources(doc,"planned_values")
    assert bool(modules)==(truth["scenario"]=="module-keys")
    assert set(resources)==set(truth["after"])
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
    if scenario=="module-keys":
        install_module(root)
        write_json(out/(stem+"-module.json"),json.loads((root/"modules"/"station"/"main.tf.json").read_text()))
    write_json(root/"main.tf.json",before)
    c.run(["init","-input=false","-backend=false","-no-color"])
    c.run(["apply","-input=false","-auto-approve","-refresh=false","-lock=false","-no-color"])
    state=root/"terraform.tfstate"
    state_sha=digest(state.read_bytes())
    write_json(root/"main.tf.json",after)
    events,er=c.run(["plan","-input=false","-refresh=false","-lock=false","-json","-out=change.plan"],"events")
    saved,pr=c.run(["show","-json","change.plan"],"oracle-plan")
    er["eligible"]=scenario!="output-only"
    pr["eligible"]=False
    pr["state"]="ORACLE"
    pr["oracle"]=plan_oracle(saved,truth)
    er["oracle"]=event_oracle(events,truth,pr["oracle"])
    assert digest(state.read_bytes())==state_sha
    if scenario=="mixed-index":
        after["resource"]["terraform_data"]["invalid_control"]={"input":"${var.missing_e3_fixture}"}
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
        for scenario in ("mixed-index","module-keys","output-only"):
            with tempfile.TemporaryDirectory(prefix="lean-iac-e3-holdout-") as tmp:
                c=base.Capture(engine,binary,Path(tmp),out,scenario)
                try:
                    recipes.append(run_case(c))
                except Exception as e:
                    failures.append({"engine":engine,"scenario":scenario,"error":repr(e),"setup":c.setup})
                cases.extend(c.rows)
    write_json(out/"captures.json",{"schema":"hugr-lean/dominance/w04-e3-holdout/1",
               "candidate":os.environ.get("GITHUB_SHA"),"cases":cases,"recipes":recipes,"failures":failures,
               "scope":"new local-only mixed-index and module-key output lifecycle"})
    print(json.dumps({"captures":len(cases),"failures":failures},ensure_ascii=False))
    return int(bool(failures) or len(cases)!=14)

if __name__=="__main__":
    raise SystemExit(main())
