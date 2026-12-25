"""Only a secretless rehearsal provider. Never imported by live scoring."""
import json
from study import v1,NATIVE,DESCRIPTION
def fake_provider(row, generic=False, omit=False):
    task = next(t for t in v1.frozen.TASKS+[v1.frozen.STRESS] if t[0]==row["task"])
    name, jobs, phases = task
    native = "lean_cli" if row["arm"]=="lean-cli" else "lean_recall"
    plan = ["open","a","b",0,1] if name=="slowest" else [0,"a",1]
    def reply(req):
        msg = req["messages"]
        observations = [json.loads(msg[1]["content"])["initial"]]
        observations.extend(json.loads(m["content"]) for m in msg if m["role"]=="tool")
        receipts = {}
        for obs in observations:
            if obs.get("receipt"):
                rc = obs["receipt"]
                assert isinstance(rc,dict)==(row["group"] in "BD")
                receipts[obs["job"]] = (rc if isinstance(rc,dict) else json.loads(rc))["id"]
        funcs = [x["function"] for x in req["tools"]]
        assert (funcs[0]["name"] in NATIVE)==row["native_first"]
        assert {"search","read_lines","page","open_job","rerun","answer",native} <= {f["name"] for f in funcs}
        for f in funcs:
            if f["name"] in NATIVE:
                assert (f["description"]==DESCRIPTION)==(row["group"] in "CD")
        action=plan.pop(0)
        if isinstance(action,int):
            if omit and action==1:
                return {"message":{"content":"unstructured"}}
            tool,args="answer",{"value":phases[action][1]}
        elif action=="open":
            tool,args="open_job",{"job":jobs[1]}
        else:
            job=jobs[int(action=="b")]
            if generic:
                tool,args="search",{"job":job,"query":"legacy bookmarks"}
            else:
                sel={"coverage":{"find":"CRLF","context":0},"large":{"test":"legacy bookmarks","context":0},
                     "slowest":{"slowest":5}}[name]
                tool,args=native,dict(id=receipts[job],**sel)
        return {"message":{"tool_calls":[{"id":f"fake{len(plan)}","type":"function",
                "function":{"name":tool,"arguments":json.dumps(args)}}]}}
    return reply

