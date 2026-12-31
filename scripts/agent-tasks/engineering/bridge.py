#!/usr/bin/python3
"""RTK live-command bridge. Exactly one allowlisted sandbox execution; never replay an old log."""
import json,os,sys
from pathlib import Path
# The controller supplies this directory at launch; neither config nor shim is in
# the agent workspace / container.
import runtime as r
cfg=r.read(os.environ["ENGINEERING_BRIDGE_CONFIG"]) if hasattr(r,"read") else json.loads(Path(os.environ["ENGINEERING_BRIDGE_CONFIG"]).read_text())
out=Path(cfg["directory"])
expected=cfg["argv"]
r.G([Path(sys.argv[0]).name,*sys.argv[1:]]==expected,"RTK altered fixed test command")
with (out/"invoked").open("xb") as f:f.write(b"1\n")
t=r.task(cfg["task"])
receipt,data=r.run(t,Path(cfg["root"]),cfg["image"],expected,timeout=300)
(out/"raw.bin").write_bytes(data)
r.write(out/"receipt.json",receipt)
sys.stdout.buffer.write(data);sys.stdout.buffer.flush()
sys.exit(receipt["exit"] if 0<=receipt["exit"]<=255 else 1)
