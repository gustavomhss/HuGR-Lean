"""Trusted, fixed-destination transport. No retry, redirects, alternate model or paid route."""
import hashlib
import http.client
import json
import os
import signal
import time
from decimal import Decimal
from ledger import MODEL,PROVIDER,ENDPOINT,PROVIDER_TAG,REASONING_EFFORT,digest,write

class Blocked(Exception): pass
def bodybytes(v): return json.dumps(v,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode()
class Wire:
    def __init__(self):
        self.key=os.environ.pop("OPENROUTER_API_KEY",None)
        if not self.key: raise Blocked("missing_runner_secret")
        self.last=time.monotonic()
    def http(self,path,body=None,auth=False):
        fixed=("/api/v1/key","/api/v1/models/"+MODEL+"/endpoints","/api/v1/chat/completions")
        if path not in fixed: raise Blocked("unapproved_endpoint")
        conn=http.client.HTTPSConnection("openrouter.ai",timeout=90)
        def deadline(signum,frame): raise TimeoutError("request deadline")
        previous=signal.signal(signal.SIGALRM,deadline)
        signal.setitimer(signal.ITIMER_REAL,90)
        try:
            headers={"Content-Type":"application/json","User-Agent":"HuGR-Lean-progressive/1"}
            if auth: headers["Authorization"]="Bearer "+self.key
            conn.request("POST" if body is not None else "GET",path,bodybytes(body) if body is not None else None,headers)
            resp=conn.getresponse()
            if resp.status!=200:
                # Only bounded, machine-readable fields are retained. Never expose
                # the error body, headers, credentials or any provider free text.
                detail={"http_status":resp.status}
                retry=resp.getheader("Retry-After","")
                if retry.isdecimal() and len(retry)<10:detail["retry_after_seconds"]=int(retry)
                raw=resp.read(32768)
                try:
                    e=json.loads(raw).get("error",{})
                    if type(e.get("code")) is int:detail["error_code"]=e["code"]
                    meta=e.get("metadata") or {}
                    if meta.get("provider_name")==PROVIDER:detail["provider_identified"]=True
                    msg=str(e.get("message","")).lower()
                    if "rate-limit" in msg or "rate limit" in msg:
                        detail["rate_limit_scope"]="upstream" if ("upstream" in msg or "provider" in msg) else "daily" if "daily" in msg else "unknown"
                except (ValueError,TypeError,AttributeError):pass
                self.last_http_error=detail
                raise Blocked("http_"+str(resp.status))
            raw=resp.read(8*1024*1024+1)
            if len(raw)>8*1024*1024: raise Blocked("oversized_response")
            if self.key.encode() in raw: raise Blocked("sensitive_response")
            value=json.loads(raw)
            if not isinstance(value,dict) or value.get("error"): raise Blocked("provider_error")
            return value,hashlib.sha256(raw).hexdigest()
        except (OSError,ValueError,http.client.HTTPException) as exc:
            raise Blocked("transport_"+type(exc).__name__) from None
        finally:
            signal.setitimer(signal.ITIMER_REAL,0);signal.signal(signal.SIGALRM,previous);conn.close()
    def gate(self,required,log):
        data,_=self.http("/api/v1/models/"+MODEL+"/endpoints")
        d=data.get("data",{})
        if d.get("id")!=MODEL: raise Blocked("model_not_listed")
        matches=[e for e in d.get("endpoints",[]) if e.get("provider_name")==PROVIDER and e.get("model_id")==MODEL]
        if len(matches)!=1:raise Blocked("provider_missing_or_ambiguous")
        e=matches[0];price=e.get("pricing",{})
        log["route"]={k:e.get(k) for k in ("tag","name","model_id","provider_name","pricing","supported_parameters","context_length","max_completion_tokens","status","uptime_last_5m","uptime_last_30m")}
        if e.get("name")!=ENDPOINT or e.get("tag")!=PROVIDER_TAG: raise Blocked("endpoint_version_drift")
        # Validate all applicable price fields, not just text I/O; discount is not a price.
        if not {"prompt","completion"}<=set(price) or any(Decimal(str(v))!=0 for k,v in price.items() if k!="discount"):
            raise Blocked("nonzero_or_unconfirmed_pricing")
        if (not {"tools","tool_choice","reasoning","temperature","max_tokens"}<=set(e.get("supported_parameters",[])) or
            type(e.get("context_length")) is not int or e["context_length"]<1000000 or
            type(e.get("max_completion_tokens")) is not int or e["max_completion_tokens"]<4096):
            raise Blocked("unsupported_tools_or_context")
        log["route"]={k:e.get(k) for k in ("tag","name","model_id","provider_name","pricing","supported_parameters",
              "context_length","max_completion_tokens","status","uptime_last_5m","uptime_last_30m")}
        key,_=self.http("/api/v1/key",auth=True)
        quota=key.get("data",{}).get("free_model_daily_requests") or {}
        remaining=quota.get("remaining")
        log.update(authenticated=True,quota={k:quota.get(k) for k in ("limit","remaining","used")})
        if type(remaining) is not int or remaining<required:raise Blocked("quota_insufficient_or_unknown")
        if e.get("status")!=0:raise Blocked("route_status_not_healthy")
        if not all(type(e.get(k)) in (int,float) for k in ("uptime_last_5m","uptime_last_30m")):
            raise Blocked("unknown_route_uptime")
        if e.get("uptime_last_5m")==0 and e.get("uptime_last_30m")==0:
            raise Blocked("route_reports_zero_recent_uptime")
        return log
    def generate(self,request,max_tokens=4096):
        wait=max(0,self.last+4-time.monotonic());time.sleep(wait);self.last=time.monotonic()
        body={"model":MODEL,"temperature":0,"max_tokens":max_tokens,"stream":False,
              "reasoning":{"effort":REASONING_EFFORT},
              "provider":{"only":[PROVIDER_TAG],"allow_fallbacks":False,"require_parameters":True,
                          "max_price":{"prompt":0,"completion":0,"request":0}},
              "messages":request["messages"],"tools":request["tools"]}
        if "tool_choice" in request: body["tool_choice"]=request["tool_choice"]
        begin=time.monotonic();self.last_http_error=None
        receipt={"request_hash":digest(body),"pacing_ms":round(wait*1000),"usage":None,"model":None,"provider":None}
        try:
            v,h=self.http("/api/v1/chat/completions",body,True)
            usage=v.get("usage")
            receipt.update(model=v.get("model"),provider=v.get("provider"),request_id=v.get("id"),response_hash=h,
                           provider_ms=round((time.monotonic()-begin)*1000))
            if isinstance(usage,dict):
                receipt["usage"]={k:usage.get(k) for k in ("prompt_tokens","completion_tokens","total_tokens","cost")}
                receipt["usage"]["cached_tokens"]=(usage.get("prompt_tokens_details") or {}).get("cached_tokens")
                receipt["usage"]["reasoning_tokens"]=(usage.get("completion_tokens_details") or {}).get("reasoning_tokens")
            if v.get("model")!=MODEL or v.get("provider")!=PROVIDER or not isinstance(v.get("id"),str):
                raise Blocked("model_or_provider_drift")
            if type((usage or {}).get("cost")) not in (int,float) or usage["cost"]!=0:
                raise Blocked("unknown_or_nonzero_cost")
            c=v["choices"][0];receipt["stop_reason"]=c.get("finish_reason")
            if c.get("finish_reason") in ("error","content_filter"): raise Blocked("provider_stopped")
            return {"message":c["message"],"receipt":receipt}
        except (Blocked,KeyError,IndexError,TypeError,ValueError) as e:
            receipt["provider_ms"]=round((time.monotonic()-begin)*1000)
            if self.last_http_error:receipt["http_error"]=self.last_http_error
            return {"error":str(e) if isinstance(e,Blocked) else "invalid_provider_response","receipt":receipt}
    def diagnostic(self,log):
        tools=[{"type":"function","function":{"name":"echo_check","description":"Return a check value",
                "parameters":{"type":"object","properties":{"value":{"type":"string"}},"required":["value"],"additionalProperties":False}}}]
        req={"messages":[{"role":"user","content":"Call echo_check with value ready."}],"tools":tools,
             "tool_choice":{"type":"function","function":{"name":"echo_check"}}}
        p=self.generate(req,max_tokens=512);log["diagnostic_calls"]=[p["receipt"]]
        if "error" in p: raise Blocked(p["error"])
        u=p["receipt"].get("usage") or {}
        if not all(type(u.get(k)) is int and u[k]>0 for k in ("prompt_tokens","completion_tokens")):raise Blocked("diagnostic_usage_missing")
        calls=p["message"].get("tool_calls") or []
        if len(calls)!=1 or calls[0].get("function",{}).get("name")!="echo_check" or json.loads(calls[0]["function"]["arguments"])!={"value":"ready"}:
            raise Blocked("tool_diagnostic_failed")
        # Validate the tool result can be consumed on a follow-up message.
        assistant={"role":"assistant","content":p["message"].get("content"),"tool_calls":calls}
        if p["message"].get("reasoning_details"):assistant["reasoning_details"]=p["message"]["reasoning_details"]
        elif p["message"].get("reasoning"):assistant["reasoning"]=p["message"]["reasoning"]
        req["messages"].extend([assistant,
                                {"role":"tool","tool_call_id":calls[0]["id"],"content":"ready"},
                                {"role":"user","content":"Reply with exactly ready."}])
        req["tool_choice"]="none";p=self.generate(req,max_tokens=512);log["diagnostic_calls"].append(p["receipt"])
        if "error" in p:raise Blocked(p["error"])
        u=p["receipt"].get("usage") or {}
        if not all(type(u.get(k)) is int and u[k]>0 for k in ("prompt_tokens","completion_tokens")):raise Blocked("diagnostic_usage_missing")
        if (p["message"].get("content") or "").strip().lower()!="ready":raise Blocked("tool_result_not_consumed")
        log["tool_exchange_verified"]=True
