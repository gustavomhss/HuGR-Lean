// Research-only W02 feasibility. No production registry, raw store or native route changes.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { TextDecoder } from "node:util";
import assert from "node:assert/strict";

const [sourcesArg, outputArg, depsArg] = process.argv.slice(2);
if (!sourcesArg || !outputArg || !depsArg) throw Error("usage: <sources> <output> <tokenizer-prefix>");
const require = createRequire(join(resolve(depsArg), "package.json"));
const encoder = require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens = s => encoder.encode(s, [], []).length;
const digest = b => createHash("sha256").update(b).digest("hex");
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const utf8 = b => {
  const s = decoder.decode(b);
  if (!Buffer.from(s).equals(b)) throw Error("non-exact UTF-8");
  return s;
};
const pins = {
  "hugr-lean": "624da70d48e601b9e602790db987ecf7e57284d3",
  ripgrep: "3e85c6c148fdce38a99ceeb9d2780dc7b03b4a4f",
  flask: "49943b5a94413a530761350f04e896f76e8d620e",
  vite: "e6dcf986d63006cf31fdaa3dc31fdfa4237f11b6",
};
// Independently checked original artifact 16233859261. All 16 cases, including empty grep.
const baseline = [
  ["hugr-lean","ls-files",0,93024,"0eee0840ece4de2be9adc41f3ffc5a3e027476f9f26424425b452b9acb86dfe1"],
  ["hugr-lean","ls-tree",0,246793,"42d94f3c0f4d3d244a07ab293330f57ff7d9e062a170159f407fde6c8c726125"],
  ["hugr-lean","grep-todo",0,10778,"18c4a1ae0892ea85dd5836a15d7b999b6daf113a995070cdf159b499f29ab604"],
  ["hugr-lean","grep-test",0,1348752,"19685eb5d3c01f6463bc1ec4d37accfc701dde237060d28d3a861916f4900162"],
  ["ripgrep","ls-files",0,2295,"a378cb87696e5c9307067c2f6e95455c69d939db7eca5a2938552051f4fbb3c6"],
  ["ripgrep","ls-tree",0,8531,"eecb7586d189c3bd7960dc42015a213cf3eb879c91287c59a1f597f8aacfcf4f"],
  ["ripgrep","grep-todo",0,169,"5d6e4c8106741ceda1c156e097cacdc2cabaab8bf1f41feeb68fcf267ce33ab5"],
  ["ripgrep","grep-test",0,42052,"586062761b55823a06fb020eea7ddce36114022ec5df2a61b2185b59742fe975"],
  ["flask","ls-files",0,1836,"d7bb0563f5b5bdffac597db7f45431667fb0cf4657182bd7df0a5d24cfe0464c"],
  ["flask","ls-tree",0,8330,"a8494d4d1add29e88b167bbd1e5c65c74b5e9989f4fb4d0c344436806e0af1f4"],
  ["flask","grep-todo",1,0,"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
  ["flask","grep-test",0,28589,"aab002e6e799a26f2642f2794bbb8ff0b03fabb0865800f3de2f827369e85e70"],
  ["vite","ls-files",0,39155,"d1fea4171b351046728970d0b735a0865d61cba7ec44b408a682f6d7d8409cb7"],
  ["vite","ls-tree",0,122177,"a65fa08da5e7f126cee56f0b2b3c26ef9bdcde50e0f5ba896dc687cd9fc9cb55"],
  ["vite","grep-todo",0,1093,"73bae9e9b63c22d6877935603e614e937a49593f48a1e6e0d5fe5507de7cabb2"],
  ["vite","grep-test",0,168054,"bfae184842ce12aa846d6898e6b6a977d1cd3a9485ef1cce8fdd3cf4c49ec7b4"],
];
const prefix = ["--no-pager","-c","color.ui=false","-c","core.quotepath=true",
  "-c","core.hooksPath=/dev/null","-c","core.fsmonitor=false"];
const env = { PATH: process.env.PATH, HOME: process.env.HOME, LANG:"C", LC_ALL:"C", TZ:"UTC",
  GIT_CONFIG_NOSYSTEM:"1", GIT_CONFIG_GLOBAL:"/dev/null", GIT_OPTIONAL_LOCKS:"0", GIT_TERMINAL_PROMPT:"0" };
const args = {
  "ls-files": ["ls-files"], "ls-tree": ["ls-tree","-r","HEAD"],
  "grep-todo": ["grep","-n","-I","-e","TODO","--"],
  "grep-test": ["grep","-n","-I","-e","test","--"],
};
const run = (cwd, argv) => spawnSync("git",[...prefix,...argv], {
  cwd, env, timeout:60000, maxBuffer:64*1024*1024, stdio:["ignore","pipe","pipe"] });
const rows = s => s && s.endsWith("\n") ? s.slice(0,-1).split("\n") : null;
function safePath(s) {
  return typeof s === "string" && !!s && !/[\x00-\x1f\x7f":\\]/u.test(s)
    && s.split("/").every(p=>p && p!=="." && p!=="..");
}
const parent = p => p.slice(0,p.lastIndexOf("/")+1);
const baseName = p => p.slice(p.lastIndexOf("/")+1);
const modePattern = /^[0-7]{6} (?:blob|tree|commit)$/u;
const oidPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;
function parse(kind, text, known) {
  const lines = rows(text); if (!lines) return null;
  const out = [];
  for (const line of lines) {
    if (kind === "files") {
      if (!safePath(line)) return null;
      out.push({path:line});
    } else if (kind === "tree") {
      const m = /^([0-7]{6} (?:blob|tree|commit)) ([0-9a-f]+)\t(.+)$/u.exec(line);
      if (!m || !oidPattern.test(m[2]) || !safePath(m[3])) return null;
      out.push({path:m[3], mode:m[1], oid:m[2]});
    } else {
      const m = /^([^:]+):([1-9][0-9]*):(.*)$/us.exec(line);
      if (!m || !safePath(m[1]) || !known.has(m[1])) return null;
      out.push({path:m[1], line:m[2], body:m[3]});
    }
  }
  return out;
}
const header = (kind, variant) => {
  if (kind === "files") return "[Research: D=directory prefix, F=filename; ordered tracked paths.]";
  if (kind === "tree") return "[Research: D=directory prefix, T=mode and type, F=object ID and filename; ordered tree records.]";
  return variant === "P2"
    ? "[Research: D=directory prefix, F=filename, numbered rows=source matches; V=id:exact text, R=line:id reference. Ordered occurrences.]"
    : "[Research: D=directory prefix, F=filename, numbered rows=source matches; ordered occurrences.]";
};
function encode(kind, variant, records) {
  const lines = [header(kind,variant)], dict = new Map();
  if (variant === "P2") {
    const counts = new Map();
    for (const r of records) if (r.body.length >= 32) counts.set(r.body,(counts.get(r.body)||0)+1);
    for (const [body,count] of counts) if (count>=3 && tokens(body)>=10) {
      const id = String(dict.size+1); dict.set(body,id); lines.push("V "+id+":"+body);
    }
  }
  let dir=null, path=null, mode=null;
  for (const r of records) {
    const d = parent(r.path);
    if (d !== dir) { lines.push("D "+d); dir=d; path=null; }
    if (kind === "files") lines.push("F "+baseName(r.path));
    else if (kind === "tree") {
      if (r.mode!==mode) { lines.push("T "+r.mode); mode=r.mode; }
      lines.push("F "+r.oid+"\t"+baseName(r.path));
    } else {
      if (r.path!==path) { lines.push("F "+baseName(r.path)); path=r.path; }
      const ref = dict.get(r.body);
      lines.push(ref ? "R "+r.line+":"+ref : r.line+":"+r.body);
    }
  }
  return lines.join("\n")+"\n";
}
// Separate decoding state machine. It does not use encoder records or path parser.
function decode(kind, variant, view) {
  const parts = rows(view);
  if (!parts || parts.shift()!==header(kind,variant)) throw Error("bad frame");
  const out=[], values=new Map(); let dir=null, file=null, mode=null, dataStarted=false;
  const filePath = name => {
    if (dir===null || name.includes("/") || !safePath(dir+name)) throw Error("bad path");
    return dir+name;
  };
  for (const line of parts) {
    if (line.startsWith("V ")) {
      if (kind!=="grep" || variant!=="P2" || dataStarted) throw Error("bad dictionary placement");
      const m=/^V ([1-9][0-9]*):(.*)$/us.exec(line);
      if (!m || values.has(m[1])) throw Error("bad dictionary");
      values.set(m[1],m[2]); continue;
    }
    dataStarted=true;
    if (line.startsWith("D ")) {
      dir=line.slice(2); file=null;
      if (dir && (!dir.endsWith("/") || !safePath(dir.slice(0,-1)))) throw Error("bad directory");
    } else if (line.startsWith("T ")) {
      mode=line.slice(2); if (kind!=="tree" || !modePattern.test(mode)) throw Error("bad mode");
    } else if (line.startsWith("F ")) {
      const tail=line.slice(2);
      if (kind==="tree") {
        const m=/^([0-9a-f]+)\t(.+)$/u.exec(tail);
        if (!m || !mode || !oidPattern.test(m[1])) throw Error("bad object");
        out.push(mode+" "+m[1]+"\t"+filePath(m[2]));
      } else {
        file=filePath(tail);
        if (kind==="files") out.push(file);
      }
    } else {
      if (kind!=="grep" || !file) throw Error("bad row placement");
      const ref=/^R ([1-9][0-9]*):([1-9][0-9]*)$/u.exec(line);
      if (ref) {
        if (variant!=="P2" || !values.has(ref[2])) throw Error("bad reference");
        out.push(file+":"+ref[1]+":"+values.get(ref[2]));
      } else {
        if (!/^[1-9][0-9]*:/u.test(line)) throw Error("bad match");
        out.push(file+":"+line);
      }
    }
  }
  if (!out.length) throw Error("empty reconstruction");
  return out.join("\n")+"\n";
}
function controls() {
  const known=new Set(["a/x","a/y","z"]);
  const body="same source line with repeated exact content and sufficient token count for a dictionary";
  const cases=[
    ["files","P1","a/x\na/y\nz\n"],
    ["tree","P1","100644 blob "+"a".repeat(40)+"\ta/x\n100755 blob "+"b".repeat(40)+"\ta/y\n"],
    ["grep","P1","a/x:3:hello:world\na/x:8:\na/y:10:\r\nz:1:tail\n"],
    ["grep","P2",["a/x:1:","a/y:2:","z:3:"].map(p=>p+body).join("\n")+"\n"],
  ];
  for (const [kind,variant,original] of cases) {
    const records=parse(kind,original,known); assert.ok(records);
    const view=encode(kind,variant,records); assert.equal(decode(kind,variant,view),original);
    assert.throws(()=>decode(kind,variant,"invalid\n"+view));
    assert.notEqual(decode(kind,variant,view.replace(/F [^\n]+/u,kind==="tree"?"F "+"c".repeat(40)+"\tchanged":"F changed")),original);
  }
  assert.equal(parse("grep","a/x:2:hello",known),null);
  assert.equal(parse("grep","missing:1:text\n",known),null);
  assert.equal(parse("grep","a:1:x:2:bad\n",known),null);
  assert.equal(parse("files","\"a\\tq\"\n",known),null);
  assert.equal(parse("tree","100644 blob nope\ta/x\n",known),null);
}
const results=[]; let failures=0;
try {
  controls();
  const knownFiles=new Map();
  for (const [repo,id,expectedExit,expectedTokens,expectedHash] of baseline) {
    const cwd=join(resolve(sourcesArg),repo), operation=id.startsWith("grep")?"git grep":"git "+id;
    const kind=id==="ls-files"?"files":id==="ls-tree"?"tree":"grep";
    const variants=kind==="grep"?["P1","P2"]:["P1"];
    try {
      const head=run(cwd,["rev-parse","HEAD"]);
      assert.equal(head.status,0); assert.equal(utf8(head.stdout).trim(),pins[repo]);
      const r=run(cwd,args[id]);
      if (r.error || r.signal || r.status!==expectedExit || r.stderr.length!==0)
        throw Error("native capture boundary mismatch");
      const original=utf8(r.stdout);
      const count=tokens(original);
      assert.equal(digest(r.stdout),expectedHash,"original hash drift");
      assert.equal(count,expectedTokens,"tokenizer/capture drift");
      if (kind==="files") knownFiles.set(repo,new Set((rows(original)||[]).filter(safePath)));
      const records=r.status===0 ? parse(kind,original,knownFiles.get(repo)||new Set()) : null;
      for (const variant of variants) {
        if (!records) {
          results.push({repo,id,operation,variant,nativeTokens:count,effectiveTokens:count,
            candidateTokens:null,state:"PASSTHROUGH",reason:r.status!==0?"nonzero":"unrecognized",originalSha:expectedHash});
          continue;
        }
        const view=encode(kind,variant,records);
        const reconstructed=Buffer.from(decode(kind,variant,view));
        assert.ok(reconstructed.equals(r.stdout),"independent inverse mismatch");
        const candidateTokens=tokens(view);
        results.push({repo,id,operation,variant,nativeTokens:count,candidateTokens,
          effectiveTokens:Math.min(count,candidateTokens),state:candidateTokens<count?"REDUCED":"NOT_SMALLER",
          originalSha:expectedHash,viewSha:digest(view),reconstructedSha:digest(reconstructed),
          recordCount:records.length});
      }
    } catch (e) {
      failures++;
      results.push({repo,id,operation,variants,state:"ERROR",reason:String(e),expectedHash,expectedTokens});
    }
  }
  const summary=[];
  for (const excludeSelf of [false,true]) {
    const groups=new Map();
    for (const r of results) {
      if (r.state==="ERROR" || (excludeSelf && r.repo==="hugr-lean")) continue;
      const key=r.operation+" "+r.variant;
      const g=groups.get(key)||{operation:r.operation,variant:r.variant,excludeSelf,
        cases:0,nativeTokens:0,effectiveTokens:0,reduced:0,passthrough:0};
      g.cases++;g.nativeTokens+=r.nativeTokens;g.effectiveTokens+=r.effectiveTokens;
      if (r.state==="REDUCED") g.reduced++; else g.passthrough++;
      groups.set(key,g);
    }
    for (const g of groups.values()) summary.push({...g,reductionPercent:g.nativeTokens
      ? 100*(1-g.effectiveTokens/g.nativeTokens):null});
  }
  const report={schema:"hugr-lean/dominance/w02-path-research/1",scope:"offline representation pilot; not product",
    sourceRun:48196457603,sourceArtifact:16233859261,tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base",
    candidate:process.env.GITHUB_SHA||null,failures,results,summary};
  const output=resolve(outputArg);mkdirSync(output,{recursive:true});
  writeFileSync(join(output,"w02-path-research.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W02 reversible path feasibility","",
    "| Operation | Variant | Exclude Lean | Cases | Native tokens | Effective tokens | Reduction |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: |",
    ...summary.map(s=>"| "+s.operation+" | "+s.variant+" | "+s.excludeSelf+" | "+s.cases+" | "+s.nativeTokens+" | "+s.effectiveTokens+" | "+(s.reductionPercent===null?"n/a":s.reductionPercent.toFixed(2)+"%")+" |"),
    "", "Capture/reconstruction errors: "+failures+"; intended variants: 24."].join("\n")+"\n";
  writeFileSync(join(output,"w02-path-research.md"),md);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  console.log(md);
  if(failures || results.length!==24) process.exitCode=1;
} finally { encoder.free(); }
