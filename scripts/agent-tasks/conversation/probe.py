"""One unforced two-question synthetic exchange. No scored input, no raw messages on disk."""
import os
import transport
import campaign
from infra import G,STATE,STUDY,read,write,digest,rid,name,confirm_artifact
VALUES={"alpha":{"code":"marble-17"},"beta":{"code":"cedar-28"}}
TOOLS=[{"type":"function","function":{"name":"lookup","description":"Look up the code for a case.",
    "parameters":{"type":"object","properties":{"case":{"type":"string","enum":["alpha","beta"]}},"required":["case"],"additionalProperties":False}}},
    {"type":"function","function":{"name":"answer","description":"Submit the answer object.",
    "parameters":{"type":"object","properties":{"value":{"type":"object","properties":{"code":{"type":"string"}},"required":["code"],"additionalProperties":False}},"required":["value"],"additionalProperties":False}}}]
def prepare():
    p=read(STATE/"wave-plan.json");G(p["request"]["mode"]=="diagnostic","not a probe")
    log={}
    try: transport.Wire().gate(12,log)
    except transport.Blocked as e:
        print("CONVERSATION PROBE GATE BLOCKED",str(e),"quota",log.get("quota"));raise SystemExit(2)
    print("CONVERSATION PROBE GATE",log["quota"],log["route"])
    write(STATE/"probe-start.json",{"study":STUDY,"run":rid(),"request":p["request"],"gate":log,"protocol":"synthetic-two-independent-questions-v1"})
def mark():
    v,_=confirm_artifact(name("probe-start",rid()),"probe-start.json",rid(),"CONVERSATION_PROBE_START")
    G(v==read(STATE/"probe-start.json"),"probe start mismatch");write(STATE/"probe-verified.json",v)
def run():
    start=read(STATE/"probe-verified.json");G(start==read(STATE/"probe-start.json"),"probe start absent")
    w=transport.Wire();phase=0;used=0;calls=[];phases=[];seen=set();status="blocked";reason="generation_limit";gate={}
    msg=[{"role":"system","content":"Investigate the current question with the available lookup and answer tools. Submit your final JSON object with the answer tool. No feedback on correctness is provided."},
         {"role":"user","content":"What is the code for alpha?"}]
    try:
        w.gate(10,gate)
        for g in range(1,11):
            if used>=12:reason="tool_limit";break
            p=w.generate({"messages":msg,"tools":TOOLS});rec={"generation":g,"phase":phase+1,"receipt":p.get("receipt",{})};calls.append(rec)
            if "error" in p:raise transport.Blocked(p["error"])
            m=p["message"];G(type(m) is dict,"invalid probe message")
            t=m.get("tool_calls") or [];G(type(t) is list,"invalid probe bundle")
            if used+len(t)>12:reason="tool_limit";break
            used+=len(t);names=[c["function"]["name"] for c in t];rec["tools"]=[n if n in ("lookup","answer") else "unknown" for n in names]
            key=("alpha","beta")[phase];answer=[c for c in t if c["function"]["name"]=="answer"];args=campaign.decode(answer[0]["function"].get("arguments")) if len(answer)==1 else None
            valid=type(args) is dict and set(args)=={"value"} and type(args["value"]) is dict
            if answer or not t:
                txt=m.get("content");v=campaign.decode(txt);obj=type(v) is dict
                strict=valid and campaign.ref.strict(args["value"],VALUES[key]) and key in seen
                other=not t and obj and campaign.ref.strict(v,VALUES[key]) and key in seen
                phases.append({"phase":phase+1,"evidence":key in seen,"submitted":valid,"channel":"answer" if valid else "invalid_envelope" if answer else "text_object" if obj else "other_text" if isinstance(txt,str) and txt.strip() else "empty",
                   "strict":strict,"direct_json_grounded":other,"finish":rec["receipt"].get("stop_reason")})
            asst={"role":"assistant","content":m.get("content")}
            if t:asst["tool_calls"]=t
            for k in ("reasoning_details","reasoning"):
                if m.get(k):asst[k]=m[k];break
            msg.append(asst)
            for c,n in zip(t,names):
                arg=campaign.decode(c["function"].get("arguments"));reply={"error":"invalid"}
                if n=="answer":reply={"recorded":True}
                elif n=="lookup" and type(arg) is dict and set(arg)=={"case"} and arg["case"] in VALUES:
                    seen.add(arg["case"]);reply=VALUES[arg["case"]]
                msg.append({"role":"tool","tool_call_id":c["id"],"content":campaign.ref.asjson(reply)})
            if answer or not t:
                phase+=1
                if phase==2:reason="ended";break
                msg.append({"role":"user","content":"What is the code for beta?"})
        # Behavioral omission or exhausted limits is not a reason to reroll.
        G(bool(calls),"no real diagnostic requests");status="ok"
    except (transport.Blocked,KeyError,TypeError,ValueError,IndexError,ArithmeticError) as e:
        reason=str(e) if isinstance(e,transport.Blocked) else "probe_"+type(e).__name__
    remaining={}
    if status=="ok":
        try:w.gate(0,remaining)
        except transport.Blocked as e:status="blocked";reason=str(e)
    out={"study":STUDY,"run":rid(),"start_digest":digest(start),"status":status,"reason":reason,"calls":calls,"phases":phases,"tool_calls":used,"after_gate":remaining}
    write(STATE/"probe-result.json",out)
    print("CONVERSATION PROBE RESULT",status,reason,"calls",len(calls),"phases",phases,"quota_after",remaining.get("quota"))
    if status!="ok":raise SystemExit(2)
def close():
    v,_=confirm_artifact(name("probe-result",rid()),"probe-result.json",rid(),"CONVERSATION_PROBE_RESULT")
    G(v==read(STATE/"probe-result.json"),"probe result mismatch");print("CONVERSATION PROBE VERIFIED",v["status"],v["reason"],len(v["calls"]))
if __name__=="__main__":
    import sys
    globals()[sys.argv[1]]()
