/** Real pinned public source; no native stdout, trace or token is uploaded. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { verifyGhActionsRenderedEvidence } from "./gh-actions-render-proof.mjs";

const { INSTALLED_PACKAGE, EVIDENCE_DIR, RUNNER_TEMP, CANDIDATE_SHA, GH_NATIVE_BIN, GH_TOKEN, TOKENIZER_ROOT } = process.env;
assert.ok(INSTALLED_PACKAGE && EVIDENCE_DIR && RUNNER_TEMP && GH_NATIVE_BIN && GH_TOKEN && TOKENIZER_ROOT);
const native = realpathSync(GH_NATIVE_BIN), node = process.execPath;
const shell = join(INSTALLED_PACKAGE, "dist/cli/shell.js"), cli = join(INSTALLED_PACKAGE, "dist/cli/index.js");
const args = ["run","view","46908238911","-R","jqlang/jq","--log","--attempt","1"];
const expected = "fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9";
const work = mkdtempSync(join(RUNNER_TEMP,"gh-generic-public-"));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const home = join(work,"home");
mkdirSync(home,{mode:0o700});
let env = {HOME:home,XDG_CONFIG_HOME:join(work,"config"),PATH:[dirname(native),dirname(node),"/usr/bin","/bin"].join(":"),
  SHELL:"/bin/bash",HUGR_LEAN_REAL_SHELL:"/bin/bash",TERM:"dumb",LANG:"C.UTF-8",GH_PROMPT_DISABLED:"1",GH_PAGER:"cat",GH_TOKEN};
const globalActivation=process.argv[2]==="--global";
assert.ok(process.argv.length===2 || (globalActivation && process.argv.length===3));
const receipt={candidate:CANDIDATE_SHA,route:globalActivation?"global-on-configured-shell":"explicit-generic-shell",source:{repository:"jqlang/jq",runId:"46908238911",attempt:1,expectedNativeSha256:expected},
  argv:args,scope:"separate immutable native baseline and one observed compact invocation; no model call",status:"not_passed"};
const closeExtraDescriptors = `\nfor lean_fixture_fd_path in /proc/$$/fd/[0-9]*; do\n  lean_fixture_fd=\${lean_fixture_fd_path##*/}\n  case "$lean_fixture_fd" in 0|1|2) continue ;; esac\n  [ -e "$lean_fixture_fd_path" ] && exec {lean_fixture_fd}>&-\ndone\n`;
let stage="version";
function run(executable,argv){
  const r=spawnSync(executable,argv,{env,cwd:work,stdio:["ignore","pipe","pipe"],maxBuffer:32*1024*1024,timeout:180000});
  if(r.error || r.signal || r.status!==0)throw new Error("native execution did not complete successfully");
  return r;
}
try{
  assert.match(run(native,["--version"]).stdout.toString().split("\n")[0],/\b2\.79\.0\b/);
  stage="native-baseline";
  const direct=run(native,args);
  receipt.baseline={bytes:direct.stdout.length,sha256:sha(direct.stdout),stderrBytes:direct.stderr.length};
  assert.equal(direct.stderr.length,0,"native baseline emitted diagnostics");
  assert.equal(direct.stdout.length,5079086,"native baseline size changed");
  assert.equal(sha(direct.stdout),expected,"native baseline digest changed");
  let invocation=[node,shell,"-c","gh "+args.join(" ")];
  if(globalActivation){
    stage="global-activation";
    const profile=join(home,".profile");
    const quote=value=>"'"+value.replaceAll("'","'\\''")+"'";
    writeFileSync(profile,"export PATH="+quote(env.PATH)+"\n");
    run(node,[cli,"on"]);
    const startup=run("/bin/bash",["-c",". "+quote(profile)+'\nprintf "%s\\n%s\\n" "$SHELL" "$PATH"']);
    const [selected,path]=startup.stdout.toString("utf8").trimEnd().split("\n");
    assert.equal(selected,join(env.XDG_CONFIG_HOME,"hugr-lean","global","shell","bash"));
    assert.ok(path.startsWith(join(env.XDG_CONFIG_HOME,"hugr-lean","global","bin")+":"));
    env={...env,SHELL:selected,PATH:path};
    invocation=[selected,"-c","gh "+args.join(" ")];
  }
  stage="installed-capture";
  const trace=join(work,"trace");
  const observed=run("/bin/bash",["-c",closeExtraDescriptors+'exec "$@"',"lean-fixture",
    "strace","-qq","-ff","-s","4096","-e","trace=execve","-o",trace,...invocation]);
  receipt.compact={bytes:observed.stdout.length,sha256:sha(observed.stdout),stderrBytes:observed.stderr.length};
  assert.equal(observed.stderr.length,0,"capture emitted diagnostics");
  assert.ok(observed.stdout.length>0 && observed.stdout.length<16*1024,"no bounded compact view");
  stage="execve-identity";
  const executions=[];
  for(const file of readdirSync(work).filter(name=>/^trace\.\d+$/.test(name))){
    for(const line of readFileSync(join(work,file),"utf8").split("\n")){
      const match=/^execve\("([^"]+)", (\[[^\]]*\]), .*?\)\s+= 0$/.exec(line);
      if(match && match[1]===native)executions.push(JSON.parse(match[2]));
    }
  }
  assert.equal(executions.length,1,"native execution count");
  assert.deepEqual(executions[0].slice(1),args,"native arguments changed");
  receipt.nativeExecutions=1;
  stage="verified-recall";
  const view=observed.stdout.toString("utf8");
  const ids=[...view.matchAll(/\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]/gu)];
  assert.equal(ids.length,1,"unique recovery receipt");
  const original=run(node,[cli,"recall",ids[0][1]]);
  assert.equal(original.stderr.length,0,"recall emitted diagnostics");
  assert.equal(original.stdout.length,direct.stdout.length,"recovery length");
  assert.equal(sha(original.stdout),expected,"recovery digest");
  assert.ok(original.stdout.equals(direct.stdout),"byte-exact recovery");
  receipt.recovery={bytes:original.stdout.length,sha256:sha(original.stdout),byteExact:true};
  stage="independent-render";
  receipt.render=verifyGhActionsRenderedEvidence(original.stdout.toString("utf8"),view);
  stage="token-measurement";
  const require=createRequire(join(TOKENIZER_ROOT,"package.json"));
  const encoding=require("@dqbd/tiktoken").get_encoding("o200k_base");
  try{
    const baselineTokens=encoding.encode(direct.stdout.toString("utf8"),[],[]).length;
    const compactTokens=encoding.encode(view,[],[]).length;
    receipt.tokens={encoding:"o200k_base @dqbd/tiktoken@1.0.22",baseline:baselineTokens,compact:compactTokens,reductionPercent:100*(1-compactTokens/baselineTokens)};
    assert.ok(receipt.tokens.reductionPercent>=40,"token reduction floor not met");
  }finally{encoding.free();}
  receipt.status="passed";
}catch(error){
  // Avoid assertion messages containing untrusted native content or credentials.
  receipt.failure={stage,type:error?.name??"Error"};
  process.exitCode=1;
}finally{
  writeFileSync(join(EVIDENCE_DIR,globalActivation?"generic-global-public-proof.json":"generic-public-proof.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt,null,2));
  rmSync(work,{recursive:true,force:true});
}
