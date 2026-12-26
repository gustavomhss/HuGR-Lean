"""Read-only checkpoint/complete audit. No model transport, no credential except GitHub read token.
Use original frozen analysis, compare immutable aggregate metrics and export sanitized derivatives.
"""
import base64,csv,hashlib,io,json,os,statistics,zipfile
from collections import Counter,defaultdict
from pathlib import Path
import infra as i
import analyze as a
G=i.G
REQ="docs/benchmark/conversation/audit-request.json"
OWN={"scripts/agent-tasks/conversation/audit.py",REQ,".github/workflows/lean-conversation-qualification-audit.yml"}
DEST=i.STATE/"audit"
MEASURES=("submitted","strict","any_json","fact_match","fact_grounded","grounded")
PLACEMENTS=("first","second","isolated")
def sha(raw):return hashlib.sha256(raw).hexdigest()
def pct(n,d):return "n/a" if not d else f"{100*n/d:.1f}%"
def pp(v):return "n/a" if v is None else f"{100*v:+.1f}"
def number(v):return "n/a" if v is None else f"{v:,.0f}"
def group(pp):
    return a.summary(pp)
def read_report(run,expected):
    r=i.api("actions/runs/"+str(run));G(r["status"]=="completed" and r["run_attempt"]==1,"prior aggregate run not completed")
    m=i.stable_inventory(run)[i.name("report",run)]
    G(m["id"]==expected["artifact"] and m["digest"]==expected["sha256"],"pinned aggregate metadata mismatch")
    raw=i.wait_read(lambda t:i.gh_read(f"actions/artifacts/{m['id']}/zip",t))
    G("sha256:"+sha(raw)==m["digest"],"aggregate ZIP hash mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        G(sorted(z.namelist())==["report.json","report.md"] and z.getinfo("report.json").file_size<24*1024*1024,"invalid report archive")
        return json.loads(z.read("report.json"))
def check_request(r):
    G(set(r)=={"study","mode","collection_head","checkpoint","starts","outcomes","recorded","reports","aggregate_run","auxiliary"},"audit request fields")
    G(r["study"]==i.STUDY and r["mode"] in ("partial","final") and r["aggregate_run"] in [int(x) for x in r["reports"]],"audit mode or study")
    G(not os.getenv("OPENROUTER_API_KEY"),"unexpected inference key")
    G(os.environ["GITHUB_REPOSITORY"]==i.REPO and os.environ["GITHUB_REF"]=="refs/heads/"+i.BRANCH and os.environ["GITHUB_ACTOR"]==i.ACTOR and os.environ["GITHUB_RUN_ATTEMPT"]=="1","audit caller")
    i.git("merge-base","--is-ancestor",r["collection_head"],"HEAD")
    G(set(i.git("diff","--name-only",r["collection_head"],"HEAD").splitlines())==OWN,"unexpected audit tree drift")
    G(i.git("-C","reference","rev-parse","HEAD")==i.REFERENCE,"reference drift")
def csvfile(name,rows):
    a.csvfile(DEST/name,rows)
def full_token(p):
    return p["total_tokens_sum"] if p["total_tokens_known"]>0 and p["total_tokens_unknown"]==0 else None
def paired_delta(values,metric):
    d=[]
    for v in values:
        b,c=v["B"][metric],v["C"][metric]
        if type(b)==type(c)==bool:d.append(int(c)-int(b))
    return len(d),statistics.mean(d) if d else None,sum(x==1 for x in d),sum(x==-1 for x in d)
def main():
    req=i.read(REQ);check_request(req);i.initial_qualification();i.campaign.ref.frozen.verify(i.PACK)
    past={int(run):read_report(int(run),pin) for run,pin in req["reports"].items()}
    orig=past[req["aggregate_run"]]
    G(orig["checkpoint"]==req["checkpoint"],"pinned checkpoint mismatch")
    # Same exact calculation as live aggregate, but now on a new secretless runner.
    a.run(export=True);res=i.read(a.OUT/"report.json")
    for k in ("study","prep","reference","schedule","manifest","checkpoint","next","fake_checkpoint","fake_next","ledger","phases","groups","matched","contrasts","relative_to_A","transitions"):
        G(res[k]==orig[k],"recomputed aggregate drift "+k)
    slots=res["ledger"];ph=res["phases"];waves=res["waves"]
    starts=sum(x["start"] for x in slots);outcomes=sum(x["outcome"] for x in slots);recorded=sum(x["recorded"] for x in ph)
    started_ids={r["slot"] for r in slots if r["start"]};pending=[r for r in slots if not r["start"]]
    G(len(slots)==len({r["slot"] for r in slots})==128 and len(ph)==len({(p["slot"],p["phase"]) for p in ph})==192,"invalid scheduled ledger")
    G((starts,outcomes,recorded)==(req["starts"],req["outcomes"],req["recorded"]) and res["checkpoint"]==req["checkpoint"],"unexpected checkpoint counts")
    G(req["mode"]=="partial" or (starts==128 and res["next"] is None),"incomplete final")
    G(sum(x["starts"] for x in waves if x["mode"]=="scored")==starts and sum(x["outcomes"] for x in waves if x["mode"]=="scored")==outcomes,"wave totals mismatch")
    DEST.mkdir(parents=True,exist_ok=True)
    for name in ("slots","phases","groups","matched","contrasts","relative-to-A","transitions"):
        (DEST/(name+".csv")).write_bytes((a.OUT/(name+".csv")).read_bytes())
    (DEST/"observed-report.md").write_bytes((a.OUT/"report.md").read_bytes())
    # No raw content, only artifact identities, expiry and metric CSVs. Original #311 pack identity only.
    artifacts=[]
    for w in waves:
        for v in w["artifacts"]:
            artifacts.append({"scope":w["mode"],"run":w["run"],"name":v["name"],"artifact_id":v["id"],"digest":v["digest"],"expires_at":v["expires_at"]})
    q=i.stable_inventory(i.QUAL_RUN)["conversation-offline"];artifacts.append({"scope":"qualification","run":i.QUAL_RUN,"name":q["name"],"artifact_id":q["id"],"digest":q["digest"],"expires_at":q["expires_at"]})
    controls={w["control"] for w in waves if w["mode"] in ("fake","scored","diagnostic")}
    for c in controls:
        for r in i.match_runs(c,i.OFFLINE):
            if r["conclusion"]=="success":
                q=i.stable_inventory(r["id"])["conversation-offline"];artifacts.append({"scope":"qualification","run":r["id"],"name":q["name"],"artifact_id":q["id"],"digest":q["digest"],"expires_at":q["expires_at"]})
    pack=i.api("actions/artifacts/17800352292");G(pack["digest"]=="sha256:84d5cda6a9491408fc25880263b5abb8d45d09939c376602c4a041911a946a8e","pack hash drift")
    artifacts.append({"scope":"frozen-input","run":51665289906,"name":pack["name"],"artifact_id":pack["id"],"digest":pack["digest"],"expires_at":pack["expires_at"]})
    # Supplemental #313 evidence, separately identified and checksum-verified.
    for pin in req["auxiliary"]:
        run=pin["run"];m=i.stable_inventory(run)[pin["name"]]
        G(m["id"]==pin["artifact"] and m["digest"]==pin["sha256"],"supplemental artifact metadata drift")
        raw=i.wait_read(lambda t:i.gh_read(f"actions/artifacts/{m['id']}/zip",t))
        G("sha256:"+sha(raw)==m["digest"],"supplemental ZIP hash mismatch")
        artifacts.append({"scope":pin["scope"],"run":run,"name":m["name"],"artifact_id":m["id"],"digest":m["digest"],"expires_at":m["expires_at"]})
    G(len({x["artifact_id"] for x in artifacts})==len(artifacts),"manifest duplicate")
    csvfile("artifact-manifest.csv",sorted(artifacts,key=lambda x:(x["scope"],x["run"],x["name"])))
    pending_fields=["slot","task","order","arm","repetition","position","status"]
    with (DEST/"pending.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=pending_fields,lineterminator="\n");w.writeheader();w.writerows({k:r[k] for k in pending_fields} for r in slots if not r["start"])
    # A comparison failure is not automatically a factual-value error. Preserve
    # the judge's schema/ exactness flags, textual channel, and grounding only.
    bad_fields=["slot","task","order","arm","repetition","phase","question","placement","channel","shape","exact","fact_match","fact_grounded","grounded","text_json_valid","public_text_classified","finish"]
    bad=[{k:p[k] for k in bad_fields} for p in ph if p["recorded"] and p["fact_match"] is False]
    with (DEST/"fact-mismatches.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=bad_fields,lineterminator="\n");w.writeheader();w.writerows(bad)

    # Same question, same sequence & phase, same repetition: direct paired C vs B.
    by=defaultdict(dict)
    for r in ph:
        by[(r["task"],r["order"],r["repetition"],r["question"],r["phase"])][r["arm"]]=r
    bc_rows=[]
    for (task,order,rep,question,phase),v in by.items():
        G(set(v)==set("ABCD"),"missing arm in scheduled comparison")
        for m in MEASURES:
            b,c=v["B"][m],v["C"][m]
            bc_rows.append({"task":task,"order":order,"repetition":rep,"question":question,"phase":phase,"placement":v["B"]["placement"],"metric":m,"B":b,"C":c,"C_minus_B":int(c)-int(b) if type(b)==type(c)==bool else None})
    csvfile("B-C-pairs.csv",bc_rows)
    # Cost paired by full conversation, not by isolated phase denominators.
    byslot=defaultdict(dict)
    for r in slots:byslot[(r["task"],r["order"],r["repetition"])][r["arm"]]=r
    phslot=defaultdict(list)
    for p in ph:phslot[p["slot"]].append(p)
    costpairs=[]
    for (task,order,rep),v in byslot.items():
        b,c=v["B"],v["C"]
        def tokens(r):
            s=phslot[r["slot"]]
            return sum(x["total_tokens_sum"] or 0 for x in s) if r["outcome"] and all(x["recorded"] for x in s) and all(full_token(x) is not None for x in s) else None
        bt,ct=tokens(b),tokens(c)
        costpairs.append({"task":task,"order":order,"repetition":rep,"B_tokens":bt,"C_tokens":ct,"C_minus_B_tokens":ct-bt if bt is not None and ct is not None else None,
          "B_strict_complete":b["strict_complete"] if b["outcome"] else None,"C_strict_complete":c["strict_complete"] if c["outcome"] else None,
          "B_elapsed_ms":b["elapsed_ms"],"C_elapsed_ms":c["elapsed_ms"]})
    csvfile("B-C-conversation-cost.csv",costpairs)
    # All scheduled denominators, observed results and explicit partial/final scope.
    title="INTERIM checkpoint audit (not a final conclusion)" if req["mode"]=="partial" else "Final campaign audit"
    md=["# "+title,"",f"128 scheduled conversations, 192 scheduled phases. Starts {starts}; outcomes {outcomes}; recorded phases {recorded}; unobserved within started conversations {sum(p['slot'] in started_ids and not p['recorded'] for p in ph)}; untouched {len(pending)} with {sum(len(x['order']) for x in pending)} phases. Checkpoint `{res['checkpoint']}`; next `{res['next']}`.",
      "Frozen source, pack, schedule, stable entire artifact chain and pinned aggregate ZIP hashes independently verified; all analyzed metric records equal the latest aggregate. Fake and one unforced diagnostic excluded. No inference.","",
      "|Arm|Started/32|Strict conversations|Grounded JSON conversations|Grounded factual conversations|Recorded/48 phases|Evidence|Tool submitted|Strict|Any JSON|Fact grounded|Wrong channel JSON|Grounded/no submission|Factual wrong|Unclassified prose|Empty|",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    gs={}
    for g in "ABCD":
        p=[x for x in ph if x["arm"]==g];r=[x for x in slots if x["arm"]==g];v=group(p);gs[g]=v
        md.append(f"|{g}|{sum(x['start'] for x in r)}/32|{sum(x['strict_complete'] for x in r)}|{sum(x['any_json_complete'] for x in r)}|{sum(x['fact_grounded_complete'] for x in r)}|{v['recorded']}/48|{v['grounded_yes']}|{v['submitted_yes']}|{v['strict_yes']}|{v['any_json_yes']}|{v['fact_grounded_yes']}|{v['grounded_json_wrong_channel']}|{v['evidence_without_submission']}|{v['factual_wrong']}|{v['unclassified_text']}|{v['empty']}|")
    md+=["","## Channel and placement","","|Protocol|Position|Recorded/16|Submitted|Strict|Any JSON|Grounded factual|Missing submission with evidence|Channels|","|---|---|---:|---:|---:|---:|---:|---:|---|"]
    for g in "ABCD":
        for placement in PLACEMENTS:
            v=group([x for x in ph if x["arm"]==g and x["placement"]==placement])
            md.append(f"|{g}|{placement}|{v['recorded']}/16|{v['submitted_yes']}|{v['strict_yes']}|{v['any_json_yes']}|{v['fact_grounded_yes']}|{v['evidence_without_submission']}|{', '.join(k+':'+str(n) for k,n in sorted(v['channels'].items()))}|")
    md+=["","## X versus Y in XY, YX and isolated runs","",
         "The same question is compared against itself, within task/arm/repetition. First in XY = X; first in YX = Y. This is a position/history effect, not position separated from prior evidence. Missing responses excluded only from known paired denominators. A false criterion on an observed phase is a known failure, not unobserved.","",
      "|Scenario|Question|Arm|First valid submissions/observed|Second|Isolated|Second−first paired n, pp|Second−isolated n, pp|","|---|---|---|---:|---:|---:|---:|---:|"]
    for task in ("coverage","large"):
        for q in "XY":
            for g in "ABCD":
                vals=[]
                for p in PLACEMENTS:
                    v=group([x for x in ph if x["task"]==task and x["question"]==q and x["arm"]==g and x["placement"]==p])
                    vals.append(f"{v['submitted_yes']}/{v['recorded']}")
                t=next(x for x in res["contrasts"] if x["task"]==task and x["question"]==q and x["arm"]==g and x["metric"]=="submitted")
                md.append(f"|{task}|{q}|{g}|{'|'.join(vals)}|{t['second_minus_first_n']}, {pp(t['second_minus_first_mean'])}|{t['second_minus_isolated_n']}, {pp(t['second_minus_isolated_mean'])}|")
    md+=["","## Direct paired treatment C vs B","",
        "Matched by scenario, order, question, position and repetition. Positive means C more often succeeded; no inferential significance. Both treatments change instructions, C bundles format and contract, not serialization alone.","",
        "|Scenario|Position|Metric|Pairs known|C−B pp|C-only successes|B-only successes|","|---|---|---|---:|---:|---:|---:|"]
    for task in ("all","coverage","large"):
        for place in ("all",*PLACEMENTS):
            values=[v for k,v in by.items() if (task=="all" or k[0]==task) and (place=="all" or v["B"]["placement"]==place)]
            for metric in ("submitted","strict","any_json","fact_grounded"):
                n,d,win,loss=paired_delta(values,metric)
                md.append(f"|{task}|{place}|{metric}|{n}|{pp(d)}|{win}|{loss}|")
    md+=["","## Two-question transitions","","|Scenario|Arm|Order|Both known|Both submitted|First only|Second only|Neither|Strict both|","|---|---|---|---:|---:|---:|---:|---:|---:|"]
    for task in ("coverage","large"):
        for g in "ABCD":
            for order in ("XY","YX"):
                tt=[x for x in res["transitions"] if x["task"]==task and x["arm"]==g and x["order"]==order and type(x["first_submitted"])==type(x["second_submitted"])==bool]
                counts=Counter((x["first_submitted"],x["second_submitted"]) for x in tt)
                md.append(f"|{task}|{g}|{order}|{len(tt)}|{counts[(True,True)]}|{counts[(True,False)]}|{counts[(False,True)]}|{counts[(False,False)]}|{sum(x['first_strict'] is True and x['second_strict'] is True for x in tt)}|")
    md+=["","## Cost and tool/process telemetry","","|Arm|Generations|Input tokens|Output tokens|Total known|Usage unknown calls|Reported USD / unknown|Schema bytes|Message bytes|Tool errors|Median elapsed seconds|Provider seconds|Pacing seconds|","|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for g in "ABCD":
        v=gs[g];rs=[r["elapsed_ms"] for r in slots if r["arm"]==g and r["outcome"] and type(r["elapsed_ms"]) in (int,float)]
        md.append(f"|{g}|{v['generations']}|{number(v['prompt_tokens_sum'])}|{number(v['completion_tokens_sum'])}|{number(v['total_tokens_sum'])}|{v['total_tokens_unknown']}|{v['cost_sum']} / {v['cost_unknown']}|{number(v['schema_bytes_sum'])}|{number(v['message_bytes_sum'])}|{v['tool_errors']}|{statistics.median(rs)/1000 if rs else None}|{(v['provider_ms_sum'] or 0)/1000:.1f}|{(v['pacing_ms_sum'] or 0)/1000:.1f}|")
    for task in ("all","coverage","large"):
        vals=[x["C_minus_B_tokens"] for x in costpairs if (task=="all" or x["task"]==task) and x["C_minus_B_tokens"] is not None]
        md.append(f"\nMatched full conversations, {task}: C−B mean tokens = {number(statistics.mean(vals) if vals else None)}, n={len(vals)}. Includes unsuccessful strict submissions, not conditioned on comparable success.")
    md+=["","Tool selection, valid-envelope counts, bytes, stop reasons and stage timing remain in the phase/group CSVs. Cached/reasoning counters are subsets of total, not additional tokens. Provider/pacing and different matrix widths confound elapsed time.","",
       "## Preserved failures and unknowns","","|Slot|Status|Phase|Recorded|Reason|Transport error|Last request evidence|Generations|Unknown usage|","|---|---|---:|---|---|---|---|---:|---:|"]
    for x in ph:
        if x["slot"] in started_ids and (not x["recorded"] or x["transport_error"]):
            md.append(f"|{x['slot']}|{x['status']}|{x['phase']}|{x['recorded']}|{x['reason']}|{x['transport_error']}|{x['last_request_evidence']}|{x['generations']}|{x['total_tokens_unknown']}|")
    md+=["","## Exact-comparison failures: value versus schema", "",
         "|Slot|Arm|Question/placement|Channel|Shape|Exact|Fact match|Grounded|JSON valid|Finish|","|---|---|---|---|---|---|---|---|---|---|"]
    for x in bad:
        md.append(f"|{x['slot']}|{x['arm']}|{x['question']}/{x['placement']}|{x['channel']}|{x['shape']}|{x['exact']}|{x['fact_match']}|{x['grounded']}|{x['text_json_valid']}|{x['finish']}|")
    md+=["",f"Recorded fact-comparison failures {len(bad)}; exact-schema wrong values {sum(x['shape'] is True and x['exact'] is False for x in bad)}; incompatible/unknown schema {sum(x['shape'] is not True for x in bad)}. Only correct-shape non-exact values establish value disagreement under the frozen comparator; no reconstruction of ambiguous or wrong-schema prose.", ""]
    md+=["","Scored conversation statuses: "+str(dict(Counter(x["status"] for x in slots)))+". Unclassified public text is not presumed incorrect or reconstructed. Channel scoring is preserved exactly; no new inference, judgment or change to protocol.",
         "Artifact manifest lists verified original IDs/digests/expiry. Metric-only CSVs can be versioned for durable review; the original frozen input archive and authorized journal ZIPs are needed to independently replay the audit. Do not archive or copy prior campaign journals. Raw provider responses, answer values and private reasoning are never exported.",""]
    (DEST/"audit-summary.md").write_text("\n".join(md),encoding="utf-8")
    files=sorted(p for p in DEST.iterdir() if p.is_file())
    (DEST/"SHA256SUMS").write_text("".join(f"{sha(p.read_bytes())}  {p.name}\n" for p in files))
    print("\n".join(md))
    print("AUDIT VERIFIED",req["mode"],starts,outcomes,recorded,res["checkpoint"],"NEXT",res["next"],"FILES",len(files))
if __name__=="__main__":main()
