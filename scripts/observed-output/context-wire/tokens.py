#!/usr/bin/env python3
"""Measure local complete rendered prompts, not provider usage. No inference."""
import hashlib
import importlib.util
import json
import re
import sys
from pathlib import Path
from jinja2.sandbox import ImmutableSandboxedEnvironment
from tokenizers import Tokenizer

HERE = Path(__file__).resolve().parent
LEGACY = HERE.parent / "named-fields"
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("calibration", LEGACY / "tokens.py")
legacy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(legacy)

def main():
    evidence, directory = (Path(x).resolve() for x in sys.argv[1:])
    manifest = json.loads((LEGACY / "tokenizer.json").read_text())
    legacy.prepare(directory, manifest, True)
    _, calibration_count = legacy.make_counter(directory)
    _, _, calibration = legacy.calibrate(calibration_count)
    tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
    env = ImmutableSandboxedEnvironment(trim_blocks=True, lstrip_blocks=True)
    env.filters["tojson"] = lambda value, **kwargs: json.dumps(value, ensure_ascii=False, **kwargs)
    template = env.from_string((directory / "chat_template.jinja").read_text())
    count = lambda s: len(tokenizer.encode(s, add_special_tokens=False).ids)
    report = json.loads((evidence / "report.json").read_text())
    assert report["realNativeToolCalls"] == 6 and len(report["requests"]) == 7
    rows = []
    for record in report["requests"]:
        n = record["n"]
        pair = []
        for label, key in [("original", "originalSHA256"), ("transmitted", "transmittedSHA256")]:
            raw = (evidence / f"{n}-{label}.json").read_bytes()
            assert hashlib.sha256(raw).hexdigest() == record[key]
            b = json.loads(raw)
            messages = b["messages"]
            # OpenAI wire arguments are JSON strings; the official template expects a mapping.
            # This normalization is restricted to the local rendering adapter, not the wire.
            for message in messages:
                for call in message.get("tool_calls", []):
                    f = call["function"]
                    if isinstance(f["arguments"], str):
                        f["arguments"] = json.loads(f["arguments"])
                    assert isinstance(f["arguments"], dict)
            tools = b["tools"]
            assert len(tools) > 0 and all(isinstance(m["content"], str) for m in messages)
            rendered = template.render(messages=messages, tools=tools, add_generation_prompt=True, enable_thinking=False)
            without_tools = template.render(messages=messages, tools=[], add_generation_prompt=True, enable_thinking=False)
            assert rendered != without_tools, "Template ignored tool schema"
            # Detect an accidentally dropped result instead of reporting a vacuous reduction.
            for m in messages:
                if m["role"] == "tool":
                    content = m["content"]
                    assert content in rendered or json.dumps(content, ensure_ascii=False)[1:-1] in rendered or content.rstrip("\n") in rendered, "Tool result not represented by template"
            pair.append({"renderedInputTokens":count(rendered), "toolResultTextTokens":sum(count(m["content"]) for m in messages if m["role"]=="tool"), "wireJsonTextTokens":count(raw.decode("utf-8")), "tools":len(tools)})
        rows.append({"request":n,"toolResults":record["toolResults"],"native":pair[0],"pack":pair[1]})
    totals = {}
    for key in ["renderedInputTokens","toolResultTextTokens","wireJsonTextTokens"]:
        a,b = (sum(x[arm][key] for x in rows) for arm in ["native","pack"])
        totals[key]={"native":a,"pack":b,"reductionPercent":100*(a-b)/a}
    result={"schema":"context-wire-local-token-measurement-1","hostVersion":report["hostVersion"],"sourceRequests":len(rows),"modelAssets":manifest["revision"],"historicalCalibration":{k:v for k,v in calibration.items() if k!="rows"},"syntheticWorkload":True,"toolSchemasIncluded":True,"renderingAdapter":"Parse JSON-string tool call arguments into mappings for official template; original wire bodies unchanged","rows":rows,"totals":totals,"newInferenceCalls":0,"providerInputTokens":None,"actualOutputTokens":None,"completeTokenReduction":None,"semanticAcceptance":None,"productionActivation":False}
    (evidence / "tokens.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,separators=(",",":")))
if __name__=="__main__":
    main()
