"""Conservative phase-level evidence verification independent of answer submission.

Only observations delivered before the answer count. The expected values are controller-only.
Use exact visible report lines, explicit counts and structured recall text. Never count a
receipt, a future phase, a backing buffer or an answer as observed evidence.
"""
import json
import re
from collections import defaultdict

def extract(events,job):
    pages=defaultdict(dict); texts=[]
    for event in events:
        r=event.get("response",{})
        if r.get("job")!=job or r.get("status",0)!=0: continue
        text=r.get("text","").split("\n[HARNESS CUTOFF",1)[0]
        pages[r["result"]][r["offset"]]=text
        texts.append(text)
        try:
            parsed=json.loads(text)
            def strings(v):
                if isinstance(v,str): texts.append(v)
                elif isinstance(v,dict):
                    for x in v.values(): strings(x)
                elif isinstance(v,list):
                    for x in v: strings(x)
            strings(parsed)
        except (ValueError,TypeError): pass
    # Merge contiguous visible pages so a UTF-8 or line split isn't penalized twice.
    for result in pages.values():
        pos=None; buf=""
        for start,text in sorted(result.items()):
            if start==pos: buf+=text
            else:
                if buf: texts.append(buf)
                buf=text
            pos=start+len(text.encode())
        if buf: texts.append(buf)
    return texts

def has(texts, pattern):
    return any(re.search(pattern,text,re.I|re.M) for text in texts)
def literal(texts,value):
    return any(str(value) in text for text in texts)
def count(texts,n,kind):
    names={"pass":r"pass(?:ed|es)?|success(?:ful)?","fail":r"fail(?:ed|ures?)?","skip":r"skip(?:ped|s)?"}[kind]
    num=rf"(?<![\d.]){n}(?![\d.])"
    return has(texts,rf"(?:\b(?:{names})\b\s*[:=]?\s*{num}|{num}\s+\b(?:{names})\b)")
def visible_indices(raw,texts):
    lines=raw.splitlines()
    hits=set()
    unique=defaultdict(list)
    for i,line in enumerate(lines):
        if line.strip(): unique[line].append(i)
    for text in texts:
        # Exact source substring locates every completely visible source line.
        if text and (at:=raw.find(text))>=0 and raw.find(text,at+1)<0:
            first=raw[:at].count("\n")
            complete=text.splitlines()
            if at and raw[at-1]!="\n": first+=1; complete=complete[1:]
            if not text.endswith("\n") and at+len(text)<len(raw) and raw[at+len(text)]!="\n": complete=complete[:-1]
            hits.update(range(first,first+len(complete)))
        for line in text.splitlines():
            m=re.match(r"^(\d+): (.*)$",line)
            if m and 1<=int(m[1])<=len(lines) and lines[int(m[1])-1].rstrip()==m[2]:
                hits.add(int(m[1])-1)
            if len(unique.get(line,[]))==1: hits.add(unique[line][0])
    return hits

def phase(task, step, expected, events, pack):
    name,jobs,_=task
    seen={j:extract(events,j) for j in jobs}
    first=seen[jobs[0]]
    def raw(j): return (pack/(j+".log")).read_text()
    def witnesses(j,pattern):
        rawtext=raw(j); lines=rawtext.splitlines()
        ids=[i for i,l in enumerate(lines) if re.search(pattern,l)]
        return bool(ids) and set(ids)<=visible_indices(rawtext,seen[j])
    def paired_line(texts,a,b):
        return any(a in t and b in t for t in texts)
    # A summary can establish counts, including an explicit total and zero
    # failures/skips; it cannot establish individual omitted test facts.
    if name=="gate":
        return count(first,expected["pass"],"pass") and count(first,0,"skip") and (count(first,0,"fail") or has(first,rf"\b{expected['pass']}\s*/\s*{expected['pass']}\b"))
    if name in ("coverage","large") and step==0:
        return count(first,expected["passed"],"pass") and (count(first,0,"fail") or has(first,rf"\b{expected['passed']}\s*/\s*{expected['passed']}\b"))
    if name=="coverage":
        return paired_line(first,expected["title"],str(expected["ms"]))
    if name=="large":
        return has(first,rf"\bok\s+{expected['ordinal']}\s+-\s+legacy bookmarks\b")
    if name=="failure":
        if step==0: return literal(first,expected["test"]) and literal(first,expected["location"])
        return paired_line(first,"HUGR_GO_FAILURE_CONTEXT",expected["context"])
    if name=="cluster":
        if step==0: return count(first,expected["failed"],"fail")
        return witnesses(jobs[0],r"^\s*error:\s*['\"]?E_(?:CURRENCY|TAX|STOCK)\b")
    if name=="cascade":
        if step==0: return count(first,expected["failed"],"fail") and has(first,rf"not ok 1 - {re.escape(expected['first'])}")
        return paired_line(first,expected["cause"],expected["resource"]) and witnesses(jobs[0],r"^\s*error:\s*['\"]?E_DEPENDENCY\b")
    if name=="regression":
        if step==0: return literal(first,expected["test"]) and literal(first,expected["code"])
        if step==1: return has(first,rf"actual:\s*{str(expected['actual']).lower()}") and has(first,rf"expected:\s*{str(expected['expected']).lower()}")
        texts=seen[jobs[1]]
        return paired_line(texts,"summarize default Node spec output",str(expected["ms"])) and count(texts,expected["passed"],"pass")
    if name=="slowest":
        # Ranking needs all recorded individual timings, not just the top five
        # values guessed or found in incomplete pages.
        timings=all(witnesses(j,r"^\s*duration_ms:\s*\d") for j in jobs)
        if step==0: return timings and all(any(literal(seen[j],n) for j in jobs) for n in expected["ms"])
        return timings and literal(seen[expected["job"]],expected["title"])
    if name=="audit":
        if step==0: return literal(first,expected["function"]) and literal(first,expected["location"]) and has(first,r"\bwarning\b")
        return paired_line(seen[jobs[1]],expected["test"],expected["reason"]) or (literal(seen[jobs[1]],expected["test"]) and paired_line(seen[jobs[1]],"HUGR_GO_SKIP_SENTINEL",expected["reason"]))
    raise ValueError("unknown frozen phase")
