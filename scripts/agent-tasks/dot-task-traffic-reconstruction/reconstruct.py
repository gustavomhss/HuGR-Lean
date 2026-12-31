"""Deterministic reconstruction of known historical broker traffic; no agent/model calls."""
import csv,hashlib,io,json,os,subprocess,sys,urllib.request,urllib.error,urllib.parse,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent; W=Path(os.environ["GITHUB_WORKSPACE"])
P325=W/"prior325";P326=W/"prior326";P327=W/"prior327";BASE=W/"base325"
R325=P325/"docs/benchmark/dot-native-matched/results";R326=P326/"docs/benchmark/dot-initial-context/results";R327=P327/"docs/benchmark/dot-output-token-replay/results"
PIN325="b1010713f544f20f604f9d89fa6f314967b79c71";PIN326="3d54afe06f101d6a9d34025d79c89d50856373c3";PIN327="9fe3a25e3937ab764c3bc3f83a459571acc1dded";BASE325="81995cfec5d834f6c752f3d977c7949ccc12aa83"
REPO="gustavomhss/HuGR-Lean";ARMS=("raw","rtk","lean-cli","lean-mcp")
MAP={"main.ts":"src/profiles/json-references.ts","structured.ts":"src/core/structured-json.ts","json_layout.ts":"src/profiles/json-layout.ts","layout.ts":"src/profiles/json-reference-layout.ts","recall_test.ts":"tests/recall.test.ts"}
def sha(b):return hashlib.sha256(b).hexdigest()
def encode(s):return s.encode("utf-8")
def load(p):return json.loads(p.read_text())
def compact(o):return json.dumps(o,separators=(",",":"),ensure_ascii=False)
def checkpin(p,pin):assert subprocess.check_output(["git","-C",str(p),"rev-parse","HEAD"]).decode().strip()==pin
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):return None
def get_zip(a):
    req=urllib.request.Request(f"https://api.github.com/repos/{REPO}/actions/artifacts/{a['id']}/zip",headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=30) as f:b=f.read(1000000)
    except urllib.error.HTTPError as e:
        if e.code!=302:raise RuntimeError("artifact status "+str(e.code))
        loc=e.headers["Location"];p=urllib.parse.urlparse(loc);assert p.scheme=="https" and p.hostname and not p.username and not p.password
        with urllib.request.urlopen(urllib.request.Request(loc),timeout=30) as f:b=f.read(1000000)
    assert len(b)==a["size"] and "sha256:"+sha(b)==a["digest"]
    z=zipfile.ZipFile(io.BytesIO(b));out={}
    for n in z.namelist():
        if n.endswith("/"):continue
        assert n.endswith(".json") and "/" not in n and n not in out and z.getinfo(n).file_size<=2000000
        out[n]=json.loads(z.read(n))
    return out
def capture_identity(c):
    raw=encode(c["raw"]);assert sha(raw)==c["record"]["sha256"] and len(raw)==c["record"]["bytes"]
    for a,v in c["views"].items():
        assert a==v["arm"] and v["raw_sha256"]==sha(raw) and v["raw_bytes"]==len(raw)
        assert v["shown_sha256"]==sha(encode(v["shown"])) and v["shown_bytes"]==len(encode(v["shown"]))
        if v["native_full_verified"]:assert v["native_full_sha256"]==sha(raw) and v["native_full_bytes"]==len(raw)
def page(s):return encode(s)[:6000].decode("utf-8",errors="ignore")
def frame(c,a,job):
    v=c["views"][a];body=page(v["shown"]);n=len(encode(body));total=v["shown_bytes"];r=c["record"];counts=r["counts"]
    return f"{job} shown output | exit {r['exit']} | {counts['passed']} pass, {counts['failed']} fail, {counts['skipped']} skip | bytes 0–{n} of {total} | next_offset {n if n<total else 'none'} | raw_bytes {v['raw_bytes']} | receipt {v['receipt'] or 'none'}\n"+body
# Incoming payloads stay in process memory and are never printed or versioned.
TEXTS=[];ROWS=[]
def add(study,slot,arm,actor,category,tier,text,**meta):
    i=len(ROWS);b=encode(text);row={"study":study,"slot":slot,"arm":arm,"actor":actor,"category":category,"tier":tier,"bytes":len(b),"sha256":sha(b),**meta}
    ROWS.append(row);TEXTS.append({"id":str(i),"text":text})
    return row
def request_text(l,s):
    a=l["action"]
    if a=="read":return compact({"action":"read","file":l["file"],"start":l["start"],"end":l["requested_end"]})
    if a in ("test","review"):return compact({"action":a})
    if a=="review_result":return compact(s["review"]["result"])
    if a=="finish" and s.get("finish"):return compact(s["finish"]["action"])
    return None
def reconstruct325():
    checkpoint=load(R325/"checkpoint.json");finish=load(R325/"finishes.json");metrics=load(R325/"metrics.json")["arms"];manifest=load(R325/"audit-summary.json")["manifest"]
    captures={};baseline=None
    for a in manifest:
        if a["mode"] not in ("offline","public"):continue
        z=get_zip(a)
        if a["mode"]=="offline":
            q=z["qualification.json"];assert q["head"]==a["head"] and int(q["run"])==a["run"] and q["qualified"]
            baseline=z["baseline.json"];capture_identity(baseline)
        else:
            p=z["public.json"];assert p["arm"]==a["arm"] and p["head"]==a["head"] and int(p["run"])==a["run"]
            capture_identity(p["capture"]);captures[a["arm"]]=p
    assert baseline and set(captures)=={"rtk","lean-cli","lean-mcp"}
    results=[]
    for arm,s in checkpoint["slots"].items():
        slot=s["slot"];metric=metrics[arm];base=(BASE/MAP["main.ts"]).read_bytes().decode()
        assert sha(encode(base))==s["start"]["source_sha256"]
        candidate=(P325/"scripts/agent-tasks/dot-native-matched/candidates"/(arm+".ts")).read_bytes().decode()
        final=finish[arm]
        assert sha(encode(candidate))==final["finish"]["candidate_sha256"]
        current=s["start"]["source_sha256"];num_edits=0;out_bytes=0;req_known=0;req_unknown=0
        for l in s["ledger"]:
            action=l["action"];agent=l["agent"];recipient=l.get("delivered_to",agent);msg=None
            if action=="read":
                f=l["file"]
                if f=="public_test.ts":src=(P325/"scripts/agent-tasks/dot-native-matched/cases/json-visible.ts").read_bytes().decode()
                elif f=="main.ts":
                    assert current in (s["start"]["source_sha256"],final["finish"]["candidate_sha256"])
                    src=base if current==s["start"]["source_sha256"] else candidate
                else:src=(BASE/MAP[f]).read_bytes().decode()
                lines=src.split("\n")
                msg=f"{f} lines {l['start']}–{l['end']} of {len(lines)}:\n"+"\n".join(lines[l["start"]-1:l["end"]])
            elif action=="edit":
                assert l["before_sha256"]==current
                current=l["after_sha256"];num_edits+=1
                msg=f"Edit applied exactly. Source SHA256 {current}; {4-num_edits} edits remaining."
            elif action=="test":
                p=captures[arm];assert int(p["run"])==l["run"] and p["candidate_sha256"]==current
                msg=frame(p["capture"],arm,l["job"])
            elif action=="review_result":
                msg=f"Independent read-only review result (candidate {s['review']['candidate_sha256']}):\n"+compact(s["review"]["result"])
            elif l["response_bytes"]==0:msg=""
            else:raise RuntimeError("unknown nonempty #325 broker message")
            assert len(encode(msg))==l["response_bytes"] and sha(encode(msg))==l["response_sha256"],(arm,l["seq"],action)
            out_bytes+=l["response_bytes"]
            if msg:add("325",slot,arm,recipient,action,"full_hash_verified_response",msg,seq=l["seq"],verified_digest=l["response_sha256"])
            rt=request_text(l,s)
            if rt is not None and len(encode(rt))==l["request_bytes"] and sha(encode(rt))==l["request_sha256"]:
                req_known+=l["request_bytes"];add("325",slot,arm,agent,action,"canonical_request_verified",rt,seq=l["seq"],verified_digest=l["request_sha256"])
            else:req_unknown+=l["request_bytes"]
        assert out_bytes==metric["broker_response_bytes"]
        assert current==final["finish"]["candidate_sha256"]
        bv=baseline["views"][arm];assert bv["shown_sha256"]==s["start"]["baseline_view_sha256"]
        add("325",slot,arm,"solver","initial_test_body","capture_backed_prompt_component",page(bv["shown"]),verified_digest=bv["shown_sha256"])
        if s.get("review"):
            v=captures[arm]["capture"]["views"][arm]
            add("325",slot,arm,"reviewer","review_test_body","capture_backed_prompt_component",page(v["shown"]),verified_digest=v["shown_sha256"])
        reviewer_response=sum(l["response_bytes"] for l in s["ledger"] if l.get("delivered_to",l["agent"])=="reviewer")
        results.append({"study":"325","slot":slot,"arm":arm,"fix":metric["verified_fix"],"total_measured_bytes":metric["total_measured_bytes"],
          "solver_measured_bytes":metric["initial_prompt_bytes"]+out_bytes-reviewer_response,
          "reviewer_measured_bytes":metric["reviewer_prompt_bytes"]+reviewer_response,"broker_response_bytes":out_bytes,
          "initial_prompt_bytes":metric["initial_prompt_bytes"],"reviewer_prompt_bytes":metric["reviewer_prompt_bytes"],
          "recorded_request_bytes":req_known+req_unknown,"canonical_request_unknown_bytes":req_unknown})
    assert sum(x["total_measured_bytes"] for x in results)==153668
    return results
def reconstruct326():
    manifest=load(R326/"artifact-manifest.json");starts={x["slot"]:x for f in ("R04-starts.json","R05-starts.json") for x in load(R326/f)}
    with (R326/"metrics.csv").open() as f:metrics=list(csv.DictReader(f))
    observed327={(x["task_id"],x["arm"],x["job"]):x for x in load(R327/"results.json")["rows"] if x["kind"]=="observed"}
    pre={};pub={}
    for a in manifest:
        if a["mode"] not in ("offline","public"):continue
        z=get_zip(a);t=a["task_id"]
        if a["mode"]=="offline":
            q=z["qualification.json"];assert q["head"]==a["head"] and int(q["run"])==a["run"] and q["task_id"]==t and q["qualified"]
            pre[t]={k:z[k+".json"] for k in ("preflight","repro")}
            for c in pre[t].values():capture_identity(c)
        else:
            p=z["public.json"];assert p["arm"]==a["arm"] and int(p["run"])==a["run"] and p["head"]==a["head"] and p["task_id"]==t
            capture_identity(p["capture"]);pub.setdefault((t,a["arm"]),[]).append(("test"+str(a["ordinal"]),p["capture"]))
    assert len(pre)==2 and sum(map(len,pub.values()))==9
    results=[]
    for m in metrics:
        t=m["task_id"];arm=m["arm"];slot=m["slot"];s=starts[slot];assert s["arm"]==arm and s["task_id"]==t
        initial_b=test_b=framed_b=review_b=0
        for job,c in pre[t].items():
            v=c["views"][arm];assert v["shown_sha256"]==s["initial_view_sha256"][job]
            body=page(v["shown"]);initial_b+=len(encode(body))
            add("326",slot,arm,"solver","initial_"+job+"_body","capture_backed_prompt_component",body,verified_digest=v["shown_sha256"],source_capture_sha256=c["record"]["sha256"])
        items=sorted(pub[(t,arm)])
        for job,c in items:
            v=c["views"][arm];body=page(v["shown"]);test_b+=len(encode(body));msg=frame(c,arm,job);framed_b+=len(encode(msg))
            r=observed327[(t,arm,job)];assert r["shown_sha256"]==v["shown_sha256"] and r["framed_first_bytes"]==len(encode(msg))
            # R05 Raw has a documented one-byte duration transcription discrepancy. Preserve
            # the original capture candidate separately and do not call it actual delivery.
            tier="capture_backed_framed_test"
            if slot=="R05-1":
                assert msg.count("8.16475\n")==1
                corrected=msg.replace("8.16475\n","8.164874\n")
                assert len(encode(corrected))==len(encode(msg))+1
                add("326",slot,arm,"solver",job+"_capture_original","capture_original_not_delivered",msg,source_capture_sha256=c["record"]["sha256"])
                msg=corrected;framed_b+=1;tier="documented_relay_reconstruction"
            add("326",slot,arm,"solver",job,tier,msg,source_capture_sha256=c["record"]["sha256"],expected_327_original_framed_tokens=r["framed_first_tokens"])
        v=items[-1][1]["views"][arm];body=page(v["shown"]);review_b=len(encode(body))
        add("326",slot,arm,"reviewer","latest_test_body","capture_backed_prompt_component",body,verified_digest=v["shown_sha256"])
        for k,n in [("initial_body_first_page_bytes",initial_b),("test_body_first_page_bytes",test_b),("test_result_response_bytes",framed_b),("review_test_body_first_page_bytes",review_b)]:assert int(m[k])==n,(slot,k,n,m[k])
        reviewer_bytes=int(m["review_prompt_bytes"])+int(m["reviewer_source_read_bytes"])
        results.append({"study":"326","slot":slot,"arm":arm,"fix":m["external_pass"]=="true","total_measured_bytes":int(m["measured_input_bytes"]),
            "solver_measured_bytes":int(m["measured_input_bytes"])-reviewer_bytes,"reviewer_measured_bytes":reviewer_bytes,
            "solver_source_read_bytes":int(m["solver_source_read_bytes"]),"reviewer_source_read_bytes":int(m["reviewer_source_read_bytes"]),
            "test_result_response_bytes":framed_b,"initial_body_bytes":initial_b,"review_body_bytes":review_b,"transfer_faults":int(m["transfer_faults"])})
    assert sum(x["total_measured_bytes"] for x in results)==273979
    return results
def main():
    for p,pin in ((P325,PIN325),(P326,PIN326),(P327,PIN327),(BASE,BASE325)):checkpin(p,pin)
    task_totals=reconstruct325()+reconstruct326()
    p=subprocess.run(["node",str(ROOT/"tokenize.cjs")],input=encode(compact(TEXTS)),capture_output=True,check=True,timeout=120)
    available=json.loads(p.stdout);assert len(available)==len(ROWS)
    for x,r in zip(available,ROWS):
        assert x["id"]==str(ROWS.index(r)) and x["sha256"]==r["sha256"] and x["bytes"]==r["bytes"]
        r["proxy_tokens"]=x["tokens"]
        if r.get("expected_327_original_framed_tokens") is not None and r["tier"]=="capture_backed_framed_test":assert r["proxy_tokens"]==r["expected_327_original_framed_tokens"]
    result={"schema":"historical-partial-broker-reconstruction-v1","native_total_tokens":None,"native_bill":None,"external_inference_calls":0,
            "source_heads":[PIN325,PIN326,PIN327],"tokenizer":{"name":"@dqbd/tiktoken","version":"1.0.22","encoding":"o200k_base","sha256":"67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1"},
            "tasks":task_totals,"rows":ROWS}
    out=Path("historical-reconstruction-output");out.mkdir(exist_ok=True)
    (out/"results.json").write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
    print("HISTORICAL RECONSTRUCTION "+json.dumps(result,sort_keys=True,separators=(",",":")),flush=True)
if __name__=="__main__":main()
