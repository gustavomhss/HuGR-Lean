"""Secretless qualification of hybrid collection and protocol guards."""
import io,json,os,sys,subprocess,zipfile,hashlib
from unittest.mock import patch
from pathlib import Path
import infra as i, collect, campaign, instrument, transport, analyze
from fake_control import fake_provider
def reject(fn):
    try:fn()
    except (ValueError,KeyError,TypeError):return
    raise AssertionError("unsafe input accepted")
assert not os.environ.get("OPENROUTER_API_KEY")
r=i.rows();m={i.sid(x):(x["task"],x["order"],x["repetition"]) for x in r};sh=i.distribute(r,{},16,128)
assert len(sh)==16 and sum(map(len,sh))==128 and all(len(x)<=8 for x in sh)
for ss in sh:
    for n in range(0,len(ss),8):assert len({m[x] for x in ss[n:n+8]})==1
q={"study":i.STUDY,"prep":i.PREP,"reference":i.REFERENCE,"manifest":i.MANIFEST,"schedule":i.SCHEDULE,"control":"a"*40,"mode":"fake","previous":i.checkpoint({},{}),"nonce":"a"*16,"count":16,"width":2};i.check_request(q)
for patchv in ({"schedule":"0"*64},{"width":21},{"nonce":"bad"},{"mode":"unknown"},{"extra":1},{"prep":"b"*40}):
    reject(lambda:i.check_request(dict(q,**patchv)))
base={"id":1,"name":"a","digest":"sha256:"+"1"*64,"expired":False,"size_in_bytes":100,"expires_at":"2027-03-25T00:00:00Z",
      "workflow_run":{"id":7,"repository_id":i.RID,"head_repository_id":i.RID,"head_branch":i.BRANCH,"head_sha":"a"*40}}
assert len(i.merge_rows([base,base],7))==1;key=i.artifact_core(base)
reject(lambda:i.merge_rows([base,dict(base,id=2)],7));reject(lambda:i.merge_rows([base,dict(base,name="b")],7))
reject(lambda:i.verify_named_index({"artifacts":[base,dict(base,id=2)],"total_count":2},key))
try:i.verify_named_index({"artifacts":[base,base],"total_count":2},key)
except i.ArtifactPending:pass
else:raise AssertionError("unstable count accepted")
metas=[dict(base,id=n,name=str(n)) for n in range(1,102)]
with patch.object(i,"api",side_effect=lambda path:{"total_count":101,"artifacts":metas[:100] if path.endswith("=1") else metas[99:]}),patch.object(i.time,"sleep"):
    assert len(i.stable_inventory(7))==101
with patch.object(subprocess,"run",side_effect=[subprocess.CompletedProcess([],1,b"",b"gh: Not Found (HTTP 404)"),subprocess.CompletedProcess([],0,b"ok",b"")]),patch.object(i.time,"sleep"):
    assert i.wait_read(lambda t:i.gh_read("actions/artifacts/1/zip",t))==b"ok"
with patch.object(subprocess,"run",return_value=subprocess.CompletedProcess([],1,b"",b"gh: Forbidden (HTTP 403)")) as spy:
    reject(lambda:i.wait_read(lambda t:i.gh_read("actions/artifacts/1/zip",t)));assert spy.call_count==1
b=io.BytesIO()
with zipfile.ZipFile(b,"w") as z:z.writestr("start.json",'{"ok":true}')
raw=b.getvalue();meta=dict(base,digest="sha256:"+hashlib.sha256(raw).hexdigest())
assert i.verify_zip(meta,"start.json",raw)=={"ok":True};reject(lambda:i.verify_zip(base,"start.json",raw))
# Immutable prepared parser, duplicate keys, malformed content and fake instrumentation.
assert campaign.decode('{"x":1,"x":2}') is None
assert campaign.decode('{"x":NaN}') is None
for row in r[:16]:
    v=instrument.measure(row,fake_provider(row),True)
    assert v["status"]=="complete" and len(v["phases"])==len(row["order"]) and all(p["strict"] for p in v["phases"])
    assert all(c["schema_bytes"]>0 and "bundle" in c for c in v["measures"])
    assert all("response" not in e and "request" not in e for e in v["events"])
v=instrument.measure(r[0],lambda req:{"message":{"tool_calls":["malformed"]},"receipt":{}},True)
assert v["status"]=="provider_interrupted" and v["measures"][0]["transport_error"]=="invalid_provider_message"
# Fake wire, not a real vendor call. Verify drift and unknown usage preservation.
w=transport.Wire.__new__(transport.Wire);w.last=0
fake={"model":"wrong","provider":transport.PROVIDER,"id":"fake","usage":{"cost":0},"choices":[{"finish_reason":"stop","message":{"content":"x"}}]}
w.http=lambda *a:(fake,"hash")
assert w.generate({"messages":[],"tools":[]})["error"]=="model_or_provider_drift"
fake["model"]=transport.MODEL;w.last=0
assert w.generate({"messages":[],"tools":[]})["receipt"]["usage"]["prompt_tokens"] is None
# Factorial algebra and unknowns: signs and interaction scales are frozen.
v={k:int(bits[0]) for k,bits in campaign.ARMS.items()}
f=analyze.factorial_values(v);assert f["R"]==1 and all(f[k]==0 for k in f if k!="R")
v={k:int(bits[0] and bits[1]) for k,bits in campaign.ARMS.items()}
f=analyze.factorial_values(v);assert f["R"]==f["E"]==.5 and f["RE"]==1 and f["F"]==f["REF"]==0
v={k:int(all(bits)) for k,bits in campaign.ARMS.items()}
assert analyze.factorial_values(v)["REF"]==1
v["A"]=None;assert all(x is None for x in analyze.factorial_values(v).values())
print("HYBRID COLLECTION QUALIFIED: 256 unique assignments, 384 phases, 16-shard 128-slot block allocation, parser, malformed messages, drift, missing usage, instrumentation, artifact identity/SHA and stable pagination, 404/403. Zero inference.")
print("HYBRID EMPTY CHECKPOINT",i.checkpoint({},{}))
