"""Single read-only usage reconciliation of the already started, interrupted generation."""
import http.client,json,os,re,signal,urllib.parse
from pathlib import Path
GEN="gen-1798311014-isiL1pYoVc5gDhWQ6Vn4";MODEL="recursive/flint-v1.1:free";PROVIDER="Recursive"
key=os.environ.pop("OPENROUTER_API_KEY",None)
assert key,"existing authorized runner secret absent"
c=http.client.HTTPSConnection("openrouter.ai",timeout=25)
r={"generation_id":GEN,"operation":"read_only_get_generation","actual_inference_posts":0,"verified":False}
def deadline(s,f):raise TimeoutError()
old=signal.signal(signal.SIGALRM,deadline);signal.setitimer(signal.ITIMER_REAL,30)
try:
    c.request("GET","/api/v1/generation?"+urllib.parse.urlencode({"id":GEN}),headers={"Authorization":"Bearer "+key,"Accept":"application/json","Cache-Control":"no-cache"})
    resp=c.getresponse();r["http_status"]=resp.status;raw=resp.read(1024*1024+1)
    if resp.status==200 and len(raw)<=1024*1024 and key.encode() not in raw:
        d=json.loads(raw)["data"]
        ident={}
        for field in ("id","model","provider_name"):
            v=d.get(field);ident[field]=v if isinstance(v,str) and re.fullmatch(r"[A-Za-z0-9_/: .-]{1,180}",v) else None
        r["returned_identity"]=ident
        allowed_models={MODEL,"recursive/flint-v1.1","recursive/flint-v1.1-20261202:free","recursive/flint-v1.1-20261202"}
        if d.get("id")==GEN and d.get("model") in allowed_models and isinstance(d.get("provider_name"),str) and d["provider_name"].casefold()==PROVIDER.casefold():
            r.update(verified=True,model=d["model"],provider=d["provider_name"])
            for field in ("native_tokens_prompt","native_tokens_completion","native_tokens_reasoning","native_tokens_cached","tokens_prompt","tokens_completion","generation_time","latency","total_cost","cancelled","finish_reason","native_finish_reason","streamed","is_byok"):
                v=d.get(field)
                if v is None or type(v) in (int,float,bool) or field in ("finish_reason","native_finish_reason") and isinstance(v,str) and len(v)<=40 and all(ch.isalnum() or ch in "_-" for ch in v):
                    r[field]=v
        else:r["reason"]="identity_not_verified"
except Exception as e:r["reason"]=type(e).__name__
finally:signal.setitimer(signal.ITIMER_REAL,0);signal.signal(signal.SIGALRM,old);c.close()
Path("reconcile-output").mkdir(exist_ok=True);Path("reconcile-output/reconciliation.json").write_text(json.dumps(r,indent=2,sort_keys=True)+"\n")
print("STREAM READONLY RECONCILIATION",json.dumps(r,sort_keys=True),flush=True)
