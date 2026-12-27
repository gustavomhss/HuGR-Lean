"""Verify sealed counts against original immutable artifact and a fresh offline replay."""
import json,os,sys,csv
from pathlib import Path
W=Path(os.environ["GITHUB_WORKSPACE"])
sys.path.insert(0,str(W/"prior330/scripts/agent-tasks/dot-task-traffic-reconstruction"))
from reconstruct import get_zip
D=W/"docs/benchmark/dot-fixed-task-replay/results"
stored=json.loads((D/"results.json").read_text());fresh=json.loads(Path("fixed-task-replay-output/results.json").read_text())
origin=get_zip(json.loads((D/"artifact-provenance.json").read_text()))["results.json"]
assert origin==stored
assert stored["new_agent_attempts"]==stored["external_inference_calls"]==0 and stored["native_tokens"] is None and stored["native_bill"] is None
a={(r["capture"],r["arm"]):r for r in stored["capture_rows"]};b={(r["capture"],r["arm"]):r for r in fresh["capture_rows"]}
assert len(a)==len(b)==68 and set(a)==set(b)
for k,x in a.items():
    y=b[k]
    for f in x:
        # Literal freshly issued receipt IDs can change BPE counts. All other capture evidence is stable.
        if not x["observed_view"] and x["receipt"] and f in ("body_tokens","frame_tokens","recovery_request_tokens"):continue
        assert x[f]==y[f],(k,f)
assert len(stored["traces"])==len(fresh["traces"])==12 and sum(t["historical_fix"] for t in stored["traces"])==11
for t,u in zip(stored["traces"],fresh["traces"]):
    assert {k:v for k,v in t.items() if k!="arms"}=={k:v for k,v in u.items() if k!="arms"}
    for arm,policies in t["arms"].items():
        for p,o in policies.items():
            calc={k:0 for k in o if k!="within_original_output_budget"}
            if t["invariant_tokens"]:
                for actor,n in t["invariant_tokens"].items():calc[actor+"_tokens"]=n
            for actor,cid,kind in t["exposures"]:
                c=a[cid,arm];m=c["missing"]
                calc[actor+"_tokens"]+=c[kind+"_tokens"]
                calc["literal_test_name_omissions"]+=m["names"];calc["literal_failure_name_omissions"]+=m["failure_names"];calc["literal_diagnostic_line_omissions"]+=m["diagnostic_lines"]
                needs=(p=="full_raw" or (p in ("failure_literals","all_test_identities") and (m["failure_names"] or (c["failure_count"] and m["diagnostic_lines"]))) or (p=="all_test_identities" and m["names"]))
                if needs:
                    calc[actor+"_recovery_tokens"]+=c["recovery_response_tokens"];calc[actor+"_recovery_calls"]+=c["recovery_calls"];calc["recovery_request_tokens"]+=c["recovery_request_tokens"]
            calc["known_initial_tokens"]=calc["solver_tokens"]+calc["reviewer_tokens"]
            calc["conditional_total_response_tokens"]=calc["known_initial_tokens"]+calc["solver_recovery_tokens"]+calc["reviewer_recovery_tokens"]
            calc["conditional_total_with_recovery_requests"]=calc["conditional_total_response_tokens"]+calc["recovery_request_tokens"]
            calc["within_original_output_budget"]=all(calc[actor+"_recovery_calls"]<=t[actor+"_output_budget"] for actor in ("solver","reviewer"))
            assert calc==o,(t["slot"],arm,p)
groups={"325_success":[t for t in stored["traces"] if t["study"]=="325" and t["historical_fix"]],"325_failed":[t for t in stored["traces"] if t["study"]=="325" and not t["historical_fix"]],"326_R04":[t for t in stored["traces"] if t["slot"].startswith("R04")],"326_R05":[t for t in stored["traces"] if t["slot"].startswith("R05")]}
for group,s in stored["summary"].items():
    ts=groups[group]
    assert s["n"]==len(ts) and s["historical_fixes"]==sum(t["historical_fix"] for t in ts)
    for arm,ps in s["arms"].items():
        for p,o in ps.items():
            rr=[t["arms"][arm][p] for t in ts]
            for k,v in o.items():
                assert v==sum(x["within_original_output_budget" if k=="within_budget_traces" else k] for x in rr),(group,arm,p,k)
with (D/"trace-metrics.csv").open() as f:rows=list(csv.DictReader(f))
assert len(rows)==12*4*4
for row in rows:
    t=next(t for t in stored["traces"] if t["slot"]==row["slot"])
    assert row["study"]==t["study"] and row["source_arm"]==t["source_arm"] and row["historical_fix"]==str(t["historical_fix"]).lower()
    values=t["arms"][row["replay_arm"]][row["policy"]]
    for k,v in values.items():assert row[k]==str(v).lower(),(row["slot"],k)
print("SEALED FIXED TASK REPLAY VERIFIED: immutable artifact equality; fresh 68 matched views; 12 historical traces; 192 trace/policy rows and summary; zero agent/model calls.")
