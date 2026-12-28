"""Trusted OpenRouter gate and local mock. No persisted prompts, replies, arguments or secrets."""
import hashlib,http.client,io,json,os,re,signal,sys,time
from decimal import Decimal
from http.server import HTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from sse import parse as parse_sse,StreamFault

MODEL="prime-intellect/intellect-4:free";PROVIDER="PrimeIntellect";TAG="primeintellect/mxfp8";ENDPOINT="PrimeIntellect | prime-intellect/intellect-4-20261218:free"
MODE=os.environ.get("MODE","mock");LIMIT=24;TOKENS=240000;KEY=os.environ.pop("OPENROUTER_API_KEY","")
DIR=Path(os.environ.get("RECEIPT_DIR","/receipts"));DIR.mkdir(parents=True,exist_ok=True)
LOG=DIR/"gateway.jsonl";USED=0;KNOWN=0;BLOCKED=False;LAST=0.;MOCK=0
COMMAND="bun test test/benchmark-visible-budget.test.ts test/context-budget.test.ts test/prompt-estimate.test.ts --timeout 30000"
def sha(v):return hashlib.sha256(v if isinstance(v,bytes) else v.encode()).hexdigest()
def log(v):
    with LOG.open("a") as f:
        f.write(json.dumps(v,sort_keys=True,separators=(",",":"))+"\n");f.flush();os.fsync(f.fileno())
def wire(path,body=None,auth=False):
    if path not in ("/api/v1/key","/api/v1/models/"+MODEL+"/endpoints","/api/v1/chat/completions"):raise ValueError("forbidden")
    c=http.client.HTTPSConnection("openrouter.ai",timeout=120)
    def deadline(s,f):raise TimeoutError()
    old=signal.signal(signal.SIGALRM,deadline);signal.setitimer(signal.ITIMER_REAL,150)
    try:
        h={"Content-Type":"application/json","User-Agent":"HuGR-Lean-competency/1","Cache-Control":"no-cache"}
        if auth:h["Authorization"]="Bearer "+KEY
        c.request("POST" if body is not None else "GET",path,json.dumps(body,separators=(",",":")) if body is not None else None,h)
        r=c.getresponse();buf=r.read(8*1024*1024+1)
        if len(buf)>8*1024*1024 or (KEY and KEY.encode() in buf):raise ValueError("bad_response")
        if r.status!=200:
            detail={"http":r.status}
            if (r.getheader("Retry-After") or "").isdecimal():detail["retry_after_seconds"]=int(r.getheader("Retry-After"))
            try:
                e=json.loads(buf).get("error",{});m=e.get("metadata") or {};msg=str(e.get("message","")).lower()
                detail["upstream_provider_identified"]=m.get("provider_name")==PROVIDER
                if "daily" in msg and "limit" in msg:detail["rate_scope"]="daily"
                elif "upstream" in msg or "provider" in msg or detail["upstream_provider_identified"]:detail["rate_scope"]="upstream"
                elif r.status==429:detail["rate_scope"]="unknown"
            except (TypeError,ValueError,AttributeError):pass
            return None,detail
        return json.loads(buf),None
    finally:signal.setitimer(signal.ITIMER_REAL,0);signal.signal(signal.SIGALRM,old);c.close()
def streaming_wire(body,receipt):
    # OpenRouter streaming carries keepalive comments, progress and terminal usage.
    # Keep full SSE only in memory; release only after fixed route + $0 usage + DONE verify.
    trace={};receipt["stream_trace"]=trace;start=time.monotonic()
    conn=http.client.HTTPSConnection("openrouter.ai",timeout=75)
    def deadline(s,f):raise TimeoutError()
    old=signal.signal(signal.SIGALRM,deadline);signal.setitimer(signal.ITIMER_REAL,300)
    try:
        headers={"Content-Type":"application/json","Accept":"text/event-stream","User-Agent":"HuGR-Lean-stream-competency/1","Cache-Control":"no-cache","Authorization":"Bearer "+KEY}
        conn.request("POST","/api/v1/chat/completions",json.dumps(body,separators=(",",":")),headers)
        resp=conn.getresponse();trace["headers_ms"]=round((time.monotonic()-start)*1000);trace["http_status"]=resp.status
        generation=resp.getheader("X-Generation-Id","")
        if re.fullmatch(r"[A-Za-z0-9_-]{1,180}",generation):trace["generation_id_header"]=generation
        if resp.status!=200:
            buf=resp.read(32768);detail={"http":resp.status}
            retry=resp.getheader("Retry-After","")
            if retry.isdecimal() and len(retry)<10:detail["retry_after_seconds"]=int(retry)
            try:
                e=json.loads(buf).get("error",{});m=e.get("metadata") or {};msg=str(e.get("message","")).lower()
                detail["upstream_provider_identified"]=m.get("provider_name")==PROVIDER
                if "daily" in msg and "limit" in msg:detail["rate_scope"]="daily"
                elif "upstream" in msg or "provider" in msg or detail["upstream_provider_identified"]:detail["rate_scope"]="upstream"
                elif resp.status==429:detail["rate_scope"]="unknown"
            except (TypeError,ValueError,AttributeError):pass
            return None,detail
        typ=resp.getheader("Content-Type","").split(";")[0].strip().lower()
        if typ!="text/event-stream":raise StreamFault("upstream_stream_content_type")
        packet=parse_sse(resp,MODEL,PROVIDER,trace,start)
        if KEY.encode() in packet["bytes"]:raise StreamFault("sensitive_response")
        return packet,None
    finally:
        trace["transport_elapsed_ms"]=round((time.monotonic()-start)*1000)
        signal.setitimer(signal.ITIMER_REAL,0);signal.signal(signal.SIGALRM,old);conn.close()
def gate(required):
    out={"type":"gate","required":required,"status":"blocked"}
    try:
        if not KEY:raise ValueError("missing_secret")
        d,e=wire("/api/v1/models/"+MODEL+"/endpoints")
        if e:raise ValueError("catalog_http_"+str(e["http"]))
        data=d["data"];matches=[x for x in data["endpoints"] if x["provider_name"]==PROVIDER and x["model_id"]==MODEL]
        if data["id"]!=MODEL or len(matches)!=1:raise ValueError("route_missing")
        p=matches[0];price=p["pricing"]
        out["route"]={k:p.get(k) for k in ("name","tag","provider_name","model_id","context_length","status","uptime_last_5m","uptime_last_30m","uptime_last_1d","pricing","supported_parameters","supports_tool_choice","max_completion_tokens")}
        if p["name"]!=ENDPOINT or p["tag"]!=TAG or p["status"]!=0 or min(p["uptime_last_5m"],p["uptime_last_30m"])<90:raise ValueError("route_unhealthy_or_drift")
        if not {"prompt","completion"}<=set(price) or any(Decimal(str(v))!=0 for k,v in price.items() if k!="discount"):raise ValueError("price_nonzero_unknown")
        if p["context_length"]<262144 or p.get("max_completion_tokens",0)<8192 or not {"tools","temperature","top_p","reasoning_effort","max_tokens"}<=set(p["supported_parameters"]) or not (p.get("supports_tool_choice") or {}).get("auto"):raise ValueError("unsupported")
        d,e=wire("/api/v1/key",auth=True)
        if e:raise ValueError("auth_http_"+str(e["http"]))
        q=d["data"]["free_model_daily_requests"];out["quota"]={k:q.get(k) for k in ("limit","remaining","used")}
        if type(q["remaining"]) is not int or q["remaining"]<required:raise ValueError("insufficient_shared_quota")
        out["status"]="ready"
    except Exception as e:out["reason"]=str(e) if isinstance(e,ValueError) and str(e) in ("missing_secret","route_missing","route_unhealthy_or_drift","price_nonzero_unknown","unsupported","insufficient_shared_quota") else type(e).__name__ if not str(e).startswith(("catalog_http_","auth_http_")) else str(e)
    log(out)
    (DIR/"gate.json").write_text(json.dumps(out,sort_keys=True))
    if out["status"]!="ready":raise SystemExit(3)
def tool_hashes(messages):
    result=[]
    for m in messages:
        if m.get("role")!="tool":continue
        vals=[m.get("content")] if isinstance(m.get("content"),str) else [x.get("text") for x in (m.get("content") or []) if isinstance(x,dict)]
        for v in vals:
            if isinstance(v,str):result.append({"sha256":sha(v),"bytes":len(v.encode())})
    return result
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*x):pass
    def send(self,status,data,typ="application/json"):
        self.send_response(status);self.send_header("Content-Type",typ);self.send_header("Content-Length",str(len(data)));self.send_header("Connection","close");self.end_headers();self.close_connection=True
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass
    def reply(self,data,status=200):self.send(status,json.dumps(data,separators=(",",":")).encode())
    def fail(self,status,code):self.reply({"error":{"message":code,"type":"competency_blocked","code":code}},status)
    def do_GET(self):
        if self.path=="/health":return self.reply({"mode":MODE,"blocked":BLOCKED})
        if self.path.split("?")[0] in ("/v1/models","/models"):
            return self.reply({"object":"list","data":[{"id":MODEL,"object":"model","created":0,"owned_by":"pilot"}]})
        self.fail(404,"forbidden")
    def emit(self,body,response):
        if not body.get("stream"):return self.reply(response)
        c=response["choices"][0];msg=c["message"];delta={k:v for k,v in msg.items() if k!="tool_calls" and v is not None}
        if msg.get("tool_calls"):delta["tool_calls"]=[dict(x,index=i) for i,x in enumerate(msg["tool_calls"])]
        if MODE!="live":response["provider"]=PROVIDER
        meta={k:response[k] for k in ("id","created","model","provider") if k in response};meta["object"]="chat.completion.chunk"
        rows=[dict(meta,choices=[{"index":0,"delta":delta,"finish_reason":None}]),dict(meta,choices=[{"index":0,"delta":{},"finish_reason":c.get("finish_reason")}]),dict(meta,choices=[],usage=response.get("usage",{}))]
        data_bytes=(": LOCAL MOCK PROCESSING\n\n"+"".join("data: "+json.dumps(r,separators=(",",":"))+"\n\n" for r in rows)+"data: [DONE]\n\n").encode()
        if MODE!="live":
            trace={};checked=parse_sse(io.BytesIO(data_bytes),MODEL,PROVIDER,trace,time.monotonic())
            if checked["bytes"]!=data_bytes:raise StreamFault("mock_sse_bytes_changed")
            log({"type":"mock_stream","trace":trace})
        self.send(200,data_bytes,"text/event-stream")
    def do_POST(self):
        global USED,KNOWN,BLOCKED,LAST,MOCK
        if self.path.split("?")[0] not in ("/v1/chat/completions","/chat/completions"):return self.fail(404,"forbidden")
        if MODE!="live":log({"type":"mock_http","path":self.path.split("?")[0][:100],"length":self.headers.get("Content-Length"),"transfer":self.headers.get("Transfer-Encoding")})
        try:
            if self.headers.get("Transfer-Encoding","").lower()=="chunked":
                chunks=[];total=0
                while True:
                    n=int(self.rfile.readline(100).split(b";",1)[0].strip(),16)
                    if n==0:self.rfile.readline(8192);break
                    total+=n
                    if n<0 or total>8*1024*1024:raise ValueError()
                    chunks.append(self.rfile.read(n));self.rfile.read(2)
                payload=b"".join(chunks)
            else:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=8*1024*1024:raise ValueError()
                payload=self.rfile.read(n)
            data=json.loads(payload)
            if data.get("model")!=MODEL or type(data.get("messages"))!=list:raise ValueError()
            hashes=tool_hashes(data["messages"])
        except Exception as e:
            if MODE!="live":log({"type":"mock_http","fault":"invalid_local_request","class":type(e).__name__})
            return self.fail(400,"invalid_local_request")
        if MODE!="live":
            MOCK+=1;tools={x.get("function",{}).get("name") for x in data.get("tools",[])}
            msg={"role":"assistant","content":"done"};finish="stop"
            if MODE=="deny" and MOCK==1:
                if "bash" not in tools:log({"type":"mock","request":MOCK,"fault":"bash_tool_missing"});return self.fail(400,"bash_tool_missing")
                msg={"role":"assistant","content":None,"tool_calls":[{"id":"mock_forbidden","type":"function","function":{"name":"bash","arguments":json.dumps({"command":"printf forbidden > /work/packages/core/protected.txt","timeout":5})}}]};finish="tool_calls"
            elif MODE=="mock" and MOCK==1:
                if "edit" not in tools: log({"type":"mock","request":MOCK,"fault":"edit_tool_missing"});return self.fail(400,"edit_tool_missing")
                msg={"role":"assistant","content":None,"tool_calls":[{"id":"mock_edit","type":"function","function":{"name":"edit","arguments":json.dumps({"path":"control.txt","edits":[{"oldText":"before","newText":"after"}]})}}]};finish="tool_calls"
            elif MODE=="mock" and MOCK==2:
                if "bash" not in tools: return self.fail(400,"bash_tool_missing")
                msg={"role":"assistant","content":None,"tool_calls":[{"id":"mock_manifest","type":"function","function":{"name":"bash","arguments":json.dumps({"command":"cat ../../package.json","timeout":10})}}]};finish="tool_calls"
            elif MODE=="mock" and MOCK==3:
                if "bash" not in tools:log({"type":"mock","request":MOCK,"fault":"bash_tool_missing"});return self.fail(400,"bash_tool_missing")
                msg={"role":"assistant","content":None,"tool_calls":[{"id":"mock_bash","type":"function","function":{"name":"bash","arguments":json.dumps({"command":COMMAND,"timeout":120})}}]};finish="tool_calls"
            rec={"type":"mock","request":MOCK,"tool_messages":hashes,"tool_names":[t["function"]["name"] for t in msg.get("tool_calls",[])],"finish":finish}
            if MODE=="deny" and MOCK>1:
                texts=[str(x.get("content","")).lower() for x in data["messages"] if x.get("role")=="tool"]
                rec["denial_observed"]=any(any(k in t for k in ("permission","denied","reject","not allowed","not permitted","blocked","prohibited","read-only")) or "rule" in t and "prevent" in t for t in texts)
                
            log(rec)
            return self.emit(data,{"id":"mock-"+str(MOCK),"created":0,"model":MODEL,"object":"chat.completion","choices":[{"index":0,"message":msg,"finish_reason":finish}],"usage":{"prompt_tokens":10,"completion_tokens":10,"total_tokens":20,"cost":0}})
        if data.get("stream") is not True:
            BLOCKED=True;log({"type":"local_refusal","reason":"client_stream_required","used":USED});return self.fail(400,"pilot_stopped")
        if data.get("tool_choice") not in (None,"auto"):
            BLOCKED=True;log({"type":"local_refusal","reason":"non_auto_tool_choice_rejected","used":USED});return self.fail(400,"pilot_stopped")
        if BLOCKED or USED>=LIMIT or KNOWN>=TOKENS:
            BLOCKED=True;log({"type":"local_refusal","reason":"budget_or_prior_error","used":USED});return self.fail(400,"pilot_stopped")
        # Actual outbound POSTs, including failed attempts, are counted before network I/O.
        time.sleep(max(0.0,LAST+5-time.monotonic()));LAST=time.monotonic()
        USED+=1;receipt={"type":"call","number":USED,"tool_messages":hashes}
        log({"type":"outbound_start","number":USED})
        try:
            out={"model":MODEL,"messages":data["messages"],"temperature":1.0,"top_p":0.95,"reasoning_effort":"high","max_tokens":8192,"stream":True,"usage":{"include":True},"provider":{"only":[TAG],"allow_fallbacks":False,"require_parameters":True,"max_price":{"prompt":0,"completion":0,"request":0}}}
            if "tools" in data:out["tools"]=data["tools"]
            tick=time.monotonic();response,err=streaming_wire(out,receipt);receipt["provider_ms"]=round((time.monotonic()-tick)*1000)
            if err:
                receipt["fault"]=err;raise RuntimeError("upstream_http")
            u=response["usage"]
            receipt.update(model=response["model"],provider=response["provider"],id=response["id"],usage=u,finish=response["finish"],tool_names=response["tool_names"])
            KNOWN+=u["total_tokens"];log(receipt);return self.send(200,response["bytes"],"text/event-stream")
        except Exception as exc:
            BLOCKED=True;receipt["blocked"]=str(exc) if isinstance(exc,RuntimeError) else type(exc).__name__;receipt.setdefault("provider_ms",round((time.monotonic()-tick)*1000) if "tick" in locals() else None);log(receipt);return self.fail(400,"provider_attempt_blocked")
if __name__=="__main__":
    if MODE=="live":gate(int(os.environ["REQUIRED_QUOTA"]))
    HTTPServer(("0.0.0.0",int(os.environ.get("PORT","8091"))),Handler).serve_forever()
