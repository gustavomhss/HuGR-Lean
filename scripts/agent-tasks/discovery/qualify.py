"""Secretless qualification of discovery collection and protocol guards."""
import io,json,os,sys,subprocess,zipfile,hashlib
from unittest.mock import patch
from pathlib import Path
import infra as i, collect, study, transport
from fake_control import fake_provider
def reject(fn):
    try:fn()
    except (ValueError,KeyError,TypeError):return
    raise AssertionError("unsafe input accepted")
assert not os.environ.get("OPENROUTER_API_KEY")
r=i.rows();m={i.sid(x):(x["task"],x["arm"],x["repetition"]) for x in r};sh=i.distribute(r,{},20,96)
assert len(sh)==20 and sum(map(len,sh))==96 and all(len(x)<=8 for x in sh)
for ss in sh:
    for n in range(0,len(ss),4):assert len({m[x] for x in ss[n:n+4]})==1
q={"study":i.STUDY,"prep":i.PREP,"reference":i.REFERENCE,"manifest":i.MANIFEST,"schedule":i.SCHEDULE,"control":"a"*40,"mode":"fake","previous":i.checkpoint({},{}),"nonce":"a"*16,"count":8,"width":2};i.check_request(q)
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
# Controller boundary: structured receipt malformation fails closed.
row=next(x for x in r if x["group"]=="B");bad={"tools":[],"messages":[{"role":"system","content":"x"},{"role":"user","content":'{"initial":{"receipt":"{}"}}'}]}
reject(lambda:study.present(bad,row))
# Fake wire, not a real vendor call. Verify drift and unknown usage preservation.
w=transport.Wire.__new__(transport.Wire);w.last=0
fake={"model":"wrong","provider":transport.PROVIDER,"id":"fake","usage":{"cost":0},"choices":[{"finish_reason":"stop","message":{"content":"x"}}]}
w.http=lambda *a:(fake,"hash")
assert w.generate({"messages":[],"tools":[]})["error"]=="model_or_provider_drift"
fake["model"]=transport.MODEL;w.last=0
assert w.generate({"messages":[],"tools":[]})["receipt"]["usage"]["prompt_tokens"] is None
# Bundle telemetry differentiates invalid receipt references and simultaneous routes.
vis={"tools":[{"function":{"name":"lean_cli"}},{"function":{"name":"search"}}],"messages":[{"role":"system","content":"x"},{"role":"user","content":json.dumps({"initial":{"receipt":json.dumps({"id":"r"})}})}]}
bundle=collect.summarize_bundle(vis,{"message":{"tool_calls":[{"function":{"name":"lean_cli","arguments":'{"id":"wrong","find":"x"}'}},{"function":{"name":"search","arguments":"{}"}}]}})
assert bundle["tools"][0]["visible_receipt_id"] is False and len(bundle["tools"])==2
print("DISCOVERY COLLECTION QUALIFIED: malformed requests, invalid receipt, drift, missing usage, simultaneous bundle, stable pagination, SHA, 404/403, 96 unique assignments and 20-shard block allocation. No inference.")
print("DISCOVERY EMPTY CHECKPOINT",i.checkpoint({},{}))
