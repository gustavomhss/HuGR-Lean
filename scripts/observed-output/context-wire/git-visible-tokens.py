#!/usr/bin/env python3
"""Pinned local Nemotron rendering, not provider-reported usage."""
import hashlib
import importlib.util
import json
import sys
from pathlib import Path
from jinja2.sandbox import ImmutableSandboxedEnvironment
from tokenizers import Tokenizer
HERE=Path(__file__).resolve().parent
LEGACY=HERE.parent/"named-fields"
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location("calibration",LEGACY/"tokens.py")
legacy=importlib.util.module_from_spec(spec);spec.loader.exec_module(legacy)
def main():
    plan_dir,asset_dir=(Path(x).resolve() for x in sys.argv[1:])
    manifest=json.loads((LEGACY/"tokenizer.json").read_text())
    legacy.prepare(asset_dir,manifest,True)
    _, count_old=legacy.make_counter(asset_dir)
    _,_,calibration=legacy.calibrate(count_old)
    tokenizer=Tokenizer.from_file(str(asset_dir/"tokenizer.json"))
    env=ImmutableSandboxedEnvironment(trim_blocks=True,lstrip_blocks=True)
    env.filters["tojson"]=lambda value,**kwargs:json.dumps(value,ensure_ascii=False,**kwargs)
    template=env.from_string((asset_dir/"chat_template.jinja").read_text())
    plan=json.loads((plan_dir/"plan.json").read_text())
    rows=[]
    for slot in plan["slots"]:
        raw=(plan_dir/slot["file"]).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==slot["sha256"]
        b=json.loads(raw)
        for m in b["messages"]:
            for c in m.get("tool_calls",[]):
                f=c["function"]
                if isinstance(f["arguments"],str):
                    f["arguments"]=json.loads(f["arguments"])
        rendered=template.render(messages=b["messages"],tools=b["tools"],add_generation_prompt=True,enable_thinking=False)
        no_tools=template.render(messages=b["messages"],tools=[],add_generation_prompt=True,enable_thinking=False)
        assert rendered!=no_tools
        labels=[]
        for m in b["messages"]:
            if m["role"]=="tool":
                label=m["content"].split("\n",1)[0]
                assert label.startswith("HUGR_RESULT_V1 ") and label in rendered
                assert label not in labels
                labels.append(label)
        assert len(labels)==slot["n"]-1
        assert b["messages"][-1]["content"] in rendered
        rows.append({"id":slot["id"],"arm":slot["arm"],"labelsRendered":len(labels),"inputTokens":len(tokenizer.encode(rendered,add_special_tokens=False).ids)})
    totals={a:sum(r["inputTokens"] for r in rows if r["arm"]==a) for a in ("native","pack")}
    result={"schema":"git-visible-local-rendering-1","calibrationMatches":calibration["exactMatches"],"rows":rows,"totals":totals,"inputReductionPercent":100*(1-totals["pack"]/totals["native"]),"externalInferenceCalls":0,"providerUsage":None}
    (plan_dir/"local-tokens.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,separators=(",",":")))
if __name__=="__main__":main()
