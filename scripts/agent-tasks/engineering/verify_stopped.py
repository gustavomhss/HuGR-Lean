"""Read-only final stopped-study validation. Actual artifacts + durable sanitized metrics."""
import csv,json,os,hashlib
from collections import Counter
from pathlib import Path
import journal as j
import design
import runtime as r
ROOT=Path(__file__).resolve().parents[3]
RESULT=ROOT/"docs/benchmark/engineering/results"
def read_csv(n):
    with (RESULT/n).open(newline="",encoding="utf-8") as f:return list(csv.DictReader(f))
def main():
    j.G(not os.getenv("OPENROUTER_API_KEY"),"inference secret present")
    j.G(os.environ["GITHUB_REPOSITORY"]==j.REPO and os.environ["GITHUB_REF"]=="refs/heads/"+j.BRANCH and os.environ["GITHUB_ACTOR"]==j.ACTOR and os.environ["GITHUB_RUN_ATTEMPT"]=="1","untrusted CI")
    before="fe517db07f36386304fed22bb39d12586ca26753";restored="fe4c793e8f7260a6afc595f3113bc39d063a4d61";tree="04da450c6f1cf40af42d23ccfb9dc3f40801c39f"
    j.G(j.git("rev-parse",before+"^{tree}")==j.git("rev-parse",restored+"^{tree}")==tree,"exact collection restore")
    own={".github/workflows/lean-real-engineering-stopped-verify.yml","scripts/agent-tasks/engineering/verify_stopped.py","docs/benchmark/engineering/stopped-report.md","docs/benchmark/engineering/README.md"}|{"docs/benchmark/engineering/results/"+x for x in ("SHA256SUMS","attempts.csv","scored-ledger.csv","pilot-audit.json","first-block-audit.json","artifact-manifest.csv")}
    j.G(set(j.git("diff","--name-only",restored,"HEAD").splitlines())==own,"stopped result scope")
    import verify_pack
    verify_pack.verify();j.control_proof()
    st,waves,_=j.history(os.environ["GITHUB_SHA"])
    j.G(len(st["fake"]["starts"])==8 and len(st["fake"]["outcomes"])==7 and st["fake"]["next"] is None,"fake accounting")
    j.G(len(st["pilot"]["starts"])==len(st["pilot"]["outcomes"])==4 and st["pilot"]["next"] is None and st["pilot"]["checkpoint"]=="b8d8039a7970dbe41db83a72d750bc4fac08beb5c974ddce0615b31fb4355d58","pilot accounting")
    scored=st["scored"]
    j.G(len(scored["starts"])==len(scored["outcomes"])==4 and scored["checkpoint"]=="fdb51188b39dcab9426d6086458431d8fb19a8bb14ee6116615eb6a3d40336fe" and scored["next"]=="engineering-v1-orch-response-accounting-r1-rtk","scored checkpoint")
    j.G(len([w for w in waves if w["mode"]=="scored"])==1,"unexpected subsequent scored wave")
    sums=dict((name,h) for h,name in (line.split("  ",1) for line in (RESULT/"SHA256SUMS").read_text().splitlines()))
    j.G(len(sums)==5 and set(sums)=={p.name for p in RESULT.iterdir() if p.name!="SHA256SUMS"},"unexpected results inventory")
    for name,h in sums.items():j.G(hashlib.sha256((RESULT/name).read_bytes()).hexdigest()==h,"result checksum")
    audits={}
    for mode,run,aid,sha,file,key in (
        ("pilot",51902293549,17894267507,"sha256:5c337b97af82e84e154c5e6a87bd4f1f86d74b08812b5e55e3ec4557a184bdfe","pilot-audit.json","pilot"),
        ("scored",51904747519,17894683116,"sha256:a962be52067eeffca97bf51d85084235af58928b8ea77169bdaddd2ab1e6f17c","first-block-audit.json","results")):
        nm=f"engineering-{'pilot' if mode=='pilot' else 'block'}-audit-{run}"
        m=j.stable_inventory(run)[nm];j.G(m["id"]==aid and m["digest"]==sha,"audit pin")
        archived=j.archive(m,"audit.json");committed=json.loads((RESULT/file).read_text())
        j.G(archived==committed and archived["integrity"] and archived["checkpoint"]==st[mode]["checkpoint"],"regrade content mismatch")
        audit={x["slot"]:x for x in archived[key]}
        j.G(len(audit)==4 and set(audit)==set(st[mode]["outcomes"]) and all(x["replay_equal"] and not x["replay_success"] and x["grade_valid"] for x in audit.values()),"regrade not identical")
        audits[mode]=audit
    attempts=read_csv("attempts.csv");j.G(len(attempts)==len({x["slot"] for x in attempts})==8,"attempt rows")
    actual={}
    for mode in ("pilot","scored"):
        for slot,v in st[mode]["outcomes"].items():actual[slot]=(mode,v)
    total={"pilot":[0,0],"scored":[0,0]}
    for row in attempts:
        mode,v=actual[row["slot"]];x=v["result"];events=Counter(e["tool"] for e in x["events"]);errors=sum(e["error"] for e in x["events"]);commands=x["commands"];g=x["grade"]
        us=[c.get("usage") or {} for c in x["calls"]];j.G(all(type(u.get("total_tokens")) is int and u.get("cost")==0 for u in us),"usage evidence")
        toks=sum(u["total_tokens"] for u in us);total[mode][0]+=x["generations"];total[mode][1]+=toks
        j.G(row["mode"]==mode and row["status"]==x["status"]=="not_solved" and row["termination"]==x["termination"] and row["arm"]==x["assignment"]["arm"],"attempt identity")
        j.G(not v["patch"] and x["changed_files"]==events["edit_files"]==errors==0 and x["fault"] is None and g is not None and g["tests"]["valid"] and g["typed"] and not g["success"],"unexpected candidate/tool outcome")
        j.G((int(row["tokens_known"]),int(row["generations"]),int(row["edit_calls"]),int(row["changed_files"]),int(row["tool_errors"]),int(row["unknown_usage"]))==(toks,x["generations"],0,0,0,0),"attempt count drift")
        j.G(int(row["public_test_calls"])==events["run_tests"] and int(row["public_commands"])==len(commands),"command count drift")
        j.G(int(row["transformed_commands"])==sum(c.get("transformed") is True for c in commands) and int(row["native_recall_calls"])==sum(events[k] for k in ("rtk_recall","lean_cli_recall","lean_recall")),"retrieval count drift")
        j.G((int(row["grade_tests"]),int(row["grade_passed"]),int(row["grade_failed"]))==(g["tests"]["counts"]["tests"],g["tests"]["counts"]["passed"],g["tests"]["counts"]["failed"]),"grade counts")
        j.G(audits[mode][row["slot"]]["tool_counts"]==dict(events),"audit event counts")
        if mode=="scored":j.G(not commands and not events["run_tests"] and row["termination"]=="known_token_budget" and g["tests"]["counts"]=={"tests":29,"passed":26,"failed":3,"skipped":0},"scored data mismatch")
        else:j.G(row["termination"]=="natural_end" and g["tests"]["counts"]=={"tests":3,"passed":0,"failed":3,"skipped":0},"pilot data mismatch")
    j.G(total=={"pilot":[27,380780],"scored":[69,1263618]},"attempt usage totals")
    ledger=read_csv("scored-ledger.csv");rows=design.rows("scored")
    j.G(len(ledger)==len(rows)==72 and sum(x["started"]=="true" for x in ledger)==4 and sum(x["outcome"]=="true" for x in ledger)==4 and sum(x["status"]=="unstarted" for x in ledger)==68,"stopped ledger counts")
    for a,b in zip(ledger,rows):
        j.G(a["slot"]==b["slot"] and a["arm"]==b["arm"] and a["task"]==b["task"] and int(a["block"])==b["block"] and int(a["repetition"])==b["repetition"],"schedule order drift")
        j.G((a["started"]=="true")==(a["slot"] in scored["starts"]),"ledger start mismatch")
    man=read_csv("artifact-manifest.csv");j.G(len(man)==len({x["artifact_id"] for x in man})==85,"manifest unique identities")
    for run in sorted({int(x["run"]) for x in man}):
        actual_meta=j.stable_inventory(run);expected={x["name"]:x for x in man if int(x["run"])==run}
        j.G(set(actual_meta)==set(expected),"incomplete run manifest")
        for n,a in actual_meta.items():j.G(str(a["id"])==expected[n]["artifact_id"] and a["digest"]==expected[n]["digest"] and a["expires_at"]==expected[n]["expires_at"],"manifest digest/expiry")
    print("STOPPED ENGINEERING VERIFIED: 4/72 scored, 68 never started; 4 excluded pilot, zero edits, zero solved; all 8 exact regrades, 96 generations, 1644398 known tokens, USD 0 reported; 5 files and 85 artifacts; restoration and freeze exact; zero inference.")
if __name__=="__main__":main()
