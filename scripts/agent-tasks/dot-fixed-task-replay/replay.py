"""Replay already recorded, genuine task observation sequences. No new agent turns."""
import csv, json, hashlib, os, re, subprocess, sys
from pathlib import Path
W=Path(os.environ["GITHUB_WORKSPACE"]); ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(W/"prior330/scripts/agent-tasks/dot-task-traffic-reconstruction"))
import reconstruct as h
sys.path.insert(0,str(W/"prior326/scripts/agent-tasks/dot-initial-context"))
from adapter import render, ARMS
PIN330="0242e6420896d0b8fa3ecb9f48f7156eeb211f8e"
R330=W/"prior330/docs/benchmark/dot-task-traffic-reconstruction/results"
TEXTS=[]; METRICS={}; CAPS={}; VIEWS={}; CAPROWS=[]; TRACES=[]
def note(key,text):
    assert key not in METRICS
    METRICS[key]={"bytes":len(text.encode()),"sha256":h.sha(text.encode())}
    TEXTS.append({"id":key,"text":text})
    return key
def load_tasks(p,d):
    return {t["id"]:t for t in h.load(p/f"scripts/agent-tasks/{d}/tasks.json")}
def page(text,start=0):
    buf=text.encode()
    while start<len(buf) and (buf[start]&0xc0)==0x80:raise ValueError("nonboundary start")
    chunk=buf[start:start+6000]
    return chunk.decode("utf-8",errors="ignore")
def marker_set(raw):
    # Public TAP literal name and YAML detail fragments. Presence != understanding or semantic fidelity.
    names=[];failnames=[];details=[];diag=False
    for l in raw.splitlines():
        s=l.strip()
        m=re.match(r"^(not ok|ok)\s+\d+\s*-\s*(.+)$",s)
        if m:
            name=re.sub(r"\s+#\s+(?:SKIP|TODO).*$","",m[2],flags=re.I)
            names.append(name)
            if m[1]=="not ok":failnames.append(name)
        if s=="---":diag=True;continue
        if s=="...":diag=False;continue
        if diag and s and not s.startswith("duration_ms:"):
            details.append(s)
    return {"names":list(dict.fromkeys(names)),"failure_names":list(dict.fromkeys(failnames)),"diagnostic_lines":list(dict.fromkeys(details))}
def visible(markers,text):
    # Literal substring (not semantic test). Distinct strings, not occurrence proof.
    return {k:sum(x in text for x in xs) for k,xs in markers.items()}
def normalize(v):return v["shown"].replace(v["receipt"],"<receipt>") if v["receipt"] else v["shown"]
def recovery(c,v,mode,job):
    raw=c["raw"];body=page(v["shown"]);rec=c["record"]
    if mode=="none" or (v["shown"]==raw and body==raw):return [],"none"
    if v["shown"]==raw:
        offset=len(body.encode());route="shown-pagination"
    else:
        offset=0;route="native-full" if v.get("native_full_verified") else "generic-original"
    buf=raw.encode();items=[]
    while offset<len(buf):
        b=page(raw,offset);end=offset+len(b.encode());assert end>offset
        # Synthetic common broker envelope; not historical or actual provider traffic.
        request={"action":"output","job":job,"view":route,"offset":offset}
        if route=="native-full":request["receipt"]=v["receipt"]
        reply=f"{job} raw recovery | via {route} | bytes {offset}–{end} of {len(buf)} | next_offset {end if end<len(buf) else 'none'}\n"+b
        items.append((h.compact(request),reply))
        offset=end
    return items,route
def register(cid,cap,argv,job,artifact):
    h.capture_identity(cap);assert cap["record"]["valid"]
    CAPS[cid]=cap
    raw=cap["raw"];r=cap["record"];marks=marker_set(raw)
    assert marks["names"] and (not r["counts"]["failed"] or marks["failure_names"]),(cid,"missing TAP statuses")
    for a in ARMS:
        new=render(raw.encode(),r,argv,a)
        if a in cap["views"]:
            old=cap["views"][a]
            assert normalize(new)==normalize(old) and bool(new["receipt"])==bool(old["receipt"]) and new["native_full_verified"]==old["native_full_verified"]
            v=old # preserve literal historical receipt where it exists
        else:v=new
        VIEWS[cid,a]=v
        p=page(v["shown"]);counts=visible(marks,p);fullcounts=visible(marks,v["shown"])
        missing={k:len(marks[k])-counts[k] for k in marks}
        assert all(x>=0 for x in missing.values())
        if a.startswith("lean") and v["transformed"]:assert v["native_full_verified"] and v["native_full_sha256"]==r["sha256"]
        if a=="rtk" and v["receipt"]:assert v["native_full_verified"]
        k=cid+"|"+a
        row={"capture":cid,"arm":a,"artifact":artifact,"job":job,"raw_sha256":r["sha256"],"shown_normalized_sha256":h.sha(normalize(v).encode()),"exit":r["exit"],"failure_count":r["counts"]["failed"],"transformed":v["transformed"],"receipt":bool(v["receipt"]),"native_full_verified":v["native_full_verified"],"raw_bytes":r["bytes"],"shown_bytes":v["shown_bytes"],"markers":{x:len(y) for x,y in marks.items()},"missing":missing,"full_view_missing":{x:len(marks[x])-fullcounts[x] for x in marks},"body_key":note(k+"|body",p),"frame_key":note(k+"|frame",h.frame({"record":r,"views":{a:v}},a,job))}
        items,route=recovery(cap,v,"all",job)
        row["recovery_route"]=route;row["recovery_keys"]=[]
        for i,(q,msg) in enumerate(items):
            row["recovery_keys"].append([note(k+f"|q{i}",q),note(k+f"|r{i}",msg)])
        row["observed_view"]=a in cap["views"]
        CAPROWS.append(row)
def collect():
    t325=load_tasks(h.P325,"dot-native-matched")["lean-json-reference"]
    for a in h.load(h.R325/"audit-summary.json")["manifest"]:
        if a["mode"] not in ("offline","public"):continue
        z=h.get_zip(a)
        if a["mode"]=="offline":
            q=z["qualification.json"];assert q["head"]==a["head"] and int(q["run"])==a["run"] and q["qualified"]
            register("325/initial",z["baseline.json"],t325["regression"],"baseline",a["id"])
        else:
            p=z["public.json"];assert p["arm"]==a["arm"] and p["head"]==a["head"] and int(p["run"])==a["run"]
            register("325/"+a["arm"]+"/test1",p["capture"],t325["regression"],"test1",a["id"])
    t326=load_tasks(h.P326,"dot-initial-context")
    for a in h.load(h.R326/"artifact-manifest.json"):
        if a["mode"] not in ("offline","public"):continue
        z=h.get_zip(a);t=a["task_id"]
        if a["mode"]=="offline":
            q=z["qualification.json"];assert q["qualified"] and q["head"]==a["head"] and int(q["run"])==a["run"] and q["task_id"]==t
            for job in ("preflight","repro"):register("326/"+t+"/"+job,z[job+".json"],t326[t][job],job,a["id"])
        else:
            p=z["public.json"];assert p["arm"]==a["arm"] and p["head"]==a["head"] and int(p["run"])==a["run"] and p["task_id"]==t
            job="test"+str(a["ordinal"]);register("326/"+t+"/"+a["arm"]+"/"+job,p["capture"],t326[t]["regression"],job,a["id"])
    assert len(CAPS)==17 and len(CAPROWS)==68
def trace325():
    prior=h.load(R330/"results.json");cp=h.load(h.R325/"checkpoint.json")
    for arm,s in cp["slots"].items():
        slot=s["slot"];m=next(x for x in prior["tasks"] if x["slot"]==slot)
        rows=[r for r in prior["rows"] if r["slot"]==slot]
        invariant={actor:sum(r["proxy_tokens"] for r in rows if r["actor"]==actor and r["tier"]=="full_hash_verified_response" and r["category"]!="test") for actor in ("solver","reviewer")}
        invariant_b={actor:sum(r["bytes"] for r in rows if r["actor"]==actor and r["tier"]=="full_hash_verified_response" and r["category"]!="test") for actor in ("solver","reviewer")}
        exp=[("solver","325/initial","body")]
        for l in s["ledger"]:
            if l["action"]=="test":exp.append(("solver","325/"+arm+"/"+l["job"],"frame"))
        if s.get("review"):exp.append(("reviewer","325/"+arm+"/test1","body"))
        original_prompt_components=sum(r["bytes"] for r in rows if r["tier"]=="capture_backed_prompt_component")
        unknown=m["initial_prompt_bytes"]+m["reviewer_prompt_bytes"]-original_prompt_components
        assert unknown>0
        assert not any(l["action"] in ("output","recall","replay") for l in s["ledger"])
        TRACES.append({"study":"325","slot":slot,"source_arm":arm,"historical_fix":m["fix"],"exposures":exp,"invariant_tokens":invariant,"invariant_bytes":invariant_b,"historical_unknown_prompt_bytes":unknown,"historical_measured_bytes":m["total_measured_bytes"],"review_reads":sum(l["action"]=="read" and l["agent"]=="reviewer" for l in s["ledger"]),"solver_output_budget":4,"reviewer_output_budget":4-sum(l["action"]=="read" and l["agent"]=="reviewer" for l in s["ledger"])})
def trace326():
    with (h.R326/"metrics.csv").open() as f:
        for m in csv.DictReader(f):
            t=m["task_id"];a=m["arm"];slot=m["slot"];prefix="326/"+t
            n=int(m["solver_tests"]);assert n in (1,2) and m["external_pass"]=="true"
            exp=[("solver",prefix+"/"+j,"body") for j in ("preflight","repro")]
            exp.extend(("solver",prefix+"/"+a+"/test"+str(i),"frame") for i in range(1,n+1))
            exp.append(("reviewer",prefix+"/"+a+"/test"+str(n),"body"))
            assert not any(int(m[k]) for k in ("solver_extra_outputs","reviewer_extra_outputs","solver_recalls","reviewer_recalls"))
            unknown=int(m["measured_input_bytes"])-sum(int(m[k]) for k in ("initial_body_first_page_bytes","test_result_response_bytes","review_test_body_first_page_bytes"))
            TRACES.append({"study":"326","slot":slot,"source_arm":a,"historical_fix":True,"exposures":exp,"invariant_tokens":None,"invariant_bytes":None,"historical_unknown_bytes":unknown,"historical_measured_bytes":int(m["measured_input_bytes"]),"review_reads":int(m["reviewer_reads"]),"solver_output_budget":4,"reviewer_output_budget":4-int(m["reviewer_reads"])})
def main():
    for p,pin in ((h.P325,h.PIN325),(h.P326,h.PIN326),(h.P327,h.PIN327),(W/"prior330",PIN330)):h.checkpin(p,pin)
    subprocess.run(["sha256sum","-c",str(R330/"SHA256SUMS")],cwd=W/"prior330",check=True)
    collect();trace325();trace326()
    assert len(TRACES)==12 and sum(t["historical_fix"] for t in TRACES)==11
    proc=subprocess.run(["node",str(ROOT/"tokenize.cjs")],input=h.encode(h.compact(TEXTS)),capture_output=True,check=True,timeout=120)
    counts=json.loads(proc.stdout);assert len(counts)==len(METRICS)
    for x in counts:
        m=METRICS[x["id"]];assert m["sha256"]==x["sha256"] and m["bytes"]==x["bytes"]
        m["tokens"]=x["tokens"]
    # Attach only sanitized counts; no capture texts, label names, prompt or transcript.
    capindex={}
    for row in CAPROWS:
        for k in ("body","frame"):
            v=METRICS[row.pop(k+"_key")];row[k+"_tokens"]=v["tokens"];row[k+"_bytes"]=v["bytes"]
        ks=row.pop("recovery_keys")
        row["recovery_request_tokens"]=sum(METRICS[x[0]]["tokens"] for x in ks)
        row["recovery_response_tokens"]=sum(METRICS[x[1]]["tokens"] for x in ks)
        row["recovery_response_bytes"]=sum(METRICS[x[1]]["bytes"] for x in ks)
        row["recovery_calls"]=len(ks);capindex[row["capture"],row["arm"]]=row
    policies=("none","failure_literals","all_test_identities","full_raw")
    for trace in TRACES:
        trace["arms"]={}
        for arm in ARMS:
            armout={}
            for policy in policies:
                out={"solver_tokens":0,"reviewer_tokens":0,"solver_recovery_tokens":0,"reviewer_recovery_tokens":0,"solver_recovery_calls":0,"reviewer_recovery_calls":0,"recovery_request_tokens":0,"literal_failure_name_omissions":0,"literal_diagnostic_line_omissions":0,"literal_test_name_omissions":0}
                if trace["invariant_tokens"]:
                    for actor in ("solver","reviewer"):out[actor+"_tokens"]=trace["invariant_tokens"][actor]
                for actor,cid,kind in trace["exposures"]:
                    row=capindex[cid,arm];m=row["missing"];out[actor+"_tokens"]+=row[kind+"_tokens"]
                    out["literal_test_name_omissions"]+=m["names"];out["literal_failure_name_omissions"]+=m["failure_names"];out["literal_diagnostic_line_omissions"]+=m["diagnostic_lines"]
                    failmissing=bool(m["failure_names"] or (row["failure_count"] and m["diagnostic_lines"]))
                    needed=policy=="full_raw" or (policy=="failure_literals" and failmissing) or (policy=="all_test_identities" and (failmissing or m["names"]))
                    if needed:
                        out[actor+"_recovery_tokens"]+=row["recovery_response_tokens"];out[actor+"_recovery_calls"]+=row["recovery_calls"];out["recovery_request_tokens"]+=row["recovery_request_tokens"]
                out["known_initial_tokens"]=out["solver_tokens"]+out["reviewer_tokens"]
                out["conditional_total_response_tokens"]=out["known_initial_tokens"]+out["solver_recovery_tokens"]+out["reviewer_recovery_tokens"]
                out["conditional_total_with_recovery_requests"]=out["conditional_total_response_tokens"]+out["recovery_request_tokens"]
                out["within_original_output_budget"]=all(out[a+"_recovery_calls"]<=trace[a+"_output_budget"] for a in ("solver","reviewer"))
                armout[policy]=out
            trace["arms"][arm]=armout
    groups={"325_success":[t for t in TRACES if t["study"]=="325" and t["historical_fix"]],"325_failed":[t for t in TRACES if t["study"]=="325" and not t["historical_fix"]],"326_R04":[t for t in TRACES if t["slot"].startswith("R04")],"326_R05":[t for t in TRACES if t["slot"].startswith("R05")]}
    summary={}
    for group,ts in groups.items():
        summary[group]={"n":len(ts),"historical_fixes":sum(x["historical_fix"] for x in ts),"arms":{}}
        for a in ARMS:
            summary[group]["arms"][a]={}
            for p in policies:
                rr=[t["arms"][a][p] for t in ts]
                summary[group]["arms"][a][p]={k:sum(r[k] for r in rr) for k in ("solver_tokens","reviewer_tokens","known_initial_tokens","solver_recovery_tokens","reviewer_recovery_tokens","recovery_request_tokens","conditional_total_response_tokens","conditional_total_with_recovery_requests","solver_recovery_calls","reviewer_recovery_calls","literal_failure_name_omissions","literal_diagnostic_line_omissions","literal_test_name_omissions")}
                summary[group]["arms"][a][p]["within_budget_traces"]=sum(r["within_original_output_budget"] for r in rr)
    # Cross-check historical recorded source-arm known portion for #325.
    past=h.load(R330/"results.json")
    for t in TRACES:
        rows=[r for r in past["rows"] if r["slot"]==t["slot"]]
        source=t["arms"][t["source_arm"]]["none"]["known_initial_tokens"]
        if t["study"]=="325":
            expected=sum(r["proxy_tokens"] for r in rows if r["tier"] in ("full_hash_verified_response","capture_backed_prompt_component"))
            assert source==expected,(t["slot"],source,expected)
        else:
            expected=sum(r["proxy_tokens"] for r in rows if r["tier"] in ("capture_backed_prompt_component","capture_backed_framed_test","capture_original_not_delivered"))
            assert source==expected,(t["slot"],source,expected)
    result={"summary":summary,"schema":"fixed-task-observation-counterfactual-v1","source_heads":[h.PIN325,h.PIN326,h.PIN327,PIN330],"native_tokens":None,"native_bill":None,"external_inference_calls":0,"new_agent_attempts":0,"capture_rows":CAPROWS,"traces":TRACES}
    out=Path("fixed-task-replay-output");out.mkdir(exist_ok=True)
    (out/"results.json").write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
    # Small per-row logs for connector verification; exact counts also published as artifact.
    for row in CAPROWS:print("CAP "+h.compact(row),flush=True)
    for row in TRACES:print("TRACE "+h.compact(row),flush=True)
    for group,row in summary.items():print("SUMMARY "+group+" "+h.compact(row),flush=True)
    print("FIXED TASK REPLAY COMPLETE 17 captures, 68 views, 12 traces, 11 historical fixes, zero inference",flush=True)
if __name__=="__main__":main()
