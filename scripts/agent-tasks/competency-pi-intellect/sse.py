"""Bounded, in-memory OpenRouter Chat Completions SSE validation. No persisted model text."""
import hashlib,io,json,re,time
MAX_BYTES=8*1024*1024
class StreamFault(RuntimeError):
    pass
def parse(stream,model,provider,trace,start):
    raw=bytearray();parts=[];seen_model=False;actual_model=None;seen_provider=False;usage=None;finish=None;gen_id=None;names={};done=False
    trace.update(sse_comments=0,sse_events=0,content_events=0,first_data_ms=None,first_content_ms=None)
    def elapsed():return round((time.monotonic()-start)*1000)
    def event():
        nonlocal seen_model,actual_model,seen_provider,usage,finish,gen_id,done
        payload=b"\n".join(parts);parts.clear()
        if payload==b"[DONE]":done=True;return
        try:v=json.loads(payload)
        except (ValueError,UnicodeError):raise StreamFault("malformed_sse_json") from None
        if not isinstance(v,dict):raise StreamFault("malformed_sse_payload")
        trace["sse_events"]+=1
        if trace["first_data_ms"] is None:trace["first_data_ms"]=elapsed()
        trace["last_data_ms"]=elapsed()
        if v.get("error"):
            e=v["error"]
            if isinstance(e,dict) and type(e.get("code")) is int:trace["stream_error_code"]=e["code"]
            raise StreamFault("upstream_sse_error")
        if v.get("model") is not None:
            allowed={model}
            if model=="prime-intellect/intellect-4:free":allowed.add("prime-intellect/intellect-4-20261218:free")
            if v["model"] not in allowed or actual_model is not None and v["model"]!=actual_model:raise StreamFault("stream_model_drift")
            actual_model=v["model"];seen_model=True
        if v.get("provider") is not None:
            if not isinstance(v["provider"],str) or v["provider"].casefold()!=provider.casefold():raise StreamFault("stream_provider_drift")
            seen_provider=True
        if v.get("id") is not None:
            if not isinstance(v["id"],str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,180}",v["id"]):raise StreamFault("stream_generation_id")
            if gen_id and gen_id!=v["id"]:raise StreamFault("stream_generation_id_drift")
            gen_id=v["id"]
        for ch in v.get("choices") or []:
            if not isinstance(ch,dict) or ch.get("index")!=0:raise StreamFault("unsupported_stream_choices")
            d=ch.get("delta") or {}
            if not isinstance(d,dict):raise StreamFault("invalid_stream_delta")
            if any(d.get(k) for k in ("content","reasoning","reasoning_details","reasoning_content","tool_calls")):
                trace["content_events"]+=1
                if trace["first_content_ms"] is None:trace["first_content_ms"]=elapsed()
                trace["last_content_ms"]=elapsed()
            if ch.get("finish_reason") is not None:
                if finish is not None and finish!=ch["finish_reason"]:raise StreamFault("conflicting_finish")
                finish=ch["finish_reason"]
                if finish in ("error","content_filter"):raise StreamFault("upstream_finish_"+finish)
            for tc in d.get("tool_calls") or []:
                if not isinstance(tc,dict) or type(tc.get("index")) is not int or not 0<=tc["index"]<64:raise StreamFault("tool_delta_index")
                n=(tc.get("function") or {}).get("name")
                if n is not None:
                    if not isinstance(n,str):raise StreamFault("tool_delta_name")
                    k=tc["index"];names[k]=names.get(k,"")+n
                    if len(names[k])>100:raise StreamFault("tool_delta_name")
        if v.get("usage") is not None:
            u=v["usage"]
            if usage is not None:raise StreamFault("duplicate_usage")
            if not isinstance(u,dict) or type(u.get("cost")) not in (int,float) or u["cost"]!=0 or not all(type(u.get(k)) is int and u[k]>=0 for k in ("prompt_tokens","completion_tokens","total_tokens")):raise StreamFault("unknown_nonzero_stream_usage")
            usage={k:u[k] for k in ("prompt_tokens","completion_tokens","total_tokens","cost")}
    while not done:
        line=stream.readline(MAX_BYTES+1)
        if not line:break
        raw.extend(line)
        if len(raw)>MAX_BYTES:raise StreamFault("oversized_sse")
        stripped=line.rstrip(b"\r\n")
        if stripped.startswith(b":"):trace["sse_comments"]+=1;continue
        if stripped.startswith(b"data:"):
            rest=stripped[5:];parts.append(rest[1:] if rest.startswith(b" ") else rest);continue
        if stripped==b"" and parts:event();continue
        if stripped and not stripped.startswith((b"event:",b"id:",b"retry:")):raise StreamFault("invalid_sse_framing")
    if parts and not done:event()
    if not done or not usage or not seen_model or not seen_provider or not gen_id or not finish:raise StreamFault("incomplete_or_unverified_stream")
    if not all(re.fullmatch(r"[A-Za-z0-9_-]{1,100}",v) for v in names.values()):raise StreamFault("tool_delta_name")
    trace.update(terminal_done=True,stream_sha256=hashlib.sha256(raw).hexdigest(),response_bytes=len(raw))
    return {"bytes":bytes(raw),"model":actual_model,"provider":provider,"id":gen_id,"usage":usage,"finish":finish,"tool_names":[names[k] for k in sorted(names)]}

def selftest():
    m="fixture/model";p="Fixture"
    ident={"model":m,"provider":p,"id":"fixture-1","object":"chat.completion.chunk"}
    def frame(v):return b"data: "+json.dumps(v,separators=(",",":")).encode()+b"\n\n"
    def ch(delta,reason=None):return dict(ident,choices=[{"index":0,"delta":delta,"finish_reason":reason}])
    u=dict(ident,choices=[],usage={"prompt_tokens":10,"completion_tokens":15,"total_tokens":25,"cost":0})
    first=ch({"role":"assistant","tool_calls":[{"index":0,"function":{"name":"ed","arguments":"{}"},"id":"x","type":"function"}]})
    second=ch({"tool_calls":[{"index":0,"function":{"name":"it"}}]})
    finish=ch({},"tool_calls");prefix=b": OPENROUTER PROCESSING\n\n"
    raw=prefix+frame(first)+frame(second)+frame(finish)+frame(u)+b"data: [DONE]\n\n"
    t={};out=parse(io.BytesIO(raw),m,p,t,time.monotonic())
    assert out["bytes"]==raw and out["tool_names"]==["edit"] and out["usage"]["total_tokens"]==25 and t["sse_comments"]==1 and t["content_events"]==2
    bad=[
      raw.replace(b'"provider":"Fixture"',b'"provider":"Other"'),
      raw.replace(b'"model":"fixture/model"',b'"model":"wrong"'),
      raw.replace(b'"cost":0',b'"cost":1'),
      raw.replace(frame(u),b""),
      raw.replace(b"data: [DONE]\n\n",b""),
      prefix+frame(dict(ident,error={"code":502}))+b"data: [DONE]\n\n",
      raw.replace(b'"finish_reason":"tool_calls"',b'"finish_reason":"error"'),
      raw.replace(b'"id":"fixture-1"',b'"id":"fixture-2"',1),
      raw.replace(frame(u),frame(u)+frame(u)),
      raw.replace(b"data: [DONE]\n\n",b"data: bad\n\n"),
    ]
    for i,x in enumerate(bad):
        try:parse(io.BytesIO(x),m,p,{},time.monotonic())
        except StreamFault:continue
        raise RuntimeError("SSE mutation not rejected "+str(i))
    print("SSE offline validation: 1 exact roundtrip, 10 malformed/drift/error/price mutations rejected",flush=True)
if __name__=="__main__":selftest()
