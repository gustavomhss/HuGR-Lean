"""Read-only final audit and sanitized publication dataset. No model transport."""
import base64
import csv
import hashlib
import io
import json
import os
import re
import statistics
import sys
import zipfile
from collections import Counter,defaultdict
from pathlib import Path
import matrix as m
import guard
import report
from ledger import MANIFEST,MODEL,PROVIDER,ENDPOINT,PROVIDER_TAG,REASONING_EFFORT,slots,slot_id,read,write
from controller import frozen

FINAL_RUN=51698759187
FINAL_ART=17816524347
FINAL_SHA="sha256:c0661c9fe9b5929c12243265164081dfd72ce862bf029c9215105c016e9dd86c"
CHECKPOINT="4704aff465f4345715212f951120ad81c063ddcf4a6583643238c4e3b81e0a5f"
FIRST_WAVE=51679860338
DEST=Path(os.environ["RUNNER_TEMP"])/"progressive-final-audit"
ARMS=("raw","rtk","lean-cli","lean-mcp")
TASKS={t[0]:len(t[2]) for t in frozen.TASKS+[frozen.STRESS]}
G=guard.must

def csvfile(name,rows):
    rows=list(rows);G(bool(rows),"empty export "+name)
    with (DEST/name).open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n");w.writeheader();w.writerows(rows)
def num(t,key):
    v=t.get(key,{})
    return v.get("known_sum") if v.get("known") and not v.get("unknown") else None
def med(values):
    vals=[v for v in values if type(v) in (int,float)]
    return statistics.median(vals) if vals else None
def avg(values):
    vals=[v for v in values if type(v) in (int,float)]
    return sum(vals)/len(vals) if vals else None
def fmt(n,d=0):
    if n is None:return "N/A"
    return f"{n:,.{d}f}"
def pct(a,b):
    return "N/A" if not b else f"{100*a/b:.1f}%"
def fms(x):
    return fmt(x/1000,2) if x is not None else "N/A"
def epoch(r):
    if r==FIRST_WAVE:return "matrix-1-20"
    if r==FINAL_RUN:return "matrix-2-16"
    return "serial-legacy"
def artifact_rows(waves,legacy):
    records={}
    def add(run,name,meta):
        item={"run":run,"name":name,"artifact_id":meta["id"],"sha256":meta["digest"],"expires_at":meta["expires_at"],"expired":meta["expired"]}
        G(re.fullmatch("sha256:[a-f0-9]{64}",item["sha256"]) and not item["expired"],"unverifiable evidence")
        old=records.get(item["artifact_id"]);G(old is None or old==item,"conflicting evidence record")
        records[item["artifact_id"]]=item
    for wave in waves:
        for x in wave["artifacts"]:add(wave["run"],x["name"],dict(x,expired=False))
    for h in legacy:
        for k,v in guard.artifacts(h["run"]).items():
            if k in h["artifacts"]:
                G(h["artifacts"][k]==v["id"],"legacy ID drift");add(h["run"],k,v)
    for run in (51665289906,51674300181,51674534707,51678826300,51696222851,51697590379):
        for k,v in guard.artifacts(run).items():
            if k in ("offline-pack","offline-qualification","candidate-diagnostic-51674300181","candidate-contract-51674300181"):
                add(run,k,v)
    return sorted(records.values(),key=lambda x:(x["run"],x["name"]))
def read_final():
    meta=m.stable_inventory(FINAL_RUN)["matrix-report-"+str(FINAL_RUN)]
    G(meta["id"]==FINAL_ART and meta["digest"]==FINAL_SHA,"final report pin mismatch")
    blob=m.wait_read(lambda deadline:m.gh_read(f"actions/artifacts/{FINAL_ART}/zip",deadline))
    G("sha256:"+hashlib.sha256(blob).hexdigest()==FINAL_SHA,"final report ZIP mismatch")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        G(sorted(z.namelist())==["report.json","report.md"] and all(i.file_size<32*1024*1024 for i in z.infolist()),"report ZIP layout")
        return json.loads(z.read("report.json"))
def artifact_map(records):
    result={}
    for x in records:result[(x["run"],x["name"])]=x["artifact_id"]
    return result
def source_ids(r,sid,records):
    run=r["run"];names=artifact_map(records)
    if run not in (FIRST_WAVE,FINAL_RUN):
        return names[(run,"progressive-start-"+str(run))],names.get((run,"progressive-outcome-"+str(run)))
    # The exact artifact name is linked by verified start record during history;
    # lookup actual slot -> indices in the separately verified plan.
    return None,None
def slot_phase_rows(rows,state,records):
    led=[];ph=[]
    starts=state["starts"];outs=state["outcomes"];status={x["slot"]:x["status"] for x in state["ledger"]}
    # Resolve start/outcome IDs through verified immutable per-wave plan, including orphans.
    amap=artifact_map(records);wave_location={}
    for run in (FIRST_WAVE,FINAL_RUN):
        a=m.stable_inventory(run);p=m.matrix_archive(a[m.a_name("plan",run)],"plan.json")
        for i,ids in enumerate(p["shards"]):
            for n,sid in enumerate(ids):
                key=m.a_name("start",run,i,n)
                if key in a:
                    G(sid not in wave_location and starts[sid]["run"]==run,"wave slot map drift")
                    wave_location[sid]=(a[key]["id"],a.get(m.a_name("outcome",run,i,n),{}).get("id"))
    for row in rows:
        sid=slot_id(row);rec=starts[sid];r=outs.get(sid);t=report.totals([r]) if r else {};pdict={p["phase"]:p for p in (r or {}).get("phases",[])}
        calls=(r or {}).get("calls",[]);scheduled=TASKS[row["task"]]
        G(r is None or (r["slot"]==sid and r["run"]==rec["run"] and r["phases_scheduled"]==scheduled),"slot outcome binding mismatch")
        absent=0;invalid=0;correct=0;exact=0;grounded=0;answer=0;unseen=0;prev_g=0
        for idx in range(1,scheduled+1):
            p=pdict.get(idx);cc=[x for x in calls if x.get("phase")==idx];g=len(cc)
            submitted=p is not None and p["answer"] is not None
            answer+=int(submitted);correct+=int(bool(p and p["verdict"]=="correct"));exact+=int(bool(p and p["exact"]));grounded+=int(bool(p and p["grounded"]));invalid+=int(bool(p and p["verdict"]=="invalid"));unseen+=int(p is None);absent+=int(not submitted)
            pt=report.known((x.get("usage") or {}).get("prompt_tokens") for x in cc)
            ct=report.known((x.get("usage") or {}).get("completion_tokens") for x in cc)
            final_call=calls[p["generations"]-1] if p else (cc[-1] if cc else {})
            ph.append({"slot":sid,"epoch":epoch(rec["run"]),"cohort":row["cohort"],"task":row["task"],"repetition":row["repetition"],"arm":row["arm"],
                "phase":idx,"phase_recorded":int(p is not None),"structured_answer_present":int(submitted),
                "verdict":p["verdict"] if p else "unobserved","exact":int(p["exact"]) if p else "",
                "grounded":int(p["grounded"]) if p else "","generations":g,
                "prompt_tokens":pt["known_sum"] if pt["known"] and not pt["unknown"] else "",
                "completion_tokens":ct["known_sum"] if ct["known"] and not ct["unknown"] else "",
                "finish_reason":final_call.get("stop_reason","") or ""})
        ar=wave_location.get(sid)
        if ar is None:ar=source_ids(rec,sid,records)
        G(bool(ar[0]) and bool(ar[1])==bool(r),"artifact provenance not resolved")
        v={"slot":sid,"cohort":row["cohort"],"task":row["task"],"repetition":row["repetition"],"position":row["position"],"arm":row["arm"],
            "epoch":epoch(rec["run"]),"run":rec["run"],"start_artifact_id":ar[0],"outcome_artifact_id":ar[1],
            "status":status[sid],"reason":r["reason"] if r else "durable_start_without_outcome","outcome_present":int(r is not None),
            "phases_scheduled":scheduled,"phases_recorded":len(pdict),"structured_answers":answer,"correct_phases":correct,
            "exact_phases":exact,"grounded_evidence_phases":grounded,"invalid_phases":invalid,"unobserved_phases":unseen,"missing_structured_answers":absent,
            "all_structured_answers":int(answer==scheduled),"all_correct_grounded":int(status[sid]=="complete"),
            "generations":t.get("generations"),"tool_calls":t.get("tool_calls"),"failed_tools":t.get("failed_tools")}
        for k in ("prompt_tokens","completion_tokens","cumulative_tokens","cached_tokens","reasoning_tokens","cost","provider_ms","pacing_ms","tool_ms","elapsed_ms","initial_raw_bytes","initial_view_bytes_pre_cap","initial_shown_text_bytes"):
            v[k]=num(t,k)
        mcp=(r or {}).get("mcp_session",{});v["schema_bytes"]=mcp.get("schema_bytes");v["mcp_initializations"]=mcp.get("initializations");v["mcp_discoveries"]=mcp.get("discoveries")
        routes=t.get("routes",{});ret=t.get("retrieval",{})
        for route in ("initial","read_lines","search","page","open_job","rtk_recall","lean_cli","lean_recall"):
            v["route_"+route]=routes.get(route,0) if r else None
        for key in ("full","list","selective_or_native_delta"):
            v["retrieval_"+key]=ret.get(key,0) if r else None
        v["finish_length"]=sum(c.get("stop_reason")=="length" for c in calls) if r else None
        v["finish_stop"]=sum(c.get("stop_reason")=="stop" for c in calls) if r else None
        v["finish_tool_calls"]=sum(c.get("stop_reason")=="tool_calls" for c in calls) if r else None
        led.append(v)
    return led,ph
def summary(rr):
    nn=len(rr);obs=[r for r in rr if r["outcome_present"]]
    sums=lambda k:sum(r[k] or 0 for r in rr)
    status=Counter(r["status"] for r in rr)
    def knownsum(k):
        xs=[r[k] for r in obs if type(r[k]) in (int,float)]
        return sum(xs) if xs else None
    v={"scheduled":nn,"outcomes":len(obs),"correct":status["complete"],"incorrect":status["incorrect"],"incomplete":status["incomplete"],
      "interrupted":status["interrupted"],"unfounded":status["unfounded"],"all_structured_answers":sums("all_structured_answers"),
      "scheduled_phases":sums("phases_scheduled"),"recorded_phases":sums("phases_recorded"),"answers":sums("structured_answers"),
      "correct_phases":sums("correct_phases"),"exact_phases":sums("exact_phases"),"grounded_phases":sums("grounded_evidence_phases"),
      "invalid_phases":sums("invalid_phases"),"unobserved_phases":sums("unobserved_phases"),"missing_structured_answers":sums("missing_structured_answers")}
    for k in ("cumulative_tokens","prompt_tokens","completion_tokens","cached_tokens","reasoning_tokens","cost","generations","tool_calls","failed_tools","provider_ms","pacing_ms","tool_ms","elapsed_ms","initial_raw_bytes","initial_shown_text_bytes","schema_bytes","mcp_initializations","mcp_discoveries","route_read_lines","route_search","route_page","route_open_job","route_rtk_recall","route_lean_cli","route_lean_recall","retrieval_full","retrieval_list","retrieval_selective_or_native_delta","finish_length","finish_stop","finish_tool_calls"):
        v[k]=knownsum(k);v[k+"_known_outcomes"]=sum(type(r[k]) in (int,float) for r in obs)
    for k in ("cumulative_tokens","elapsed_ms","provider_ms","pacing_ms","tool_ms","schema_bytes"):
        v["median_"+k]=med([r[k] for r in obs]);v["mean_"+k]=avg([r[k] for r in obs])
    return v
def group_rows(led):
    rows=[]
    for c in ("all","main","stress"):
        for t in ("all",)+tuple(TASKS):
            for e in ("all","serial-legacy","matrix-1-20","matrix-2-16","matrix"):
                for arm in ("all",)+ARMS:
                    rr=[x for x in led if (c=="all" or x["cohort"]==c) and (t=="all" or x["task"]==t) and (e=="all" or (e=="matrix" and x["epoch"].startswith("matrix-")) or x["epoch"]==e) and (arm=="all" or x["arm"]==arm)]
                    if rr:rows.append({"cohort":c,"scenario":t,"epoch":e,"arm":arm,**summary(rr)})
    return rows
def paired_records(rows,state,led):
    index={x["slot"]:x for x in led};pairs=[]
    for cohort in ("main","stress"):
        pp=report.pairs([r for r in rows if r["cohort"]==cohort],state)
        for b in pp["matched_correct"]:
            raw=index[b["slots"]["raw"]];rawtok=raw["cumulative_tokens"]
            for arm in ARMS:
                v=index[b["slots"][arm]]
                pairs.append({"cohort":cohort,"block":b["block"],"arm":arm,"slot":v["slot"],"epoch":v["epoch"],
                    "run":v["run"],"tokens":v["cumulative_tokens"],"raw_tokens":rawtok,"delta_vs_raw":v["cumulative_tokens"]-rawtok,
                    "saving_percent_vs_raw":round(100*(rawtok-v["cumulative_tokens"])/rawtok,4),
                    "prompt_tokens":v["prompt_tokens"],"completion_tokens":v["completion_tokens"],"generations":v["generations"],
                    "provider_ms":v["provider_ms"],"pacing_ms":v["pacing_ms"],"tool_ms":v["tool_ms"],"elapsed_ms":v["elapsed_ms"],"cost":v["cost"]})
    return pairs
def make_md(led,ph,groups,pairs,art,source):
    lookup={(r["cohort"],r["scenario"],r["epoch"],r["arm"]):r for r in groups}
    def g(c="all",t="all",e="all",a="all"):return lookup.get((c,t,e,a))
    base=g();main=g("main");stress=g("stress");out=[]
    out+=["# Final progressive four-arm benchmark — audited, not a superiority claim","",
         "## Summary","",
         f"**144/144 assignments started; {base['outcomes']} durable outcomes; {base['interrupted']} durable orphan starts (never repeated); no untouched slot remains.** Final strict correct-and-grounded investigations: {base['correct']}/144 ({pct(base['correct'],144)}); {base['incorrect']} incorrect, {base['incomplete']} incomplete, {base['interrupted']} interrupted. The five orphans have no scored outcome/token receipt, not zero measured tokens.",
         f"All measured scored receipts: {fmt(base['cumulative_tokens'])} cumulative tokens (input plus completion), {base['generations']} calls, provider-reported cost $0. Cached and reasoning tokens are subsets, never added again. Diagnostic/fake runs excluded; runner time and future paid inference are not free-cost estimates.",
         "Frozen study, same exact free Lightning model/provider across all scored arms, no changes to scientific driver after starts. Controls migrated for matrix pacing/readback only; serial and two matrix waves differ operationally. No host automatic integration or production behavior tested.",
         "Only two fully matched correct four-arm blocks out of 32 main blocks (none of four stress blocks). A token saving on failed work is not a quality-adjusted win. No universal competitive superiority or architectural/business conclusion is justified.",
         "", "## Full prespecified schedule: quality and consumption","",
         "|Arm|Starts|Outcomes|Strict correct /36|All structured answers /36|Known input|Known output|Known total|Known cost|",
         "|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for a in ARMS:
        v=g(a=a)
        out.append(f"|{a}|{v['scheduled']}|{v['outcomes']}|{v['correct']}/36 ({pct(v['correct'],36)})|{v['all_structured_answers']}/36|{fmt(v['prompt_tokens'])}|{fmt(v['completion_tokens'])}|{fmt(v['cumulative_tokens'])}|$0|")
    out+=["","### Keep main and stress separate","",
      "|Cohort|Arm|Correct / scheduled|Incorrect|Incomplete|Interrupted|Known tokens|Median tokens / observed trial|",
      "|---|---|---:|---:|---:|---:|---:|---:|"]
    for c in ("main","stress"):
        for a in ARMS:
            v=g(c,a=a);out.append(f"|{c}|{a}|{v['correct']}/{v['scheduled']}|{v['incorrect']}|{v['incomplete']}|{v['interrupted']}|{fmt(v['cumulative_tokens'])}|{fmt(v['median_cumulative_tokens'])}|")
    out+=["","### Missing structured submissions and grounding","",
      "A recorded phase can be invalid when the model returns text rather than the required answer function or supplies an invalid tool argument. 'Grounded evidence' means the controller observed evidence for the expected phase answer; it can accompany an absent or wrong answer and is not itself an accuracy credit. A phase never reached (including infrastructure orphans) is unobserved. Rates below include every scheduled phase, not only submissions.",
      "", "|Arm|Scheduled phases|Structured answers|Missing required answer|Invalid recorded|Unobserved|Exact|Grounded evidence|Correct + grounded|",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for a in ARMS:
        v=g(a=a);out.append(f"|{a}|{v['scheduled_phases']}|{v['answers']}|{v['missing_structured_answers']} ({pct(v['missing_structured_answers'],v['scheduled_phases'])})|{v['invalid_phases']}|{v['unobserved_phases']}|{v['exact_phases']}|{v['grounded_phases']}|{v['correct_phases']}|")
    reasons=Counter(x["reason"] for x in led);invalid_finish=Counter(x["finish_reason"] or "unknown" for x in ph if x["verdict"]=="invalid")
    out+=["",f"All trial endings: {dict(sorted(reasons.items()))}. Invalid phase finish-reason counts: {dict(sorted(invalid_finish.items()))}. Finish reason 'stop' with absent structured answer does not establish whether free-text content was correct; no private reasoning or free-text answer is retained. The first Coverage block audit found all four phase-two answers absent despite observed evidence and finish_reason stop, not length/error. Later results are included, never rerolled.",
      "## Scenario matrix","",
      "Each cell shows correct/scheduled, known cumulative tokens across all scored outcomes, missing structured phases/scheduled phases. Incorrect and interrupted work remain in the denominator; totals are not conditioned on success.",
      "", "|Scenario|Raw|RTK|Lean CLI|Lean MCP|","|---|---|---|---|---|"]
    for t in TASKS:
        c="stress" if t=="large" else "main";cells=[]
        for a in ARMS:
            v=g(c,t,a=a);cells.append(f"{v['correct']}/{v['scheduled']}; {fmt(v['cumulative_tokens'])} tok; missing {v['missing_structured_answers']}/{v['scheduled_phases']}")
        out.append("|"+t+"|"+"|".join(cells)+"|")
    out+=["","## Entire matched correct subset (not representative)", "", "|Block|Arm|Operational epoch|Tokens|Δ tokens vs raw|Saving vs raw|Provider seconds|Paced wait seconds|Elapsed seconds|", "|---|---|---|---:|---:|---:|---:|---:|---:|"]
    for r in pairs:
        out.append(f"|{r['cohort']}/{r['block']}|{r['arm']}|{r['epoch']}|{fmt(r['tokens'])}|{fmt(r['delta_vs_raw'])}|{r['saving_percent_vs_raw']:.1f}%|{fms(r['provider_ms'])}|{fms(r['pacing_ms'])}|{fms(r['elapsed_ms'])}|")
    out+=["","Both complete blocks are listed in full; no cherry-picked matched row. Negative saving means more tokens than raw. Medians of paired differences below have n=2, so no reliable interval or general winner. Do not compare latency across different wave widths or serial vs matrix.", ""]
    for a in ARMS[1:]:
        p=[r for r in pairs if r["arm"]==a]
        out.append(f"- {a} vs raw: median paired token difference {fmt(med([r['delta_vs_raw'] for r in p]))}, median paired saving {fmt(med([r['saving_percent_vs_raw'] for r in p]),1)}%; n={len(p)} matched blocks.")
    out+=["","## Tool exposure, retrieval and compression","",
        "Initial raw bytes and initially shown text bytes measure the view of each replay, not billable tokens; per-request schema and conversation history affect token totals. Native use below counts actual recorded routes, not availability or assumed automatic use.",
        "", "|Arm|Initial raw / shown bytes|Text-byte reduction|Median schema bytes|Generic read/search|Native RTK / Lean CLI / MCP recall|Full / selective / list native retrieval|Failed tools|MCP init/discovery|",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for a in ARMS:
        v=g(a=a);raw=v["initial_raw_bytes"];shown=v["initial_shown_text_bytes"];red=(raw-shown) if raw is not None and shown is not None else None
        out.append(f"|{a}|{fmt(raw)} / {fmt(shown)}|{pct(red,raw) if red is not None else 'N/A'}|{fmt(v['median_schema_bytes'])}|{v['route_read_lines']} / {v['route_search']}|{v['route_rtk_recall']} / {v['route_lean_cli']} / {v['route_lean_recall']}|{v['retrieval_full']} / {v['retrieval_selective_or_native_delta']} / {v['retrieval_list']}|{v['failed_tools']}|{v['mcp_initializations']} / {v['mcp_discoveries']}|")
    out+=["","## Timing by execution epoch (per observed trial medians)","",
      "Epochs reflect original one-slot serial runner, matrix wave 1 (20 shards; dispatch frame 160s) and matrix wave 2 (16 shards; frame 128s). Elapsed includes paced wait; provider milliseconds, explicit pacing and measured tool milliseconds are distinct. Summing concurrent trials is not wall-clock. Cross-epoch latency is not a product comparison.",
      "", "|Epoch|Arm|Observed trials|Correct|Median elapsed s|Median provider s|Median pacing s|Median tool s|Known cached tokens|", "|---|---|---:|---:|---:|---:|---:|---:|---:|"]
    for e in ("serial-legacy","matrix-1-20","matrix-2-16"):
        for a in ARMS:
            v=g(e=e,a=a)
            if v:out.append(f"|{e}|{a}|{v['outcomes']}|{v['correct']}|{fms(v['median_elapsed_ms'])}|{fms(v['median_provider_ms'])}|{fms(v['median_pacing_ms'])}|{fms(v['median_tool_ms'])}|{fmt(v['cached_tokens'])}|")
    out+=["","## Interpretation and limitations","",
      "- Raw provides the highest observed strict main-task success and may already be economical on small, straightforward outputs; its very large stress input makes gross all-schedule token use much larger. Neither observation establishes optimal policy for arbitrary tasks.",
      "- RTK and both Lean modes are real, available retrieval paths, but view compression alone did not guarantee cumulative token savings or successful follow-up. Lean CLI alone completed two stress investigations; n=4 stress assignments per arm does not support a universal conclusion. Lean MCP cannot be credited for merely exposing tools or blamed for isolated failed model submissions. Compare actual route usage and complete correct pairs.",
      "- This is a single substituted free model, an exact pinned route and one frozen synthetic/public log pack, four counterbalanced repetitions per scenario; actual operational scheduling, model response nondeterminism, quantization and model-tool compatibility limit generalizability. No paid-model extrapolation, price extrapolation, or claim of automatic activation in arbitrary coding agent host.",
      "- Strict JSON answer requirements expose a substantial model/contract bottleneck across all arms. Missing structured responses are counted as failures, not assumed to be wrong free-text content. Correct evidence requires an exact answer and observations. The paired subset is selected by joint correctness and tiny, so report it alongside the full schedule and do not use it alone as an estimator of a general product benefit.",
      "- Fixed budgets: 10 scored model generations, 12 tool calls, 4096 completion tokens per generation, 90s per request. No paid inference/retry/reroll; 5 irreversible infrastructure start records had no outcome. Interrupted attempts are not assigned fabricated token or accuracy measurements.",
      "- Cache and reasoning counts are provider-reported subsets. Provider latency, orchestrator pacing, tool wall time and end-to-end trial time differ. Workload sizes and prompt schema differ across arms by the intended treatment; compute/caching/parallel epochs can affect observed latency.",
      "- The data justify targeted further product research: improve answer-tool adherence and investigate retrieval behavior on larger outputs, then preregister a new, stronger fixed-model experiment with more matched correct blocks and same-host native comparison. They do not justify a universal marketing claim or a change to existing tool behavior on this evidence alone.",
      "", "## Reproduction and durable evidence","",
      f"Study `progressive-four-arm-v1`; frozen pack [run 51665289906, artifact 17800352292](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51665289906/artifacts/17800352292), archive SHA256 `84d5cda6a9491408fc25880263b5abb8d45d09939c376602c4a041911a946a8e`, manifest SHA256 `{MANIFEST}`; exact scientific driver `{m.DRIVER}`.",
      f"Model `{MODEL}` / `{ENDPOINT}` / `{PROVIDER_TAG}`; reasoning effort `{REASONING_EFFORT}`. Same frozen artifacts and evaluator. [Protocol](runbook.md), [model-selection history](model-amendment.md), [matrix operational protocol](matrix.md).",
      f"Final aggregate [run {FINAL_RUN}, report artifact {FINAL_ART}](https://github.com/gustavomhss/HuGR-Lean/actions/runs/{FINAL_RUN}/artifacts/{FINAL_ART}), ZIP digest `{FINAL_SHA}`, scored checkpoint `{CHECKPOINT}`, no next slot. Final read-only audit independently revalidated all immutable start/outcome records, the frozen pack and the final aggregate ZIP.",
      "Repository exports in this folder: `final-results.csv` (144 slots; blanks indicate unknown/nonexistent receipts), `final-phases.csv` (all scheduled phases; no answer content), `final-summary.csv` (all relevant cohort/scenario/epoch/arm summaries), `final-pairs.csv` (all qualified matched block arms), `final-artifact-manifest.csv` (artifact names, immutable IDs, hashes, expiry), `final-SHA256SUMS` (content checks). Per-slot raw public observations/structured answer evidence remain in the hashed GitHub Actions outcome artifacts; no raw private reasoning, credentials, raw provider responses, or model free text included in the durable exports.",
      f"Artifact manifest contains {len(art)} records. Observe their individual retention dates and download before expiration. Reproduction of this audit is read-only via the dedicated workflow and request file; it verifies the pinned final result, does not invoke any model. Do not restart a scored slot."]
    return "\n".join(out)+"\n"
def main():
    G(not os.environ.get("OPENROUTER_API_KEY"),"unexpected provider secret in read-only audit")
    request=read("docs/benchmark/progressive/final-audit-request.json")
    G(set(request)=={"study","run","artifact","digest","checkpoint","nonce"} and request["study"]=="progressive-four-arm-v1" and request["run"]==FINAL_RUN and request["artifact"]==FINAL_ART and request["digest"]==FINAL_SHA and request["checkpoint"]==CHECKPOINT and re.fullmatch("[a-f0-9]{16,64}",request["nonce"]),"audit request pin mismatch")
    rows=slots(guard.PACK);states,waves,legacy,diag,_=m.history(rows,os.environ["GITHUB_SHA"])
    s=states["scored"];G(len(rows)==144 and len(s["starts"])==144 and len(s["outcomes"])==139 and s["checkpoint"]==CHECKPOINT and s["next"] is None,"final state mismatch")
    run=guard.api(f"actions/runs/{FINAL_RUN}");G(run["status"]=="completed" and run["conclusion"]=="success" and run["run_attempt"]==1,"final collection not successfully completed")
    source=read_final()
    G(source["manifest"]==MANIFEST and source["driver"]==m.DRIVER and source["scored_checkpoint"]==CHECKPOINT and source["scored_ledger"]==s["ledger"] and source["untouched_slots"]==[],"final aggregate disagrees")
    G(set(source["outcomes"])==set(s["outcomes"]),"aggregate outcome coverage disagrees")
    for sid,r in s["outcomes"].items():
        a=source["outcomes"][sid]
        G(a["status"]==r["status"] and a["phases"]==r["phases"] and a["totals"]==report.totals([r]),"aggregate outcome metrics disagree")
    for c in ("main","stress"):
        part=[r for r in rows if r["cohort"]==c]
        G(source["epochs"]["all"][c]["paired"]==report.pairs(part,s),"aggregate paired data mismatch")
        for a in ARMS:G(source["epochs"]["all"][c]["arms"][a]==report.describe([r for r in part if r["arm"]==a],s),"aggregate arm metrics mismatch")
    records=artifact_rows(waves,legacy);led,ph=slot_phase_rows(rows,s,records);groups=group_rows(led);pairs=paired_records(rows,s,led)
    G(sum(x["all_correct_grounded"] for x in led)==30 and sum(x["cumulative_tokens"] or 0 for x in led)==2994434 and sum(x["generations"] or 0 for x in led)==556 and sum(x["cost"] or 0 for x in led)==0 and len(pairs)==8,"final measured aggregates differ")
    DEST.mkdir(parents=True,exist_ok=True)
    csvfile("final-results.csv",led);csvfile("final-phases.csv",ph);csvfile("final-summary.csv",groups);csvfile("final-pairs.csv",pairs);csvfile("final-artifact-manifest.csv",records)
    (DEST/"final-report.md").write_text(make_md(led,ph,groups,pairs,records,source),encoding="utf-8")
    files=sorted(DEST.iterdir())
    (DEST/"final-SHA256SUMS").write_text("".join(hashlib.sha256(x.read_bytes()).hexdigest()+"  "+x.name+"\n" for x in files),encoding="utf-8")
    print("FINAL VERIFIED",len(led),"starts",len(s["outcomes"]),"outcomes",len(ph),"scheduled phases","paired arms",len(pairs),"checkpoint",s["checkpoint"])
    print((DEST/"final-report.md").read_text())
    # Exact sanitized exports as bounded base64 chunks, so the authorized GitHub
    # connector can commit byte-identical reproducible metrics to the draft PR.
    for x in sorted(DEST.iterdir()):
        raw=x.read_bytes();sha=hashlib.sha256(raw).hexdigest();enc=base64.b64encode(raw).decode()
        chunks=[enc[i:i+3000] for i in range(0,len(enc),3000)]
        for i,c in enumerate(chunks):print("HUGR_EXPORT",x.name,sha,i,len(chunks),c,flush=True)
if __name__=="__main__":main()
