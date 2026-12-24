"""Public-only free model/endpoint inventory. No authorization or generation code."""
import http.client
import json
from decimal import Decimal
from urllib.parse import quote
def get(path):
    c=http.client.HTTPSConnection("openrouter.ai",timeout=20)
    try:
        c.request("GET",path,headers={"User-Agent":"HuGR-Lean-public-catalog/1"})
        r=c.getresponse()
        if r.status!=200:raise ValueError("http_"+str(r.status))
        raw=r.read(8*1024*1024+1)
        if len(raw)>8*1024*1024:raise ValueError("oversized_metadata")
        return json.loads(raw)["data"]
    finally:c.close()
def zero(p):
    try:return {"prompt","completion"}<=set(p) and all(Decimal(str(v))==0 for k,v in p.items() if k!="discount")
    except (ValueError,ArithmeticError,TypeError):return False
def main():
    candidates=[]
    for m in get("/api/v1/models"):
        id=m.get("id","");a=m.get("architecture",{})
        if not id.endswith(":free") or id.startswith("~") or "text" not in a.get("input_modalities",[]) or "text" not in a.get("output_modalities",[]):continue
        if type(m.get("context_length")) is not int or m["context_length"]<250000 or not {"tools"}<=set(m.get("supported_parameters",[])) or not zero(m.get("pricing",{})):continue
        candidates.append(id)
    print("PUBLIC CANDIDATES",json.dumps(sorted(candidates)))
    for model in sorted(candidates)[:40]:
        try:
            d=get("/api/v1/models/"+quote(model,safe="/:")+"/endpoints")
            eps=[{k:e.get(k) for k in ("name","tag","provider_name","model_id","context_length","max_completion_tokens","pricing","status","uptime_last_5m","uptime_last_30m","uptime_last_1d","supported_parameters","supports_tool_choice")} for e in d.get("endpoints",[]) if e.get("model_id")==model]
            print("PUBLIC ENDPOINT",model,json.dumps(eps,sort_keys=True))
        except (ValueError,KeyError,OSError,TypeError) as e:print("PUBLIC UNAVAILABLE",model,type(e).__name__)
if __name__=="__main__":main()
