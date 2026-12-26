import json,sys
from pathlib import Path
MODEL="recursive/flint-v1.1:free"
def config(url,plugin=True):
    return {
      "$schema":"https://opencode.ai/config.json","model":"pilot/"+MODEL,"small_model":"pilot/"+MODEL,
      "shell":"/bin/bash","enabled_providers":["pilot"],"autoupdate":False,"snapshot":False,"share":"disabled",
      "permission":{"*":"deny","read":"allow","glob":"allow","grep":"allow","list":"allow","edit":"allow","bash":{"*":"deny","tsx --test tests/competency-visible.test.ts tests/tap-summary.test.ts tests/recall.test.ts":"allow"},"todowrite":"allow","todoread":"allow","external_directory":"deny","question":"deny","task":"deny","webfetch":"deny","websearch":"deny","skill":"deny"},
      "compaction":{"auto":False},"lsp":False,"formatter":False,
      "agent":{"title":{"disable":True},"summary":{"disable":True},"build":{"steps":24}},
      "provider":{"pilot":{"npm":"@ai-sdk/openai-compatible","name":"Fixed free local gateway","options":{"baseURL":url,"apiKey":"local-gateway-not-secret"},"models":{MODEL:{"name":"Flint 1.1 free","tool_call":True,"limit":{"context":262144,"output":4096}}}}},
      "plugin":["file:///opt/pilot/hook.mjs"] if plugin else [],
      "tool_output":{"max_lines":5000,"max_bytes":262144}
    }
if __name__=="__main__":Path(sys.argv[1]).write_text(json.dumps(config(sys.argv[2],sys.argv[3]=="plugin")))
