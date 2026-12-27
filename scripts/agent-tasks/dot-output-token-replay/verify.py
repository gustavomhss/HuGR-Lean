"""Verify versioned sanitized counts against immutable original replay artifact and new deterministic replay."""
import csv,json,os
from pathlib import Path
from replay import get_zip
root=Path(os.environ["GITHUB_WORKSPACE"])/"docs/benchmark/dot-output-token-replay"
res=root/"results"
artifact=json.loads((res/"artifact-provenance.json").read_text())["replay_artifact"]
origin=get_zip(artifact)["results.json"]
stored=json.loads((res/"results.json").read_text())
assert origin==stored
fresh=json.loads(Path("token-replay-output/results.json").read_text())
key=lambda x:(x["capture_id"],x["kind"],x["arm"])
a={key(x):x for x in stored["rows"]};b={key(x):x for x in fresh["rows"]}
assert len(a)==len(b)==77 and set(a)==set(b)
for k,x in a.items():
    y=b[k]
    for field in ("raw_sha256","raw_body_tokens","shown_body_full_bytes","shown_body_first_bytes","transformed","native_receipt","native_recovery_verified","native_recovery_bytes","exit"):
        assert x[field]==y[field],(k,field)
    if x["kind"]=="observed":
        assert x==y,k
    if x["arm"]!="rtk" or not x["native_receipt"]:
        assert x["shown_sha256"]==y["shown_sha256"] and x["shown_body_full_tokens"]==y["shown_body_full_tokens"],k
with (res/"metrics.csv").open() as f:
    rows=list(csv.DictReader(f))
assert len(rows)==77
for obj,row in zip(stored["rows"],rows):
    for k,val in obj.items():
        want="" if val is None else str(val).lower() if type(val) is bool else str(val)
        assert row[k]==want,(k,row[k],want)
sumfile=json.loads((res/"aggregate.json").read_text())["scopes"]
for scope,d in sumfile.items():
    rs=[x for x in stored["rows"] if x["kind"]=="matched_replay" and (scope=="all" or scope==x["cohort"] or scope==("pass" if x["exit"]==0 else "fail") or scope==x["cohort"]+"-"+("pass" if x["exit"]==0 else "fail"))]
    assert len(rs)==4*d["n"]
    for arm,v in d["arms"].items():
        rr=[x for x in rs if x["arm"]==arm]
        for out,field in {"body_full":"shown_body_full_tokens","body_first":"shown_body_first_tokens","framed_full":"framed_full_tokens","framed_first":"framed_first_tokens","raw_body":"raw_body_tokens"}.items():
            assert v[out]==sum(x[field] for x in rr)
        for out,field in {"transformed":"transformed","receipt":"native_receipt","verified":"native_recovery_verified"}.items():
            assert v[out]==sum(x[field] is True for x in rr)
print("SEALED TOKEN REPLAY VERIFIED: 77 rows; 13 original captures; 52 matched views; 25 observed views; arithmetic, immutable artifact, fresh replay parity.")
