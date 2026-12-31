"""Verify fresh reconstruction plus stored sanitized original artifact."""
import json,os,csv
from pathlib import Path
from reconstruct import get_zip
root=Path(os.environ["GITHUB_WORKSPACE"])/"docs/benchmark/dot-task-traffic-reconstruction/results"
meta=json.loads((root/"artifact-provenance.json").read_text())
stored=json.loads((root/"results.json").read_text())
origin=get_zip(meta["reconstruction_artifact"])["results.json"]
fresh=json.loads(Path("historical-reconstruction-output/results.json").read_text())
assert stored==origin==fresh
rows=stored["rows"]
assert len(rows)==111 and len([x for x in rows if x["tier"]=="full_hash_verified_response"])==35
assert sum(x["bytes"] for x in rows if x["tier"]=="full_hash_verified_response")==114253
counts={k:sum(x["proxy_tokens"] for x in rows if x["tier"]=="full_hash_verified_response" and x["arm"]==k) for k in ("raw","rtk","lean-cli","lean-mcp")}
assert counts=={"raw":3202,"rtk":10148,"lean-cli":8356,"lean-mcp":7193}
with (root/"payloads.csv").open() as f:
    rr=list(csv.DictReader(f))
assert len(rr)==len(rows)
for x,y in zip(rows,rr):
    for k,v in x.items():
        assert y[k]==("" if v is None else str(v).lower() if isinstance(v,bool) else str(v))
print("HISTORICAL SEALED VERIFIED: 111 rows, 35 exact responses, 114253 bytes, pinned replay and artifact identical.")
