"""Read-only authenticated eligibility check. Exactly two GETs; no inference."""
import http.client,json,os,re,sys
from pathlib import Path
from decimal import Decimal
MODEL="prime-intellect/intellect-4:free"
KEY=os.environ.pop("OPENROUTER_API_KEY","")
def get(path,auth=False):
    c=http.client.HTTPSConnection("openrouter.ai",timeout=30)
    try:
        h={"Accept":"application/json","Cache-Control":"no-cache","User-Agent":"HuGR-Lean-competency-gate"}
        if auth:
            if not KEY:raise RuntimeError("missing_key")
            h["Authorization"]="Bearer "+KEY
        c.request("GET",path,headers=h);r=c.getresponse();buf=r.read(8*1024*1024+1)
        if len(buf)>8*1024*1024 or KEY and KEY.encode() in buf:raise RuntimeError("bad_body")
        if r.status!=200:raise RuntimeError(("auth_http_" if auth else "catalog_http_")+str(r.status))
        return json.loads(buf)["data"]
    finally:c.close()
out={"model":MODEL,"mode":"GET-only","provider_requests":0,"status":"blocked","required_quota":60}
def main():
    error=None;d=get("/api/v1/models/"+MODEL+"/endpoints")
    keep=("name","tag","provider_name","model_id","context_length","status","uptime_last_5m","uptime_last_30m","uptime_last_1d","pricing","supported_parameters","supports_tool_choice","max_completion_tokens","quantization")
    out["catalog_id"]=d.get("id")
    out["endpoints"]=[{k:x.get(k) for k in keep} for x in d.get("endpoints",[])]
    q=get("/api/v1/key",True)["free_model_daily_requests"];out["quota"]={k:q.get(k) for k in ("limit","remaining","used")}
    if d.get("id")!=MODEL:raise RuntimeError("catalog_id_mismatch")
    eligible=[]
    for p in out["endpoints"]:
        price=p.get("pricing") or {}
        if p.get("provider_name")!="Prime Intellect" or p.get("status")!=0 or not str(p.get("model_id","")).endswith(":free"):continue
        if not {"prompt","completion"} <= set(price) or any(Decimal(str(v))!=0 for k,v in price.items() if k!="discount"):continue
        if (p.get("context_length") or 0)<65536 or (p.get("max_completion_tokens") or 0)<4096 or not {"tools","max_tokens"}<=set(p.get("supported_parameters") or []) or not (p.get("supports_tool_choice") or {}).get("auto"):continue
        if min(p.get("uptime_last_5m") or 0,p.get("uptime_last_30m") or 0)<90:continue
        if not all(isinstance(p.get(k),str) and 0<len(p[k])<200 for k in ("tag","name","model_id")):continue
        eligible.append(p)
    out["eligible_count"]=len(eligible)
    if len(eligible)!=1:raise RuntimeError("unique_healthy_free_route_not_proven")
    out["selected"]=eligible[0]
    if type(q.get("remaining")) is not int or q["remaining"]<60:raise RuntimeError("insufficient_shared_quota")
    out["status"]="ready"
try:main()
except Exception as e:
    msg=str(e);out["reason"]=msg if isinstance(e,RuntimeError) and re.fullmatch("[a-z0-9_]+",msg) else type(e).__name__
Path("gate-evidence").mkdir(exist_ok=True);Path("gate-evidence/gate.json").write_text(json.dumps(out,sort_keys=True,indent=2)+"\n")
print("PI INTELLECT GATE",json.dumps(out,sort_keys=True))
sys.exit(0 if out["status"]=="ready" else 3)
