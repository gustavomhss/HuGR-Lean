"""Frozen real-engineering allocation; no adaptive selection."""
from pathlib import Path
import json
import runtime as r
STUDY="real-engineering-v1"
ARMS=("raw","rtk","lean-cli","lean-mcp")
BASE=(0,1,3,2)
def generate():
    result={"scored":[],"pilot":[]};ts=[t for t in r.TASKS if not t.get("pilot")];p=next(t for t in r.TASKS if t.get("pilot"))
    r.G(len(ts)==6,"expected six scored tasks")
    for rep in range(1,4):
        for k,t in enumerate(ts):
            shift=(k+rep-1)%4
            for pos,v in enumerate(BASE,1):
                a=ARMS[(v+shift)%4]
                result["scored"].append(dict(slot=f"engineering-v1-{t['id']}-r{rep}-{a}",task=t["id"],arm=a,repetition=rep,position=pos,block=(rep-1)*len(ts)+k))
    for pos,v in enumerate(BASE,1):
        a=ARMS[v];result["pilot"].append(dict(slot=f"engineering-v1-{p['id']}-r0-{a}",task=p["id"],arm=a,repetition=0,position=pos,block=0))
    return result
def schedule():
    data=json.loads((r.ROOT/"schedule.json").read_text());r.G(data==generate(),"frozen schedule drift")
    r.G(len(data["scored"])==len({x["slot"] for x in data["scored"]})==72 and len(data["pilot"])==4,"allocation identity")
    return data
def rows(mode):
    if mode=="fake":
        return [dict(slot=f"engineering-fake-{i}",task="pilot-ready-pid",arm=ARMS[i%4],repetition=-1,position=i%4+1,block=i//4) for i in range(8)]
    return schedule()[mode]
def hashes():
    return {n:r.sha((r.ROOT/n).read_bytes()) for n in ("tasks.json","pack.json","schedule.json")}
