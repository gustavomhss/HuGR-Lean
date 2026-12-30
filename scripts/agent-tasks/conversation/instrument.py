"""Non-stimulus instrumentation around the immutable prepared campaign.py.
Only flags, counts, hashes and bounded route/error codes leave the worker.
"""
import time
from pathlib import Path
import campaign
from infra import PACK,G
ALLOWED={"initial","open_job","search","read_lines","page","lean_cli","rerun","answer"}
SELECTORS={"test","find","errors","lines","slowest","around","context","offset","limit"}
def route(name):return name if name in ALLOWED else "unknown"
def event(e):
    out=e.get("response") or {};args=e.get("request") or {}
    return {"route":route(e.get("route")),"failed":bool("error" in out or out.get("status",0)!=0),
          "selective":bool(set(args)&SELECTORS),"shown_bytes":e.get("shown_bytes"),"backing_bytes":e.get("backing_bytes"),"elapsed_ms":e.get("elapsed_ms")}
def measure(row,provider,scripted):
    t=time.monotonic();session=None;calls=[];events=[];task=campaign.TASKS[row["task"]]
    Original=campaign.ref.Session
    class Observed(Original):
        def __init__(self,*args,**kwargs):
            nonlocal session
            super().__init__(*args,**kwargs);session=self
        def close(self):
            events.extend(event(e) for e in self.events)
            return super().close()
    def wrapped(req):
        G(session is not None,"missing session")
        idx=sum(x["role"]=="user" for x in req["messages"])-1
        key=row["order"][idx];expected=task[2]["XY".index(key)][1]
        before=bool(campaign.ref.evidence.phase(task,"XY".index(key),expected,session.events,Path(PACK)))
        allowed={x["function"]["name"] for x in req["tools"]}
        meta={"phase":idx+1,"key":key,"evidence_before":before,"event_count":len(session.events),"available":sorted(route(n) for n in allowed),
              "schema_bytes":len(campaign.ref.asjson(req["tools"]).encode()),"message_bytes":len(campaign.ref.asjson(req["messages"]).encode()),"bundle":[],"received":False}
        calls.append(meta);packet=provider(req)
        meta["receipt"]={k:v for k,v in (packet.get("receipt") or {}).items() if k in ("request_hash","response_hash","request_id","usage","model","provider","stop_reason","provider_ms","pacing_ms","http_error","conversation_lane")}
        if "error" in packet:
            meta["transport_error"]=packet["error"];meta["http_error"]=(packet.get("receipt") or {}).get("http_error");return packet
        msg=packet.get("message")
        # Malformed wire structures are transport failures, never successful responses.
        valid=type(msg) is dict and type(msg.get("tool_calls") or []) is list and all(type(c) is dict and type(c.get("id")) is str and type(c.get("function")) is dict and type(c["function"].get("name")) is str for c in (msg.get("tool_calls") or []))
        if not valid:
            meta["transport_error"]="invalid_provider_message";return {"error":"invalid_provider_message","receipt":packet.get("receipt",{})}
        meta["received"]=True;txt=msg.get("content");parsed=campaign.decode(txt)
        meta.update(text_present=isinstance(txt,str) and bool(txt.strip()),text_json_valid=parsed is not None or (isinstance(txt,str) and txt.strip()=="null"),
                    text_json_object=type(parsed) is dict,public_text_classified=type(campaign.public_fact(task[0],key,txt)) is dict or type(parsed) is dict)
        for c in msg.get("tool_calls") or []:
            fn=c["function"];args=campaign.decode(fn.get("arguments"));n=fn["name"]
            meta["bundle"].append({"tool":route(n) if n in allowed else "unknown","valid_arguments":type(args) is dict,
                 "valid_answer_envelope":type(args) is dict and set(args)=={"value"} and type(args["value"]) is dict if n=="answer" else None,
                 "selector_keys":sorted(set(args)&SELECTORS) if type(args) is dict and n=="lean_cli" else []})
        return packet
    campaign.ref.Session=Observed
    try:
        result=campaign.trial(PACK,row,wrapped,scripted=scripted)
    except (RuntimeError,ValueError,KeyError,TypeError,IndexError,OSError,TimeoutError,ArithmeticError) as exc:
        result={"assignment":row,"scripted":scripted,"reason":"controller_"+type(exc).__name__,"calls":[{"generation":j+1,"phase":m["phase"],**m.get("receipt",{})} for j,m in enumerate(calls)],"phases":[]}
    finally:campaign.ref.Session=Original
    reason=result["reason"];p=result["phases"]
    status=("complete" if len(p)==len(row["order"]) and all(x["strict"] for x in p) else "strict_failed") if reason=="ended" else "provider_interrupted" if reason in ("provider_interrupted","route_or_cost_unverified") else "harness_fault" if reason.startswith("controller_") else "incomplete"
    G(len(calls)==len(result["calls"]),"call instrumentation mismatch")
    result.update(status=status,slot=row["slot"],tool_calls=sum(len(c.get("routes",[])) for c in result["calls"]),
                  measures=calls,events=events,elapsed_ms=round((time.monotonic()-t)*1000))
    return result
