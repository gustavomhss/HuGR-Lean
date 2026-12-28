"""Secretless verification of the two read-only generation metadata receipts."""
import json
from pathlib import Path
from audit import get_zip
MANIFEST=[{"id":17929498965,"name":"stream-readonly-reconciliation-51993483034","digest":"sha256:24ac01d12a36697c447b23f54442b75e86215df1e7563e8496dee99bec0a4bf5","size":307,"expires_at":"2027-03-26T18:58:15Z"},{"id":17929822962,"name":"stream-readonly-reconciliation-51993645521","digest":"sha256:3635b9f5ea5e9968d51d40f3da577f5f84b11c5883d35a01a449d4078d4c2160","size":505,"expires_at":"2027-03-26T18:59:41Z"}]
one=get_zip(MANIFEST[0])["reconciliation.json"];two=get_zip(MANIFEST[1])["reconciliation.json"]
assert not one["verified"] and two["verified"] and one["generation_id"]==two["generation_id"]=="gen-1798311014-isiL1pYoVc5gDhWQ6Vn4"
assert one["actual_inference_posts"]==two["actual_inference_posts"]==0 and two["model"]=="recursive/flint-v1.1-20261202:free" and two["provider"]=="Recursive" and two["total_cost"]==0
assert two["native_tokens_prompt"]==19865 and two["native_tokens_completion"]==8192 and two["generation_time"]==299969 and two["finish_reason"] is None
r={"initial":one,"reconciled":two,"manifest":MANIFEST,"known_usage_first11":152840,"reconciled_native_tokens_last":19865+8192,"combined_native_accounting":152840+19865+8192,"verified":True}
Path("audit-output").mkdir(exist_ok=True);Path("audit-output/reconciliation.json").write_text(json.dumps(r,indent=2,sort_keys=True)+"\n")
print("READONLY RECEIPTS VERIFIED: 0 POST, exact generation version and $0, 28,057 native accounted tokens last attempt")
