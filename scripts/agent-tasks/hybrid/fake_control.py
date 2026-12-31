"""Secretless fake provider adapted from frozen campaign/check.py (MIT).
Do not import or use in scored worker.
"""
import json
import campaign
def fake_provider(row):
    task=campaign.TASKS[row["task"]]
    def send(req):
        users=[x["content"] for x in req["messages"] if x["role"]=="user"]
        key=row["order"][len(users)-1];expected=task[2]["XY".index(key)][1]
        if key=="Y" and req["messages"][-1]["role"]=="user":
            name="search";args={"job":task[1][0],"query":"CRLF" if row["task"]=="coverage" else "legacy bookmarks"}
        else:name="answer";args={"value":expected}
        return {"message":{"tool_calls":[{"id":"synthetic"+str(len(req["messages"])),"type":"function","function":{"name":name,"arguments":json.dumps(args)}}]},"receipt":{"stop_reason":"tool_calls"}}
    return send
