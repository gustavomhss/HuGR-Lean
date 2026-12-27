"""Frozen raw-only observable-fact rubric. No agent judgments and no essentiality claims."""
import hashlib,json,re
from collections import Counter
VERSION="atlas-observable-facts-v1"
ANSI=re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
STAMP=re.compile(r"^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d(?:\.\d+)?Z\s*")
SECRET=re.compile(rb"(?i)(-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,}|AKIA[A-Z0-9]{16}|sk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{25,}|(?:authorization:\s*bearer|api[_-]?key\s*[:=])\s*[A-Za-z0-9_.-]{24,})")
def sha(data):return hashlib.sha256(data).hexdigest()
def compact(obj):return json.dumps(obj,sort_keys=True,separators=(",",":"),ensure_ascii=False)
def eligible(b):
    try:b.decode("utf-8",errors="strict")
    except UnicodeDecodeError:return "invalid_utf8"
    return "credential_shape" if SECRET.search(b) else None
def norm(s):return STAMP.sub("",ANSI.sub("",s.strip())).strip()
def type_of(s,category):
    if re.match(r"^(?:not ok|ok)\s+\d+\s*[- ]",s) or re.match(r"^(?:=== RUN|--- (?:PASS|FAIL|SKIP):)",s) or re.search(r"\b(?:PASSED|FAILED|SKIPPED|XFAIL|XPASS)\b",s) and "::" in s:
        return "test_identity_status"
    if re.search(r"(?i)\b(?:error|panic|traceback|assertion(?:error)?|failed|failure|expected|actual)\b",s):return "diagnostic_literal"
    if re.search(r"(?i)\bwarn(?:ing)?\b",s):return "warning_literal"
    if re.match(r"^(?:#\s*)?(?:tests|pass|fail|skipped|test result:)\b",s,re.I):return "test_totals_literal"
    if category=="search" and (re.match(r"^[a-f0-9]{7,40}\s",s) or re.search(r":\d+:",s)):return "search_identity_literal"
    if category=="structured":return "structured_line_literal"
    if category=="small":return "short_literal"
    return "other_line_literal"
def facts(raw,category):
    """Distinct normalized observable lines. Fixed cap per category, keyed by text+type.
    Overlong lines use a prefix sensitivity, separately marked. No causality or completeness claim."""
    s=raw.decode("utf-8");by={};ambiguous=0
    for i,line in enumerate(s.splitlines(),1):
        x=norm(line)
        if not x:continue
        if len(x)>1024:ambiguous+=1;continue
        k=type_of(x,category)
        # Keep lexical line, not inferred diagnosis. No full output is published.
        h=sha(x.encode("utf-8"));by.setdefault((k,h),{"kind":k,"sha256":h,"line":i,"text":x})
    groups={}
    for v in by.values():groups.setdefault(v["kind"],[]).append(v)
    selected=[]
    for k,vs in sorted(groups.items()):
        selected+=sorted(vs,key=lambda x:x["sha256"])[:100]
    selected.sort(key=lambda x:(x["kind"],x["sha256"]))
    safe=[{k:v for k,v in x.items() if k!="text"} for x in selected]
    return selected,{"version":VERSION,"distinct_by_kind":dict(Counter(x["kind"] for x in by.values())),"selected_by_kind":dict(Counter(x["kind"] for x in selected)),"overlong_unadjudicated":ambiguous,"digest":sha(compact(safe).encode()),"selected_count":len(selected)}
def visible(facts,text):
    text=ANSI.sub("",text)
    # Fragment presence, NOT exact byte preservation, semantic equivalence, or occurrence count.
    # Raw's own normalized lines should always be visible. Timestamps were stripped only in label.
    return {v["sha256"] for v in facts if v["text"] in text}
def diagnostic(facts):return [v for v in facts if v["kind"] in ("diagnostic_literal","test_identity_status","warning_literal","test_totals_literal")]
