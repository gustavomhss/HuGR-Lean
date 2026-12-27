"""Measure immutable observation treatments. Only sanitized values written."""
import argparse,json,os,pathlib,re,shlex,socket,subprocess,tempfile,sys
from collections import Counter
from rubric import facts,visible,diagnostic,sha,compact,eligible
from adapters import Context,Ineligible,parse_rtk_list
P=pathlib.Path
ROOT=P(__file__).resolve().parent
W=P(os.environ["GITHUB_WORKSPACE"]);D=W/"docs/benchmark/evidence-atlas"
def read(p):return json.loads(p.read_text())
def write(p,obj):p.write_text(json.dumps(obj,sort_keys=True,indent=2,ensure_ascii=False)+"\n")
class Tokenizer:
    def __init__(self,tools):
        self.p=subprocess.Popen(["node",str(ROOT/"tokenize.cjs")],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,env={**os.environ,"ATLAS_NPM":str(tools/"npm")},bufsize=1)
    def count(self,b):
        text=b.decode("utf-8",errors="strict")
        self.p.stdin.write(json.dumps(text,ensure_ascii=False)+"\n");self.p.stdin.flush()
        r=json.loads(self.p.stdout.readline())
        if r.get("error") or r["bytes"]!=len(b) or r["sha256"]!=sha(b):raise Ineligible("tokenization_failed")
        return r
    def close(self):
        self.p.stdin.close();self.p.wait(timeout=20)
        if self.p.returncode!=0:raise RuntimeError("tokenizer exit")
def pct(a,b):return a/b if b else None
def count_visible(labels,text):
    have=visible(labels,text)
    by=Counter(x["kind"] for x in labels if x["sha256"] in have)
    return have,dict(by)
def page(b):return b[:6000].decode("utf-8",errors="ignore").encode()
def op_result(ctx,policy,cue,tok,labels,initial,ic):
    x=ctx.retrieve(policy,cue)
    if not x:return None
    v=x["response"]
    try:
        response=tok.count(v);request=tok.count(x["request"].encode())
        hv=visible(labels,v.decode())
    except (UnicodeError,Ineligible):return {"status":"invalid_utf8_or_tokenization"}
    discovery=None;dt=0
    if ctx.listing:
        args,p,t=ctx.listing
        disc_req=tok.count(shlex.join([P(args[0]).name,*args[1:]]).encode());disc_resp=tok.count(p.stdout+p.stderr)
        discovery={"request":disc_req,"response":disc_resp,"exit":p.returncode,"seconds":t}
        dt=disc_req["tokens"]+disc_resp["tokens"]
    body=initial|hv;diags={f["sha256"] for f in diagnostic(labels)}
    r={"status":"returned" if x["exit"] in (0,1) else "retrieval_error","kind":x["kind"],"exit":x["exit"],"seconds":x["seconds"],"request":request,"response":response,
       "additional_tokens":request["tokens"]+response["tokens"]+dt,"conditional_total_tokens":ic["tokens"]+request["tokens"]+response["tokens"]+dt,"discovery":discovery,
       "visible_union":len(body),"diagnostic_union":len(body&diags),"new_literals":len(hv-initial),"response_exact_raw":sha(v)==ctx.row["raw_sha256"],"archive_payload_exact":None}
    if x["archive_exact_payload"] is not None:r["archive_payload_exact"]=sha(x["archive_exact_payload"])==ctx.row["raw_sha256"]
    return r
def analyze(arm,tools,raw,row,tok):
    labels,stats=facts(raw,row["stratum"])
    assert sha(raw)==row["raw_sha256"] and stats==row["rubric"] and eligible(raw) is None
    assert len(visible(labels,raw.decode()))==len(labels)
    diag={x["sha256"] for x in diagnostic(labels)}
    base={"id":row["id"],"arm":arm,"stratum":row["stratum"],"kind":row["kind"],"original_exit":row["exit"],"raw_sha256":row["raw_sha256"],
          "raw":tok.count(raw),"labels":len(labels),"diagnostic_labels":len(diag),"rubric_digest":stats["digest"],"selected_by_kind":stats["selected_by_kind"]}
    try:
        with tempfile.TemporaryDirectory(prefix="atlas-replay-") as td:
            ctx=Context(arm,P(td),tools,raw,row)
            body,err,ex,seconds=ctx.present()
            shown=body+err;view=shown.decode("utf-8",errors="strict")
            metric=tok.count(shown);bm=tok.count(body);em=tok.count(err);pm=tok.count(page(shown))
            have,by=count_visible(labels,view);first,first_by=count_visible(labels,page(shown).decode())
            base.update({"status":"measured","mode":ctx.mode,"adapter_exit":ex,"seconds":seconds,
                         "initial":metric,"stdout":bm,"stderr":em,"first_page":pm,"body_exact_raw":body==raw,"presentation_exact_raw":shown==raw,
                         "initial_visible":len(have),"initial_diagnostic_visible":len(have&diag),"initial_visible_by_kind":by,
                         "first_visible":len(first),"first_diagnostic_visible":len(first&diag),"first_visible_by_kind":first_by,
                         "literal_coverage":pct(len(have),len(labels)),"diagnostic_coverage":pct(len(have&diag),len(diag)),
                         "first_literal_coverage":pct(len(first),len(labels)),"first_diagnostic_coverage":pct(len(first&diag),len(diag))})
            # For unchanged body no retrieval is required; never force recall.
            if body!=raw:
                try:ctx.find_receipt(view)
                except (Ineligible,UnicodeError):pass
            base["receipt_available"]=bool(ctx.receipt or ctx.receipt_file);base["receipt_discoverability"]=("listing" if base["receipt_available"] else "listing_no_receipt") if ctx.listing else "visible" if base["receipt_available"] else "none"
            if ctx.listing:
                q,p,t=ctx.listing;request=tok.count(shlex.join([P(q[0]).name,*q[1:]]).encode());response=tok.count(p.stdout+p.stderr)
                base["discovery_probe"]={"request":request,"response":response,"exit":p.returncode,"seconds":t,"receipt_found":base["receipt_available"],"tokens":request["tokens"]+response["tokens"]}
            if body==raw:base["full_original_status"]="already_available"
            elif not base["receipt_available"]:base["full_original_status"]="no_qualified_native_retrieval"
            else:base["full_original_status"]="not_verified"
            recovery={}
            if base["receipt_available"]:
                cue=re.search(r"(?i)\b(?:error|fail(?:ed|ure)?|warning|panic|assertion|test)\b",view)
                absent=[x for x in diagnostic(labels) if x["sha256"] not in have and len(x["text"])<=160]
                # Each scenario independently adds initial + discovery + one native operation.
                # Repeated identical operation requests are alternatives, not cumulative costs.
                for policy,query in [("default",None),("visible_query",cue[0] if cue and absent else None),
                                     ("privileged_query",absent[0]["text"] if absent else None),("full",None)]:
                    if policy.endswith("query") and query is None:continue
                    try:
                        rr=op_result(ctx,policy,query,tok,labels,have,metric)
                        if rr:recovery[policy]=rr
                    except (Ineligible,UnicodeError,OSError):recovery[policy]={"status":"unavailable"}
                full=recovery.get("full",{})
                if full.get("response_exact_raw") or full.get("archive_payload_exact"):
                    base["full_original_status"]="exact_native_recovery"
                elif full.get("status")=="returned":
                    base["full_original_status"]="native_result_not_exact"
            base["recovery"]=recovery
    except UnicodeError:base.update({"status":"unavailable","reason":"non_utf8_adapter_result"})
    except Ineligible as e:
        base.update({"status":"unavailable","reason":str(e)})
    except (ValueError,KeyError,OSError,subprocess.SubprocessError) as e:base.update({"status":"unavailable","reason":"adapter_operational_"+type(e).__name__})
    return base
def edge_rows(arm,tools,tok):
    # Synthetic controls, never pooled with original corpus. No historical command is run.
    pass_body=("TAP version 13\n"+"".join(f"ok {i} - silent testcase {i}\n  ---\n  duration_ms: 0.123\n  ...\n" for i in range(1,101))+"1..100\n# tests 100\n# suites 0\n# pass 100\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n# duration_ms 12.3\n").encode()
    fail_body=pass_body.replace(b"ok 70 - silent testcase 70\n",b"not ok 70 - failed control assertion\n  error: expected 12 actual 13\n").replace(b"# pass 100",b"# pass 99").replace(b"# fail 0",b"# fail 1")
    cases=[("edge-short",b"ok\n",0,["cat","atlas-ci-capture.log"],"small","archived_ci_log_read"),("edge-tap-pass",pass_body,0,["node","--test","--test-reporter=tap","demo.test.js"],"tests","native_command_capture"),("edge-tap-fail",fail_body,1,["node","--test","--test-reporter=tap","demo.test.js"],"tests","native_command_capture"),("edge-unknown",b"unrecognized marker\n"*150,7,["atlas-unknown","--demo"],"small","native_command_capture")]
    # Each frozen command family is exercised using synthetic payload and argv only; no genuine corpus bytes read.
    cases += [("edge-family-"+x, pass_body, 0, args, "tests" if x in ("go","python","cargo","bash") else "search", "native_command_capture") for x,args in [("go",["go","test","-v","./..."]),("python",["python","-m","pytest","-v","tests"]),("cargo",["cargo","test","--lib"]),("bash",["bash","bin/bats","--formatter","tap","test/formatter.bats"]),("git",["git","log","-20","--oneline"])]]
    # Use the actual pinned Node reporter on a newly generated benign test fixture to
    # qualify native TAP grammar/receipts; these are separate from all 120 corpus captures.
    with tempfile.TemporaryDirectory(prefix="atlas-edge-node-") as td:
        for failed in (False,True):
            code="const {test}=require('node:test');const assert=require('node:assert/strict');\n"+"\\n".join([])
            code+="\n".join(f"test('synthetic case {i}',()=>assert.equal({i},{i+1 if failed and i==70 else i}));" for i in range(1,101))
            fn=P(td)/"demo.test.cjs";fn.write_text(code)
            argv=["node","--test","--test-reporter=tap","demo.test.cjs"]
            result=subprocess.run(argv,cwd=td,capture_output=True,timeout=30)
            assert result.returncode==int(failed) and not result.stderr
            assert eligible(result.stdout) is None
            cases.append(("edge-native-node-tap-"+("fail" if failed else "pass"),result.stdout,result.returncode,argv,"tests","native_command_capture"))
    def one(c):
        i,b,e,a,s,k=c
        _,st=facts(b,s);row={"id":i,"argv":a,"raw_sha256":sha(b),"raw_bytes":len(b),"exit":e,"stratum":s,"kind":k,"rubric":st}
        return analyze(arm,tools,b,row,tok)
    assert eligible(bytes([255,254]))=="invalid_utf8"
    assert parse_rtk_list("HASH COMMAND LINES HIDDEN ORIG EXIT TRUNC\n0123456789abcdef test 10 2 200 1")=="0123456789abcdef"
    assert parse_rtk_list("(no recall entries)") is None
    assert parse_rtk_list("0123456789abcdef test\nfedcba9876543210 test") is None
    rows=[one(c) for c in cases]
    # l0 isolated forward/reverse cold replay: compare stability of outcome and marker counts, not random path strings.
    parity=None
    if arm=="l0":
        rev=[one(c) for c in reversed(cases[1:3])]
        fields=("status","reason","body_exact_raw","initial_visible","initial_diagnostic_visible","full_original_status","adapter_exit")
        prior={r["id"]:r for r in rows}
        parity=all(r["status"]=="measured" and prior[r["id"]]["status"]=="measured" and all(r.get(f)==prior[r["id"]].get(f) for f in fields) for r in rev)
    return {"arm":arm,"synthetic_only":True,"invalid_utf8_admission_rejected":True,"rows":rows,"l0_cold_reverse_parity":parity}
def main():
    a=argparse.ArgumentParser();a.add_argument("--arm",required=True);a.add_argument("--tools",required=True);a.add_argument("--mode",choices=["edge","real"],required=True);a.add_argument("--raw-dir");a.add_argument("--out",required=True);args=a.parse_args()
    assert os.readlink("/proc/self/ns/net")!=os.environ["ATLAS_PARENT_NETNS"]
    assert sorted(x[1] for x in socket.if_nameindex())==["lo"]
    assert not any(x.split()[1]=="00000000" for x in open("/proc/net/route").read().splitlines()[1:] if len(x.split())>1)
    assert not any(x.split()[0]=="0"*32 and x.split()[1]=="00" and x.split()[-1]!="lo" for x in open("/proc/net/ipv6_route").read().splitlines() if len(x.split())>1)
    out=P(args.out);out.mkdir();tools=P(args.tools);inst=read(tools/"install.json")
    if inst["status"]!="installed":
        result={"arm":args.arm,"mode":args.mode,"status":"tool_unavailable","installation_reason":inst.get("reason"),"rows":[]}
        if args.mode=="real":
            m=read(D/"raw-manifest.json");result["rows"]=[{"id":r["id"],"arm":args.arm,"stratum":r["stratum"],"status":"tool_unavailable","reason":inst.get("reason"),"raw_sha256":r["raw_sha256"]} for r in m["slots"]]
        write(out/"result.json",result);return
    tok=Tokenizer(tools)
    try:
        if args.mode=="edge":
            result=edge_rows(args.arm,tools,tok);result["mode"]="edge";result["status"]="checked"
        else:
            m=read(D/"raw-manifest.json");assert m["raw_only"] and m["planned"]==120
            rawdir=P(args.raw_dir);rs=[]
            for r in m["slots"]:
                if r["status"]!="complete":
                    rs.append({"id":r["id"],"arm":args.arm,"stratum":r["stratum"],"status":"raw_ineligible","reason":r["status"],"raw_sha256":r["raw_sha256"]});continue
                b=(rawdir/(r["id"]+".bin")).read_bytes();x=analyze(args.arm,tools,b,r,tok);rs.append(x)
                with (out/"journal.jsonl").open("a") as f:
                    f.write(compact(x)+"\n");f.flush();os.fsync(f.fileno())
                print("ATLAS SLOT "+args.arm+" "+r["id"]+" "+x["status"],flush=True)
            result={"arm":args.arm,"mode":"real","status":"checked","rows":rs}
        result["offline_namespace_verified"]=True;result["new_inference_calls"]=0
        write(out/"result.json",result)
        print("ATLAS "+args.mode+" "+args.arm+" "+compact(dict(Counter(x["status"] for x in result["rows"]))),flush=True)
    finally:tok.close()
if __name__=="__main__":main()
