"""Independent raw-only manifest freeze; no treatment executed."""
import json,pathlib,shutil,sys,os
from collections import Counter
from rubric import facts,sha,compact,eligible,VERSION
P=pathlib.Path
def write(p,o):p.write_text(json.dumps(o,sort_keys=True,indent=2,ensure_ascii=False)+"\n")
def main():
    plan=json.loads((P(os.environ["GITHUB_WORKSPACE"])/"docs/benchmark/evidence-atlas/plan.json").read_text())
    inp=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
    rows=[];sample={};raw=out/"raw";raw.mkdir()
    expected={s["id"] for s in plan["slots"]}|{f"ci-failure-{i:02d}" for i in range(1,21)};assert len(expected)==120
    ids=set()
    for p in sorted(inp.rglob("*.json")):
        if p.name=="logdx-selection.json":continue
        r=json.loads(p.read_text());id=r["id"];assert id in expected and id not in ids;ids.add(id)
        if r["status"]=="complete":
            b=(p.parent/(id+".bin")).read_bytes();assert eligible(b) is None and len(b)==r["raw_bytes"] and sha(b)==r["raw_sha256"]
            labels,stats=facts(b,r["stratum"]);assert stats==r["rubric"]
            (raw/(id+".bin")).write_bytes(b)
            if r["stratum"] not in sample:
                sample[r["stratum"]]={"id":id,"raw_sha256":r["raw_sha256"],"labels":[{k:v for k,v in x.items() if k!="text"} for x in labels[:5]],"selected_by_kind":stats["selected_by_kind"],"caption":"Raw-only line locations and digests, no treatment output."}
        else:assert r["raw_sha256"] is None
        rows.append(r)
    missing=sorted(expected-ids)
    if missing:raise ValueError("missing raw reservation rows: "+",".join(missing))
    rows.sort(key=lambda x:x["id"]);sel=list(inp.rglob("logdx-selection.json"));assert len(sel)==1
    result={"schema":"atlas-raw-manifest-v1","plan_sha":sha((P(os.environ["GITHUB_WORKSPACE"])/"docs/benchmark/evidence-atlas/plan.json").read_bytes()),"rubric_version":VERSION,
            "planned":len(expected),"slots":rows,"logdx_selection":json.loads(sel[0].read_text()),"raw_only":True,"new_inference_calls":0}
    counts=Counter((r["stratum"],r["status"]) for r in rows)
    result["counts"]={a:{b:n for (aa,b),n in counts.items() if a==aa} for a in sorted({a for a,b in counts})}
    write(out/"manifest.json",result);write(out/"sample.json",sample)
    print("ATLAS RAW MANIFEST "+compact(result),flush=True)
    print("ATLAS RAW SAMPLE "+compact(sample),flush=True)
    print("RAW FREEZE: "+str(len(rows))+" reserved, "+str(sum(r["status"]=="complete" for r in rows))+" eligible, no treatment or inference",flush=True)
if __name__=="__main__":main()
