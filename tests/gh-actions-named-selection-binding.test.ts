import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
const bridge = String.raw`
import copy, hashlib, json, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path.cwd() / "scripts"))
from gh_actions_named_selection import load_named_selection
def write(path, value):
    path.write_bytes(json.dumps(value).encode())
def sha(data):
    return hashlib.sha256(data).hexdigest()
mode = sys.argv[1]
with tempfile.TemporaryDirectory() as area:
    root=Path(area)
    capture, evidence, fixtures = [root / name for name in ("capture","evidence","fixtures")]
    for directory in (capture,evidence,fixtures):
        directory.mkdir()
    names = ["public-named-step-expectation.fixture-1.json","public-named-step-expectation.fixture-2.json"]
    manifest = {"schema":"hugr-lean/named-source-set/1","selectionRule":"first-eligible-in-declared-order","candidates":names}
    mp=fixtures / "public-named-source-set.json"
    write(mp,manifest)
    candidate_sha = "a"*40
    fields=[]
    raw=b"native exact original"
    for i,name in enumerate(names):
        pin={"name":"public-named","repository":"fixture/public","runId":str(100+i),"attempt":1}
        target=fixtures/name
        write(target,pin)
        selected={"filename":name,"expectationSha256":sha(target.read_bytes()),"repository":pin["repository"],
                  "runId":pin["runId"],"attempt":1,"originalBytes":len(raw),"originalSha256":sha(raw)}
        fields.append(selected)
    selected=fields[0]
    statuses=[{**field,"status":"eligible","nativeStatus":0,"nativeLogInvocations":1,
               "nativeNamedFailureRows":1,"nativeNamedSiblingRows":1} for field in fields]
    report={"schema":"hugr-lean/named-source-selection/1","candidateSha":candidate_sha,
            "manifestSha256":sha(mp.read_bytes()),"selectionRule":manifest["selectionRule"],
            "qualification":False,"rendererInvoked":False,"rawUploaded":False,
            "status":"source-selected","selected":selected,"candidates":statuses}
    if mode == "later":
        selected=fields[1]
        report["selected"]=selected
    if mode == "unavailable":
        report["status"]="no-eligible-source"
        report["selected"]=None
        for entry in statuses:
            entry["status"]="named-source-unavailable"
    write(evidence/"named-source-selection.json",report)
    if mode not in ("unavailable","missing"):
        write(capture/"selected-public-named-source.json",{"candidateSha":candidate_sha,**selected})
        (capture/"selected-public-named-expectation.json").write_bytes((fixtures/selected["filename"]).read_bytes())
        (capture/"public-named.log").write_bytes(raw)
    if mode == "raw":
        (capture/"public-named.log").write_bytes(raw+b"x")
    if mode == "expectation":
        (capture/"selected-public-named-expectation.json").write_bytes(b"{}")
    if mode == "candidate":
        candidate_sha="b"*40
    if mode == "unbound":
        (evidence/"named-source-selection.json").unlink()
    try:
        result=load_named_selection(capture,evidence,fixtures,candidate_sha)
        print(json.dumps({"state":"selected" if result is not None else "unavailable"}))
    except AssertionError:
        print(json.dumps({"state":"rejected"}))
`;
function check(mode: string, expected: string) {
  const child = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B","-c",bridge,mode],
    {encoding:"utf8",timeout:10000,maxBuffer:1024*1024});
  assert.ifError(child.error); assert.equal(child.status,0,child.stderr);
  assert.equal(JSON.parse(child.stdout).state,expected);
}
test("installed named source consumes only the frozen exact bytes and first eligible expectation", () => {
  check("exact","selected");
  for (const mode of ["later","raw","expectation","candidate","unbound"]) check(mode,"rejected");
});
test("missing or unavailable named source is not promoted to installed qualification", () => {
  check("unavailable","unavailable");
  check("missing","unavailable");
});
