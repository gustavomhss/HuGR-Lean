#!/usr/bin/env python3
"""Read-only independent inverse of actual guarded fetch receiver bytes."""
import hashlib,json,re,sys
from pathlib import Path
ROOT=Path(sys.argv[1])
sha=lambda b:hashlib.sha256(b).hexdigest()
dump=lambda b:json.dumps(b,ensure_ascii=False,separators=(",",":")).encode()
report=json.loads((ROOT/"report.json").read_text())
assert report["schema"]=="git-guarded-native-composition-1"
assert report["realNativeToolCalls"]==8 and len(report["requests"])==9
records=[json.loads(x) for x in (ROOT/"boundary.ndjson").read_text().splitlines()]
assert len(records)==9
def inverse(wire):
    b=json.loads(wire);anchors={};i=0
    for m in b["messages"]:
        if m["role"]!="tool":continue
        i+=1;label,content=m["content"].split("\n",1);identifier=m["tool_call_id"]
        assert label==f"HUGR_RESULT_V1 occurrence={i} tool_call_id={identifier}"
        if content.startswith("HUGR_CONTEXT_WIRE_V1\n"):
            data=json.loads(content.split("\n",2)[2]);lines=anchors[data["source"]].splitlines(keepends=True);pieces=[]
            for part in data["parts"]:
                if isinstance(part,str):pieces.append(part)
                else:
                    assert type(part) is list and len(part)==2 and all(type(v) is int for v in part) and 1<=part[0]<=part[1]<=len(lines)
                    pieces.append("".join(lines[part[0]-1:part[1]]))
            m["content"]="".join(pieces)
        else:
            if content.startswith("HUGR_GIT_ROWS_V1\n"):
                _,legend,h,rows=content.split("\n",3)
                assert "original expanded rows" in legend
                templates=json.loads(h)["templates"];assert rows.endswith("\n")
                result=[];used=set()
                for line in rows[:-1].split("\n"):
                    parts=line.split("\t");assert len(parts) in (2,3) and re.fullmatch(r"(?:[a-f0-9]{40}|[a-f0-9]{64})",parts[0])
                    if len(parts)==3:
                        assert re.fullmatch(r"@(0|[1-9][0-9]{0,2})",parts[1])
                        ix=int(parts[1][1:]);assert ix<len(templates);used.add(ix)
                        prefix,suffix=templates[ix];subject=prefix+parts[2]+suffix
                    else:subject=parts[1]
                    result.append(parts[0]+"\t"+subject+"\n")
                assert used==set(range(len(templates)));content="".join(result)
            m["content"]=content;anchors[identifier]=content
    return dump(b)
changed=0
for n,(r,entry) in enumerate(zip(report["requests"],records),1):
    assert r["n"]==entry["ordinal"]==n
    a=(ROOT/f"{n}-original.json").read_bytes();w=(ROOT/f"{n}-transmitted.json").read_bytes()
    assert a==entry["original"].encode() and w==entry["forwarded"].encode()
    assert sha(a)==r["originalSHA256"]==entry["originalSHA256"]
    assert sha(w)==r["transmittedSHA256"]==r["downstreamSHA256"]==entry["forwardedSHA256"]
    assert (inverse(w) if entry["changed"] else w)==a
    assert entry["changed"]==(n>1)
    if entry["changed"]:assert len(w)<len(a);changed+=1
result={"schema":"git-guarded-independent-wire-inverse-1","requests":9,"changed":changed,"exact":9,"actualReceiverBody":True,"externalInferenceCalls":0,"productionActivation":False}
(ROOT/"independent.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps(result))
