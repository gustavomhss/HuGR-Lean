"""Read-only final hybrid audit. No inference, raw model content, or rescoring."""
import csv,hashlib,io,json,os,statistics,zipfile
from collections import Counter
from pathlib import Path
import infra as i
import analyze as a
G=i.G
REQ="docs/benchmark/hybrid/audit-request.json"
OWN={"scripts/agent-tasks/hybrid/audit.py",REQ,".github/workflows/lean-hybrid-qualification-audit.yml"}
DEST=i.STATE/"audit"
EXPORT=("slots","phases","groups","matched","contrasts","relative-to-A","transitions","factorial-blocks","factorial-summary","direct-pairs")
def sha(raw):return hashlib.sha256(raw).hexdigest()
def fmt(x):return "n/a" if x is None else f"{x:,.1f}"
def pp(x):return "n/a" if x is None else f"{100*x:+.1f}"
def read_report(run,pin):
    r=i.api(f"actions/runs/{run}");G(r["status"]=="completed" and r["run_attempt"]==1,"unfinished or repeated aggregate")
    m=i.stable_inventory(run)[i.name("report",run)]
    G(m["id"]==pin["artifact"] and m["digest"]==pin["sha256"],"aggregate pin mismatch")
    raw=i.wait_read(lambda t:i.gh_read(f"actions/artifacts/{m['id']}/zip",t))
    G("sha256:"+sha(raw)==m["digest"],"aggregate ZIP mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        G(sorted(z.namelist())==["report.json","report.md"] and z.getinfo("report.json").file_size<24*1024*1024,"unexpected archive")
        return json.loads(z.read("report.json"))
def check_request(r):
    G(set(r)=={"study","collection_head","checkpoint","starts","outcomes","recorded","aggregate_run","reports"},"request fields")
    G(r["study"]==i.STUDY and r["aggregate_run"] in [int(x) for x in r["reports"]],"study mismatch")
    G(not os.getenv("OPENROUTER_API_KEY"),"inference secret present")
    G(os.environ["GITHUB_REPOSITORY"]==i.REPO and os.environ["GITHUB_REF"]=="refs/heads/"+i.BRANCH and os.environ["GITHUB_ACTOR"]==i.ACTOR and os.environ["GITHUB_RUN_ATTEMPT"]=="1","audit caller")
    i.git("merge-base","--is-ancestor",r["collection_head"],"HEAD")
    G(set(i.git("diff","--name-only",r["collection_head"],"HEAD").splitlines())==OWN,"audit tree drift")
    G(i.git("-C","reference","rev-parse","HEAD")==i.REFERENCE,"reference drift")
def main():
    req=i.read(REQ);check_request(req);i.initial_qualification();i.campaign.ref.frozen.verify(i.PACK)
    past={int(run):read_report(int(run),pin) for run,pin in req["reports"].items()}
    orig=past[req["aggregate_run"]];G(orig["checkpoint"]==req["checkpoint"],"aggregate checkpoint")
    a.run(export=True);res=i.read(a.OUT/"report.json")
    for k in ("study","prep","reference","schedule","manifest","checkpoint","next","fake_checkpoint","fake_next","ledger","phases","groups","matched","contrasts","relative_to_A","transitions","factorial_blocks","factorial_summary","direct_pairs"):
        G(res[k]==orig[k],"independent audit metric drift: "+k)
    slots=res["ledger"];ph=res["phases"];waves=res["waves"];by={x["slot"]:x for x in slots}
    starts=sum(x["start"] for x in slots);outcomes=sum(x["outcome"] for x in slots);recorded=sum(x["recorded"] for x in ph)
    G(len(slots)==len(by)==256 and len(ph)==len({(p["slot"],p["phase"]) for p in ph})==384,"scheduled ledger identity")
    G((starts,outcomes,recorded)==(req["starts"],req["outcomes"],req["recorded"]) and starts==256 and res["next"] is None and res["checkpoint"]==req["checkpoint"],"not final accounted ledger")
    G(sum(x["starts"] for x in waves if x["mode"]=="scored")==starts and sum(x["outcomes"] for x in waves if x["mode"]=="scored")==outcomes,"wave counts")
    G({x["run"] for x in waves if x["mode"]=="scored"}==set(past),"aggregate report coverage")
    for run,report in past.items():
        G(all(report[k]==res[k] for k in ("study","prep","reference","schedule","manifest")),"prior report identity")
        for old in report["ledger"]:
            now=by[old["slot"]]
            if old["start"]:G(old["start_sha256"]==now["start_sha256"],"prior start changed")
            if old["outcome"]:G(old["outcome_sha256"]==now["outcome_sha256"],"prior outcome changed")
    DEST.mkdir(parents=True,exist_ok=True)
    for n in EXPORT:(DEST/(n+".csv")).write_bytes((a.OUT/(n+".csv")).read_bytes())
    (DEST/"observed-report.md").write_bytes((a.OUT/"report.md").read_bytes())
    artifacts=[]
    for w in waves:
        for v in w["artifacts"]:
            artifacts.append({"scope":w["mode"],"run":w["run"],"name":v["name"],"artifact_id":v["id"],"digest":v["digest"],"expires_at":v["expires_at"]})
    def add(scope,run,m):artifacts.append({"scope":scope,"run":run,"name":m["name"],"artifact_id":m["id"],"digest":m["digest"],"expires_at":m["expires_at"]})
    q=i.stable_inventory(i.QUAL_RUN)["hybrid-offline"];add("qualification",i.QUAL_RUN,q)
    for c in {w["control"] for w in waves}:
        for r in i.match_runs(c,i.OFFLINE):
            if r["conclusion"]=="success":add("qualification",r["id"],i.stable_inventory(r["id"])["hybrid-offline"])
    pack=i.api("actions/artifacts/17800352292");G(pack["digest"]=="sha256:84d5cda6a9491408fc25880263b5abb8d45d09939c376602c4a041911a946a8e","pack digest")
    add("frozen-input",51665289906,pack)
    G(len({x["artifact_id"] for x in artifacts})==len(artifacts),"duplicate artifact identity")
    G(all(any(x["artifact_id"]==pin["artifact"] and x["digest"]==pin["sha256"] for x in artifacts) for pin in req["reports"].values()),"aggregate absent from manifest")
    a.csvfile(DEST/"artifact-manifest.csv",sorted(artifacts,key=lambda x:(x["scope"],x["run"],x["name"])))
    bad=[x for x in ph if x["recorded"] and x["fact_match"] is False]
    unclassified=[x for x in ph if x["recorded"] and x["fact_match"] is None]
    fields=("slot","task","order","arm","repetition","phase","question","placement","channel","shape","exact","fact_match","fact_grounded","grounded","text_json_valid","public_text_classified","finish")
    with (DEST/"fact-mismatches.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields,lineterminator="\n");w.writeheader();w.writerows({k:x[k] for k in fields} for x in bad)
    total=a.summary(ph)
    md=["# Hybrid controller qualification — final independent audit","",
        f"256 scheduled conversations, 384 phases, starts {starts}, outcomes {outcomes}, observed phases {recorded}, unobserved {384-recorded}. All slots accounted, no new inference. Checkpoint `{res['checkpoint']}`. Input, schedule, prior aggregate ZIP digests, full stable journals, qualification artifacts, and latest aggregate metric equality verified independently.",
        "",f"Observed grounded {total['grounded_yes']}/{recorded}; strict {total['strict_yes']}/{recorded}; exact grounded JSON either channel {total['any_json_yes']}/{recorded}; grounded factual {total['fact_grounded_yes']}/{recorded}; grounded exact JSON penalized only by strict channel {total['grounded_json_wrong_channel']}; evidence without valid tool submission {total['evidence_without_submission']}.",
        f"Known scored generations {total['generations']}, reported total tokens {total['total_tokens_sum']}, unknown token calls {total['total_tokens_unknown']}; reported USD {total['cost_sum']} (unknown cost calls {total['cost_unknown']}). Diagnostic and fake excluded. Unknown usage cannot be inferred from price.",
        "", "## Primary and channel counts","",
        "|Arm|Strict complete/32|Grounded JSON complete/32|Grounded factual complete/32|Observed/48|Evidence|Strict|Any JSON|Grounded fact|Correct JSON wrong channel|Channels|",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|"]
    groups={}
    for arm in a.ARM8:
        v=a.summary([x for x in ph if x["arm"]==arm]);groups[arm]=v
        rr=[x for x in slots if x["arm"]==arm]
        md.append(f"|{arm}|{sum(x['strict_complete'] for x in rr)}|{sum(x['any_json_complete'] for x in rr)}|{sum(x['fact_grounded_complete'] for x in rr)}|{v['recorded']}|{v['grounded_yes']}|{v['strict_yes']}|{v['any_json_yes']}|{v['fact_grounded_yes']}|{v['grounded_json_wrong_channel']}|{', '.join(k+':'+str(n) for k,n in sorted(v['channels'].items()))}|")
    md+=["","Arms: A=000 control; B=100 reminder; C=010 envelope; D=001 flexible response permission; E=110 strict hybrid; F=101 reminder+permission; G=011 envelope+permission; H=111 hybrid+permission. R/E/F are factors; exact same judge for each cell. Strict submission is not primary and cannot distinguish retrieval reliability alone.","",
         "## Direct matched contrasts","",
         "Signed high−low effects, binary percentage points, tokens absolute. Each paired block shares task, order, repetition, and (for phase) question/position. A token-success pair requires both conversations fully correct under neutral primary criterion. No significance claim.",
         "", "|Level|Scenario|Comparison|Metric|Known pairs/scheduled|Mean delta|High > low|High < low|Equal|","|---|---|---|---|---:|---:|---:|---:|---:|"]
    for v in res["direct_pairs"]:
        if v["stratum"]=="all" and v["metric"] in ("strict","any_json","fact_grounded","tokens","tokens_success"):
            d=fmt(v["mean_delta"]) if v["metric"].startswith("tokens") else pp(v["mean_delta"])
            md.append(f"|{v['level']}|{v['task']}|{v['comparison']}|{v['metric']}|{v['matched_pairs']}/{v['scheduled_blocks']}|{d}|{v['positive']}|{v['negative']}|{v['equal']}|")
    md+=["","## Same question, position, and scenario","",
         "See observed-report.md and groups.csv for all scenario/question/placement counts; contrasts.csv for matched second−first and second−isolated, relative-to-A.csv for differences in those position gaps; transitions.csv for each XY/YX pair. Prior question and accumulated evidence are inseparable from position. Below aggregate matched differences per arm.","",
         "|Arm|Metric|Second−first: known n, pp|Second−isolated: known n, pp|","|---|---|---:|---:|"]
    for v in res["contrasts"]:
        if v["task"]==v["question"]=="all" and v["metric"] in ("strict","any_json","grounded","fact_grounded"):
            md.append(f"|{v['arm']}|{v['metric']}|{v['second_minus_first_n']}, {pp(v['second_minus_first_mean'])}|{v['second_minus_isolated_n']}, {pp(v['second_minus_isolated_mean'])}|")
    md+=["","## Cost, retrieval and timing","",
         "|Arm|Generations|Input tokens|Output tokens|Known total|Unknown calls|Reported USD/unknown|Native attempts|Generic attempts|Tool errors|Schema bytes|Message bytes|Median elapsed s|Provider s|Pacing s|",
         "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for arm,v in groups.items():
        pp0=[x for x in ph if x["arm"]==arm];rs=[x["elapsed_ms"] for x in slots if x["arm"]==arm and type(x["elapsed_ms"]) in (int,float)]
        md.append(f"|{arm}|{v['generations']}|{v['prompt_tokens_sum']}|{v['completion_tokens_sum']}|{v['total_tokens_sum']}|{v['total_tokens_unknown']}|{v['cost_sum']} / {v['cost_unknown']}|{sum(x['native_attempts'] for x in pp0)}|{sum(x['generic_attempts'] for x in pp0)}|{v['tool_errors']}|{v['schema_bytes_sum']}|{v['message_bytes_sum']}|{fmt(statistics.median(rs)/1000 if rs else None)}|{fmt((v['provider_ms_sum'] or 0)/1000)}|{fmt((v['pacing_ms_sum'] or 0)/1000)}|")
    md+=["","Pacing, wave width and provider time confound elapsed time. Cached/reasoning token counters are subsets, not additive. No real-world efficiency claim: prompt interventions affect controller behavior, not storage fidelity.","",
         "## Preserved failure records","",
         "|Slot|Phase|Status|Recorded|Reason|Transport error|Last request evidence|Calls|Unknown usage|",
         "|---|---:|---|---|---|---|---|---:|---:|"]
    for x in ph:
        if not x["recorded"] or x["transport_error"]:
            md.append(f"|{x['slot']}|{x['phase']}|{x['status']}|{x['recorded']}|{x['reason']}|{x['transport_error']}|{x['last_request_evidence']}|{x['generations']}|{x['total_tokens_unknown']}|")
    md+=["",f"Recorded fact comparisons failed {len(bad)}; exact-schema wrong values {sum(x['shape'] is True and x['exact'] is False for x in bad)}; shape incompatible/unknown {sum(x['shape'] is not True for x in bad)}; unclassified {len(unclassified)}.",
         "|Slot|Arm|Question/position|Channel|Shape|Exact|Grounded|JSON valid|","|---|---|---|---|---|---|---|---|"]
    for x in bad:
        md.append(f"|{x['slot']}|{x['arm']}|{x['question']}/{x['placement']}|{x['channel']}|{x['shape']}|{x['exact']}|{x['grounded']}|{x['text_json_valid']}|")
    md+=["","Statuses: "+str(dict(Counter(x["status"] for x in slots)))+".",
         "Complete known-block main effects and interactions (including matched all-success costs) in observed-report.md, factorial-summary.csv, factorial-blocks.csv. Scheduled counts preserve interruptions. The test's two tasks, one provider/model and fixed prompts do not generalize to other agents; no production decision or competitor efficiency conclusion.",
         "Durable metrics and checksums below; original GitHub artifact ZIPs and pack remain temporary and their expiry is in artifact-manifest.csv. These artifacts are needed to reproduce raw journal verification independently. No raw provider responses, answer values, prompt arguments, reasoning, or credentials stored in results. Prior campaigns referenced, not copied."]
    (DEST/"audit-summary.md").write_text("\n".join(md)+"\n",encoding="utf-8")
    files=sorted(p for p in DEST.iterdir() if p.is_file())
    (DEST/"SHA256SUMS").write_text("".join(f"{sha(p.read_bytes())}  {p.name}\n" for p in files))
    print("\n".join(md))
    print("AUDIT VERIFIED",starts,outcomes,recorded,res["checkpoint"],"NEXT",res["next"],"FILES",len(files))
    for p in files:print("AUDIT FILE",p.name,p.stat().st_size,sha(p.read_bytes()))
if __name__=="__main__":main()
