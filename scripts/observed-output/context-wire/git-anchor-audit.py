#!/usr/bin/env python3
"""Independent anchor decoder, native comparison and official local token counts."""
import hashlib, importlib.util, json, re, sys
from pathlib import Path
from jinja2.sandbox import ImmutableSandboxedEnvironment
from tokenizers import Tokenizer
HERE=Path(__file__).resolve().parent
LEGACY=HERE.parent/"named-fields"
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location("calibration",LEGACY/"tokens.py")
legacy=importlib.util.module_from_spec(spec);spec.loader.exec_module(legacy)
MARK="HUGR_GIT_ROWS_V1"
LEGEND="Git rows in original order. A line is SHA<TAB>literal subject, or SHA<TAB>@N<TAB>literal word. For @N, reconstruct subject as templates[N][0] + word + templates[N][1]. The JSON templates and this legend are not Git rows. References from other tool results count these original expanded rows, starting at 1."
WIRE="HUGR_CONTEXT_WIRE_V1\n"
sha=lambda b:hashlib.sha256(b).hexdigest()
dumps=lambda b:json.dumps(b,ensure_ascii=False,separators=(",",":")).encode()
def decode_rows(text):
    head,legend,header,lines=text.split("\n",3)
    assert head==MARK and legend==LEGEND and lines.endswith("\n")
    obj=json.loads(header);assert list(obj)==["templates"] and dumps(obj).decode()==header
    templates=obj["templates"];assert 0<len(templates)<=128
    for t in templates:
        assert isinstance(t,list) and len(t)==2 and all(isinstance(s,str) and not re.search(r"[\r\n\t]",s) for s in t)
    result=[];used=set()
    for row in lines[:-1].split("\n"):
        p=row.split("\t")
        assert re.fullmatch(r"(?:[0-9a-f]{40}|[0-9a-f]{64})",p[0])
        if len(p)==2: subject=p[1]
        else:
            assert len(p)==3 and re.fullmatch(r"@(0|[1-9][0-9]{0,2})",p[1]) and p[2] and not re.search(r"\s",p[2])
            index=int(p[1][1:]);assert index<len(templates);used.add(index)
            prefix,suffix=templates[index];subject=prefix+p[2]+suffix
        assert subject and not re.search(r"[\r\n\t]",subject) and len(subject.encode())<=2048
        result.append(p[0]+"\t"+subject+"\n")
    assert used==set(range(len(templates))) and len(result)<=4096
    restored="".join(result);assert len(restored.encode())<=256*1024
    return restored
def restore_pair(raw,prior,native):
    body=json.loads(raw);count=0
    for m in body["messages"]:
        if m["role"]!="tool":continue
        label,content=m["content"].split("\n",1)
        if content.startswith(MARK+"\n"):
            m["content"]=label+"\n"+decode_rows(content);count+=1
    assert dumps(body)==prior
    anchors={};i=0
    for m in body["messages"]:
        if m["role"]!="tool":continue
        i+=1;label,content=m["content"].split("\n",1)
        assert label==f"HUGR_RESULT_V1 occurrence={i} tool_call_id={m['tool_call_id']}"
        if content.startswith(WIRE):
            obj=json.loads(content.split("\n",2)[2]);rows=anchors[obj["source"]].splitlines(keepends=True)
            segments=[]
            for x in obj["parts"]:
                if isinstance(x,str):segments.append(x)
                else:
                    assert type(x) is list and len(x)==2 and all(type(y) is int for y in x) and 1<=x[0]<=x[1]<=len(rows)
                    segments.append("".join(rows[x[0]-1:x[1]]))
            content="".join(segments);m["content"]=label+"\n"+content
        else:anchors[m["tool_call_id"]]=content
    assert dumps(body)==native
    return count
def main():
    plan_dir,out,assets=(Path(x).resolve() for x in sys.argv[1:])
    manifest=json.loads((LEGACY/"tokenizer.json").read_text())
    legacy.prepare(assets,manifest,True)
    _,old=legacy.make_counter(assets)
    _,_,calibration=legacy.calibrate(old)
    tokenizer=Tokenizer.from_file(str(assets/"tokenizer.json"))
    env=ImmutableSandboxedEnvironment(trim_blocks=True,lstrip_blocks=True)
    env.filters["tojson"]=lambda value,**kwargs:json.dumps(value,ensure_ascii=False,**kwargs)
    template=env.from_string((assets/"chat_template.jinja").read_text())
    def count(raw):
        body=json.loads(raw)
        for m in body["messages"]:
            for c in m.get("tool_calls",[]):
                f=c["function"]
                if isinstance(f["arguments"],str):f["arguments"]=json.loads(f["arguments"])
        rendered=template.render(messages=body["messages"],tools=body["tools"],add_generation_prompt=True,enable_thinking=False)
        for m in body["messages"]:
            if m["role"]=="tool":
                assert m["content"].split("\n",1)[0] in rendered
        return len(tokenizer.encode(rendered,add_special_tokens=False).ids)
    report=json.loads((out/"report.json").read_text());rows=[]
    for row in report["rows"]:
        n=row["n"];a=(plan_dir/f"{n}-native.json").read_bytes();b=(plan_dir/f"{n}-pack.json").read_bytes();c=(out/row["file"]).read_bytes()
        assert [sha(x) for x in (a,b,c)]==[row[k] for k in ("nativeSHA256","priorSHA256","candidateSHA256")]
        assert restore_pair(c,b,a)==row["changed"]
        counts=[count(x) for x in (a,b,c)]
        rows.append({"n":n,"native":counts[0],"prior":counts[1],"candidate":counts[2],"selected":min(counts[1:]),"selectedVariant":"anchor" if counts[2]<counts[1] else "prior","exact":True,"anchorsChanged":row["changed"]})
    totals={k:sum(r[k] for r in rows) for k in ("native","prior","candidate","selected")}
    result={"schema":"git-anchor-local-token-measurement-1","calibrationMatches":calibration["exactMatches"],"rows":rows,"totals":totals,"priorReductionPercent":100*(1-totals["prior"]/totals["native"]),"candidateReductionPercent":100*(1-totals["candidate"]/totals["native"]),"selectedReductionPercent":100*(1-totals["selected"]/totals["native"]),"exactRequests":len(rows),"externalInferenceCalls":0,"providerUsage":None,"semanticAcceptance":None,"productionActivation":False}
    (out/"tokens.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,separators=(",",":")))
if __name__=="__main__":main()
