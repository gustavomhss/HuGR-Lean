import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const installed = process.env.INSTALLED_PACKAGE;
const evidence = process.env.EVIDENCE_DIR;
assert.ok(installed && evidence && process.env.RUNNER_TEMP);
const shell = join(installed, "dist/cli/shell.js"), cli = join(installed, "dist/cli/index.js");
const work = mkdtempSync(join(process.env.RUNNER_TEMP, "gh-generic-"));
const node = process.execPath;
const home = join(work, "home"), native = join(work, "native");
const calls = join(work, "calls.jsonl"), fixture = join(work, "raw.bin"), marker = join(work, "producer-started");
const records = [];
const sha = data => createHash("sha256").update(data).digest("hex");
const base = ["run", "view", "123", "--log", "-R", "owner/project"];
const command = "gh " + base.join(" ");
const raw = Buffer.from(["linux", "windows", "macos"].map(job =>
  Array.from({length: 6500}, (_, index) =>
    job + "\tBuild\t2026-12-05T12:00:00.000Z " +
    (job === "windows" && index === 6480 ? "##[error] fixture-build-failure" : "same exact matrix payload ".repeat(10)) + "\n").join("")
).join(""));
assert.ok(raw.length > 4 * 1024 * 1024 && raw.length < 16 * 1024 * 1024);
const env = { HOME: home, XDG_CONFIG_HOME: join(work, "config"), PATH: [native, dirname(node), "/usr/bin", "/bin"].join(":"),
  SHELL: "/bin/bash", HUGR_LEAN_REAL_SHELL: "/bin/bash", TERM: "dumb", LANG: "C.UTF-8", GH_PROMPT_DISABLED: "1" };
const warning = Buffer.from("native warning\n"), failure = Buffer.from("native failure\n");
const invalid = Buffer.concat([raw, Buffer.from([0xff])]), oversized = Buffer.concat([raw, raw, raw, raw]);
const options = { cwd: work, env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024, timeout: 60000 };
function call(exe, args, extra = {}) {
  const r = spawnSync(exe, args, { ...options, ...extra });
  assert.ifError(r.error);
  assert.equal(r.signal, null);
  return r;
}
const invoke = (source, extra = {}) => call(node, [shell, "-c", source], extra);
const argvFor = repo => base.map(a => a === "owner/project" ? repo : a);
const forRepo = repo => "gh " + argvFor(repo).join(" ");
function observedCalls() {
  return existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n").map(row => JSON.parse(row)) : [];
}
function expectOne(before, argv, name) {
  const after = observedCalls();
  assert.equal(after.length, before + 1, name + " native execution count");
  assert.deepEqual(after.at(-1), argv, name + " native argv");
}
function equalBytes(observed, expected, name) {
  assert.equal(observed.length, expected.length, name + " length");
  assert.equal(sha(observed), sha(expected), name + " SHA-256");
}
function nativeCase(name, run, argv = base, output = raw, err = Buffer.alloc(0), code = 0) {
  const before = observedCalls().length, r = run();
  assert.equal(r.status, code, name + " status");
  equalBytes(r.stdout ?? Buffer.alloc(0), output, name + " stdout");
  equalBytes(r.stderr ?? Buffer.alloc(0), err, name + " stderr");
  expectOne(before, argv, name);
  records.push({ name, native: true, bytes: output.length, sha256: sha(output), status: code });
}
function compactCase(name, run) {
  const before = observedCalls().length, r = run();
  assert.equal(r.status, 0, name);
  assert.equal(r.stderr.length, 0, name + " stderr");
  assert.ok(r.stdout.length < 16 * 1024, name + " compact bytes=" + r.stdout.length);
  assert.match(r.stdout.toString("utf8"), /fixture-build-failure/);
  const receipt = /\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]/u.exec(r.stdout.toString("utf8"))?.[1];
  assert.ok(receipt, name + " receipt");
  expectOne(before, base, name);
  const recalled = call(node, [cli, "recall", receipt]);
  assert.equal(recalled.status, 0);
  equalBytes(recalled.stdout, raw, name + " recall");
  records.push({ name, native: false, originalBytes: raw.length, viewBytes: r.stdout.length,
    reductionPercent: 100 * (1 - r.stdout.length / raw.length), originalSha256: sha(raw), recoveredSha256: sha(recalled.stdout), status: 0 });
}
async function until(predicate, label, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (!predicate() && Date.now() < deadline) await delay(20);
  assert.ok(predicate(), label);
}
function startCapture(exe, args) {
  const child = spawn(exe, args, {cwd:work,env,stdio:["ignore","pipe","pipe"]});
  const out = [], err = [];
  child.stdout.on("data", chunk => out.push(chunk));
  child.stderr.on("data", chunk => err.push(chunk));
  let timer;
  const completed = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("native lifetime control timed out"));
    }, 20000);
    child.once("error", reject);
    child.once("close", (code, signal) => resolve({code, signal, stdout:Buffer.concat(out), stderr:Buffer.concat(err)}));
  }).finally(() => clearTimeout(timer));
  return {child, completed, out, err};
}
const closeExtraDescriptors = `\nfor lean_fixture_fd_path in /proc/$$/fd/[0-9]*; do\n  lean_fixture_fd=\${lean_fixture_fd_path##*/}\n  case "$lean_fixture_fd" in 0|1|2) continue ;; esac\n  [ -e "$lean_fixture_fd_path" ] && exec {lean_fixture_fd}>&-\ndone\n`;
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
try {
  mkdirSync(home); mkdirSync(native); writeFileSync(fixture, raw);
  const producer = "#!" + node + "\n" + [
    'const fs = require("node:fs");',
    'const argv = process.argv.slice(2);',
    'fs.appendFileSync(' + JSON.stringify(calls) + ', JSON.stringify(argv) + "\\n");',
    'const data = fs.readFileSync(' + JSON.stringify(fixture) + ');',
    'const has = kind => argv.includes("owner/" + kind);',
    'const handled = argv.find(value => value.startsWith("owner/handled-"))?.slice("owner/handled-".length);',
    'const marker = ' + JSON.stringify(marker) + ';',
    'if (handled) {',
    '  fs.writeFileSync(1, data.subarray(0, 65536));',
    '  const timer = setTimeout(() => process.exit(98), 12000);',
    '  process.once(handled, () => { clearTimeout(timer); fs.writeFileSync(1, data.subarray(65536)); });',
    '  fs.writeFileSync(marker, String(process.pid));',
    '} else if (has("late")) { fs.writeFileSync(1, data); fs.writeFileSync(marker, String(process.pid)); }',
    'else if (has("descendant")) {',
    '  fs.writeFileSync(1, data.subarray(0, 65536));',
    '  const source = "setTimeout(() => require(\\\"node:fs\\\").writeFileSync(1, require(\\\"node:fs\\\").readFileSync(" + JSON.stringify(' + JSON.stringify(fixture) + ') + ").subarray(65536)), 600)";',
    '  require("node:child_process").spawn(process.execPath, ["-e", source], {stdio:["ignore","inherit","inherit"]}).unref();',
    '} else {',
    'if (has("warning")) fs.writeFileSync(2, "native warning\\n");',
    'if (has("slow")) { fs.writeFileSync(1, data.subarray(0, 65536)); fs.writeFileSync(' + JSON.stringify(marker) + ', "ready"); setTimeout(() => fs.writeFileSync(1, data.subarray(65536)), 850); }',
    'else if (has("idle")) { fs.writeFileSync(1, data.subarray(0, 65536)); setTimeout(() => fs.writeFileSync(1, data.subarray(65536)), 2600); }',
    'else if (has("oversized")) { for (let i=0; i<4; i++) fs.writeFileSync(1, data); }',
    'else { fs.writeFileSync(1, data); if (has("invalid")) fs.writeFileSync(1, Buffer.from([255])); }',
    'if (has("failure")) { fs.writeFileSync(2, "native failure\\n"); process.exitCode = 27; }',
    '}',
  ].join("\n") + "\n";
  writeFileSync(join(native, "gh"), producer, { mode: 0o700 });
  nativeCase("unwrapped-native", () => call("/bin/bash", ["-c", command]));
  compactCase("explicit-generic-shell", () => invoke(command));
  // Generic caller uses the existing launch/SHELL entry with no agent-specific identity.
  const caller = 'const {spawnSync}=require("node:child_process"); const r=spawnSync(process.env.SHELL, ["-c", process.argv[1]], {stdio:["ignore","pipe","pipe"],maxBuffer:33554432,timeout:60000}); if(r.error)throw r.error; process.stdout.write(r.stdout);process.stderr.write(r.stderr);process.exitCode=r.status??127;';
  compactCase("process-launch-generic-shell", () => call(node, [cli, "launch", "--", node, "-e", caller, command]));
  nativeCase("process-launch-path-shell-alias", () => call(node, [cli, "launch", "--", node, "-e",
    caller.replace("process.env.SHELL", '"bash"'), command]));
  nativeCase("internal-output-pipe", () => invoke(command + " | cat"));
  nativeCase("internal-last-stage-pipe", () => invoke("printf unused | " + command));
  nativeCase("internal-fd-duplication", () => invoke(command + " >&1"));
  nativeCase("internal-stdin-redirection", () => invoke(command + " < /dev/null"));
  nativeCase("internal-compound", () => invoke(command + "; :"));
  nativeCase("internal-file-redirection", () => invoke(command + " > native.log"), base, Buffer.alloc(0));
  equalBytes(readFileSync(join(work, "native.log")), raw, "internal redirection file");
  nativeCase("native-nonzero", () => invoke(forRepo("owner/failure")), argvFor("owner/failure"), raw, failure, 27);
  nativeCase("native-stderr", () => invoke(forRepo("owner/warning")), argvFor("owner/warning"), raw, warning);
  nativeCase("invalid-utf8", () => invoke(forRepo("owner/invalid")), argvFor("owner/invalid"), invalid);
  nativeCase("document-cap", () => invoke(forRepo("owner/oversized")), argvFor("owner/oversized"), oversized);
  nativeCase("document-idle", () => invoke(forRepo("owner/idle")), argvFor("owner/idle"));
  nativeCase("stdin-pipe-not-owned", () => invoke(command, { stdio:["pipe","pipe","pipe"], input:Buffer.alloc(0) }));
  const startup = join(work, "bash-env");
  writeFileSync(startup, 'gh() { command gh "$@"; }\n');
  nativeCase("startup-capable-shell", () => invoke(command, { env:{...env, BASH_ENV:startup} }));
  const unavailable = join(work, "unavailable-home");
  writeFileSync(unavailable, "not a directory");
  nativeCase("recovery-unavailable", () => invoke(command, { env:{...env, HOME:unavailable} }));
  const outputFile = join(work, "external.log"), fd = openSync(outputFile, "w");
  try { nativeCase("external-file-redirection", () => invoke(command, { stdio:["ignore",fd,"pipe"] }), base, Buffer.alloc(0)); }
  finally { closeSync(fd); }
  equalBytes(readFileSync(outputFile), raw, "external redirected file");
  nativeCase("external-merged-streams", () => call("/bin/bash", ["-c", quote(node)+" "+quote(shell)+" -c "+quote(command)+" 2>&1"]));
  // When the ordinary native executable is used, arbitrary pipelines are unchanged.
  nativeCase("native-outer-pipe", () => call("/bin/bash", ["-c", "/bin/bash -c "+quote(command)+" | cat"]));

  // Regression for the actual 1f14f5d outer-pipe counterexample. The explicit
  // socket-capture contract does not admit a FIFO to a normal shell pipeline.
  nativeCase("explicit-collector-outer-pipe", () => call("/bin/bash",
    ["-c", quote(node)+" "+quote(shell)+" -c "+quote(command)+" | cat"]));
  
  // Kill only the wrapper after the producer begins; the independent relay
  // must drain the native output rather than authorize a partial reduction.
  const beforeKill = observedCalls().length;
  const child = spawn(node, [shell, "-c", forRepo("owner/slow")], {cwd:work,env,stdio:["ignore","pipe","pipe"]});
  const out=[], err=[];
  child.stdout.on("data", chunk=>out.push(chunk)); child.stderr.on("data", chunk=>err.push(chunk));
  const exited = new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",(code,signal)=>resolve({code,signal}));});
  for (let i=0; i<250 && !existsSync(marker); i++) await delay(20);
  assert.ok(existsSync(marker), "producer did not start");
  assert.ok(child.kill("SIGKILL"), "wrapper kill");
  const exit = await exited;
  assert.equal(exit.signal, "SIGKILL");
  equalBytes(Buffer.concat(out), raw, "wrapper death stdout");
  equalBytes(Buffer.concat(err), Buffer.alloc(0), "wrapper death stderr");
  expectOne(beforeKill, argvFor("owner/slow"), "wrapper death");
  records.push({name:"wrapper-sigkill",native:true,bytes:raw.length,sha256:sha(raw),signal:exit.signal});

  // A descendant retaining stdout past the native shell exit must prevent
  // compact publication, but must not discard the descendant's eventual bytes.
  nativeCase("descendant-writer-after-native-exit", () => invoke(forRepo("owner/descendant")), argvFor("owner/descendant"));

  // First observe each real native handler, then send the same signal to the
  // generic wrapper. A successful native handler must remain a successful
  // exit, while signal-affected capture must remain byte-exact native.
  for (const signal of ["SIGINT","SIGTERM","SIGHUP","SIGQUIT"]) {
    const repo = "owner/handled-" + signal;
    for (const wrapped of [false,true]) {
      rmSync(marker,{force:true});
      const before = observedCalls().length;
      const running = wrapped ? startCapture(node,[shell,"-c",forRepo(repo)]) :
        startCapture("/bin/bash",["-c",forRepo(repo)]);
      await until(() => existsSync(marker), "native handler ready " + signal);
      const pid = Number(readFileSync(marker,"utf8"));
      assert.ok(Number.isSafeInteger(pid) && pid > 1);
      if (wrapped) assert.ok(running.child.kill(signal));
      else process.kill(pid,signal);
      const result = await running.completed;
      assert.equal(result.code,0,"handled " + signal + " wrapped=" + wrapped);
      assert.equal(result.signal,null);
      equalBytes(result.stdout,raw,"handled " + signal + " stdout");
      equalBytes(result.stderr,Buffer.alloc(0),"handled " + signal + " stderr");
      expectOne(before,argvFor(repo),"handled " + signal);
      records.push({name:"handled-"+signal+(wrapped?"-wrapped":"-native"),native:true,
        bytes:raw.length,sha256:sha(raw),status:result.code});
    }
  }

  // A real, ambiguous existing RawStore lock prevents a save. No monkeypatch
  // of the installed package or fake success; the lock must survive unchanged.
  const lock = join(home,".cache","hugr-lean","gh-actions",".lock");
  mkdirSync(lock,{mode:0o700});
  try {
    nativeCase("real-store-lock-contention", () => invoke(command));
    for (const signal of ["SIGINT","SIGTERM","SIGHUP","SIGQUIT","SIGKILL"]) {
      rmSync(marker,{force:true});
      const before = observedCalls().length;
      const running = startCapture(node,[shell,"-c",forRepo("owner/late")]);
      await until(() => existsSync(marker),"native exit marker " + signal);
      const pid = Number(readFileSync(marker,"utf8"));
      await until(() => !existsSync("/proc/"+pid),"native producer reaped " + signal);
      // Keep the native completion distinct from the still-blocked recovery.
      await delay(250);
      assert.equal(running.child.exitCode,null,"wrapper must still own pending recovery");
      assert.equal(running.child.signalCode,null);
      assert.equal(running.out.length,0,"no replacement or partial native bytes before cancellation");
      assert.ok(running.child.kill(signal));
      const result = await running.completed;
      assert.equal(result.code,null,"late signal native status");
      assert.equal(result.signal,signal,"late signal preservation");
      equalBytes(result.stdout,raw,"late signal "+signal+" stdout");
      equalBytes(result.stderr,Buffer.alloc(0),"late signal "+signal+" stderr");
      expectOne(before,argvFor("owner/late"),"late signal "+signal);
      assert.ok(existsSync(lock),"ambiguous recovery lock was removed");
      records.push({name:"pending-recovery-"+signal,native:true,bytes:raw.length,sha256:sha(raw),signal,
        nativeProducerReaped:true,ambiguousLockRetained:true});
    }
  } finally { rmSync(lock,{recursive:true,force:true}); }

  // The normal per-user activation advertises the same generic capture
  // boundary. Exercise its generated native entry, not a fabricated shell.
  const profile = join(home,".profile");
  writeFileSync(profile,"export PATH="+quote(env.PATH)+"\n");
  const globalRoot = join(env.XDG_CONFIG_HOME,"hugr-lean","global");
  const globalEntry = join(globalRoot,"shell","bash");
  const active = () => call(node,[cli,"on"]);
  const inactive = () => call(node,[cli,"off"]);
  const fromStartup = source => call("/bin/bash",["-c",". "+quote(profile)+"\n"+source]);
  const readActivation = () => {
    const result = fromStartup('printf "%s\\n%s\\n" "$SHELL" "$PATH"');
    assert.equal(result.status,0);
    const [selected,path] = result.stdout.toString("utf8").trimEnd().split("\n");
    assert.ok(selected && path);
    return {...env,SHELL:selected,PATH:path};
  };
  // CI itself may inherit a runner FIFO (the existing global-shell tests
  // document fd142). Record the initial inventory without target paths, then
  // use a controlled ordinary caller with only its standard descriptors.
  const initialFds = call("/bin/bash",["-c",
    'for fd in /proc/$$/fd/[0-9]*; do [ -e "$fd" ] && printf "%s\\n" "${fd##*/}"; done; :']);
  const ciInheritedDescriptors = initialFds.stdout.toString("utf8").trim().split("\n").map(Number);
  assert.ok(ciInheritedDescriptors.every(Number.isSafeInteger));
  const cleanCall = (executable,args,captured = readActivation()) =>
    call("/bin/bash",["-c",closeExtraDescriptors+'exec "$@"',"lean-fixture",executable,...args],{env:captured});
  const globalCaller = (source,captured = readActivation()) =>
    cleanCall(node,["-e",caller,source],captured);
  const ordinaryFdProbe = cleanCall("/bin/bash",["-c",
    'for fd in /proc/$$/fd/[0-9]*; do [ -e "$fd" ] && printf "%s\\n" "${fd##*/}"; done; :'],env);
  assert.equal(ordinaryFdProbe.status,0);
  const ordinaryDescriptors=ordinaryFdProbe.stdout.toString("utf8").trim().split("\n").map(Number);
  console.log(JSON.stringify({ciInheritedDescriptors,ordinaryDescriptors}));
  assert.deepEqual(ordinaryDescriptors,[0,1,2],"controlled caller must actually close nonstandard descriptors");
  function inspectGlobalRoute(captured) {
    const trace=join(work,"global-route-trace");
    const result=cleanCall("strace",["-qq","-ff","-s","4096","-e","trace=execve","-o",trace,node,"-e",caller,command],captured);
    const entries=[];
    for(const file of readdirSync(work).filter(name=>/^global-route-trace\.\d+$/.test(name))) {
      for(const line of readFileSync(join(work,file),"utf8").split("\n")) {
        if(!/\)\s+= 0$/.test(line)) continue;
        const match=/^execve\("([^"]+)",/.exec(line);
        if(!match) continue;
        const path=match[1];
        entries.push({executable:path===globalEntry?"configured-entry":path===node?"node":path===env.SHELL?"native-shell":path===join(native,"gh")?"fixture-gh":path===join(globalRoot,"bin","gh")?"global-gh":"other",
          globalRun:line.includes("/dist/cli/global-run.js"),relay:line.includes("/dist/cli/shell-relay.js"),configured:line.includes('"--shell-entry"')});
      }
    }
    const evidence={status:result.status,stdoutBytes:result.stdout.length,stderrBytes:result.stderr.length,entries};
    console.log(JSON.stringify({globalRouteDiagnostic:evidence}));
    writeFileSync(join(process.env.EVIDENCE_DIR,"global-route-diagnostic.json"),JSON.stringify(evidence,null,2)+"\n");
    return result;
  }
  nativeCase("global-before-on",() => globalCaller(command));
  assert.equal(active().status,0);
  const activated = readActivation();
  assert.equal(activated.SHELL,globalEntry,"normal startup must advertise the configured shell");
  assert.equal(activated.PATH.split(":")[0],join(globalRoot,"bin"));
  compactCase("global-on-configured-shell",() => inspectGlobalRoute(activated));
  compactCase("global-on-configured-shell-untraced",() => globalCaller(command,activated));
  nativeCase("global-on-shell-internal-pipe",() => globalCaller(command+" | cat",activated));
  nativeCase("global-on-shell-file-redirect",() => globalCaller(command+" > global-native.log",activated),base,Buffer.alloc(0));
  equalBytes(readFileSync(join(work,"global-native.log")),raw,"global shell redirect file");
  nativeCase("global-on-direct-producer",() => cleanCall("gh",base,activated));
  nativeCase("global-on-path-shell-alias",() => cleanCall("bash",["-c",command],activated));
  nativeCase("global-on-outer-pipe",() => call("/bin/bash",["-c",closeExtraDescriptors+quote(globalEntry)+" -c "+quote(command)+" | cat"],{env:activated}));
  // The controlled ordinary caller must not weaken the installed preserving
  // preflight. A deliberate inherited descriptor still forces native behavior.
  nativeCase("global-on-extra-descriptor",() => call("/bin/bash",["-c",
    closeExtraDescriptors+'exec 142< "$1"; shift; exec "$@"',"lean-fixture",fixture,globalEntry,"-c",command],{env:activated}));
  assert.equal(inactive().status,0);
  nativeCase("global-off-existing-configured-shell",() => globalCaller(command,activated));
  const deactivated = readActivation();
  assert.equal(deactivated.SHELL,env.SHELL,"new callers must regain their original shell");
  nativeCase("global-off-new-shell",() => globalCaller(command,deactivated));

  const receipt = { candidate:process.env.CANDIDATE_SHA, fixture:"synthetic finite matrix logs, no external model",
    originalBytes:raw.length, originalSha256:sha(raw), tests:records, ordinaryOuterPipePreserved:true, ciInheritedDescriptors,
    universalNativeAdmission:false, disposition:"explicit generic socket-capture candidate only; arbitrary consumer authority is not established" };
  writeFileSync(join(evidence,"generic-capture-proof.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt,null,2));
} finally { rmSync(work,{recursive:true,force:true}); }
