import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
try {
  mkdirSync(home); mkdirSync(native); writeFileSync(fixture, raw);
  const producer = "#!" + node + "\n" + [
    'const fs = require("node:fs");',
    'const argv = process.argv.slice(2);',
    'fs.appendFileSync(' + JSON.stringify(calls) + ', JSON.stringify(argv) + "\\n");',
    'const data = fs.readFileSync(' + JSON.stringify(fixture) + ');',
    'const has = kind => argv.includes("owner/" + kind);',
    'if (has("warning")) fs.writeFileSync(2, "native warning\\n");',
    'if (has("slow")) { fs.writeFileSync(1, data.subarray(0, 65536)); fs.writeFileSync(' + JSON.stringify(marker) + ', "ready"); setTimeout(() => fs.writeFileSync(1, data.subarray(65536)), 850); }',
    'else if (has("idle")) { fs.writeFileSync(1, data.subarray(0, 65536)); setTimeout(() => fs.writeFileSync(1, data.subarray(65536)), 2600); }',
    'else if (has("oversized")) { for (let i=0; i<4; i++) fs.writeFileSync(1, data); }',
    'else { fs.writeFileSync(1, data); if (has("invalid")) fs.writeFileSync(1, Buffer.from([255])); }',
    'if (has("failure")) { fs.writeFileSync(2, "native failure\\n"); process.exitCode = 27; }',
  ].join("\n") + "\n";
  writeFileSync(join(native, "gh"), producer, { mode: 0o700 });
  nativeCase("unwrapped-native", () => call("/bin/bash", ["-c", command]));
  compactCase("explicit-generic-shell", () => invoke(command));
  // Generic caller uses the existing launch/SHELL entry with no agent-specific identity.
  const caller = 'const {spawnSync}=require("node:child_process"); const r=spawnSync(process.env.SHELL, ["-c", process.argv[1]], {stdio:["ignore","pipe","pipe"],maxBuffer:33554432,timeout:60000}); if(r.error)throw r.error; process.stdout.write(r.stdout);process.stderr.write(r.stderr);process.exitCode=r.status??127;';
  compactCase("process-launch-generic-shell", () => call(node, [cli, "launch", "--", node, "-e", caller, command]));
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

  // Falsification witness: an outer pipeline consuming an *explicit collector*
  // is indistinguishable from the generic caller's pipe. Record rather than
  // silently promote this boundary into transparent/native support.
  const beforeOuter = observedCalls().length;
  const outer = call("/bin/bash", ["-c", quote(node)+" "+quote(shell)+" -c "+quote(command)+" | cat"]);
  assert.equal(outer.status, 0);
  expectOne(beforeOuter, base, "explicit-collector outer-pipe witness");
  const outerNative = outer.stdout.length === raw.length && sha(outer.stdout) === sha(raw);
  records.push({ name:"explicit-collector-outer-pipe-witness", native:outerNative, bytes:outer.stdout.length,
    sha256:sha(outer.stdout), indistinguishableSink:!outerNative });
  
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

  const receipt = { candidate:process.env.CANDIDATE_SHA, fixture:"synthetic finite matrix logs, no external model",
    originalBytes:raw.length, originalSha256:sha(raw), tests:records, outerCollectorPipeAmbiguous:!outerNative,
    universalNativeAdmission:false, disposition:"candidate proof only; external collector sink authority is not established" };
  writeFileSync(join(evidence,"generic-capture-proof.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt,null,2));
} finally { rmSync(work,{recursive:true,force:true}); }
