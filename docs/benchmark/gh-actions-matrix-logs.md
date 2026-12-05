# GitHub Actions matrix log research

These are offline measurements of the raw output of GitHub CLI 2.79.0, using `o200k_base`. The research codec emits job/step and minute prefixes once per run of identical prefixes. It then references exact payloads seen in at least two jobs with the same reported step label. The test reconstructs both candidate encodings and byte-compares them to each original. It allows unrecognized lines to remain literal. Some GitHub CLI captures have only `UNKNOWN STEP`. The shared-text metric in that case measures literal repetition, without attributing a common step.

| Public capture | Bytes | Original tokens | Metadata only | Metadata + sharing | Reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Lean verify, three OS](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47533390872) | 7,198,130 | 2,441,112 | 1,021,479 | 844,009 | 65.4% |
| [GitHub CLI, six successful jobs](https://github.com/cli/cli/actions/runs/47521766050) | 464,232 | 186,994 | 111,644 | 79,266 | 57.6% |
| [GitHub CLI, Windows build failure in six jobs](https://github.com/cli/cli/actions/runs/47482515888) | 434,849 | 175,322 | 105,583 | 76,959 | 56.1% |
| Same failure, native `--log-failed` | 79,377 | 31,072 | 18,082 | 18,082 | 41.8% |

The largest packed sample still has 844,009 tokens. These numbers establish compressibility and recoverability. The product still needs a bounded first view and proof of a faster, evidence-backed reading of divergences.

The failing run reports `build (windows-latest)` as its only failed job. Its original log includes a failure for `github.com/cli/cli/v2/internal/ghcmd`. The Ubuntu and macOS builds passed. In the captured full log all six jobs have the reported label `UNKNOWN STEP`. Use the common go-test command anchor rather than an inferred step. The Ubuntu, macOS and Windows anchors are source lines 565, 2108 and 2993. The corresponding package results are lines 606, 2149 and 3076. The exact failing test starts at line 3034. Recheck offsets whenever the input hash changes.

## Reproduce

From the repository root with Node 22+, `gh` authenticated for public Actions log downloads, and npm available:

```bash
research_dir=$(mktemp -d)
npm install --prefix "$research_dir" --no-save --ignore-scripts @dqbd/tiktoken@1.0.22
gh run view 47533390872 -R gustavomhss/HuGR-Lean --log > "$research_dir/lean.log"
gh run view 47521766050 -R cli/cli --log > "$research_dir/cli-pass.log"
gh run view 47482515888 -R cli/cli --log > "$research_dir/cli-mixed.log"
gh run view 47482515888 -R cli/cli --log-failed > "$research_dir/cli-failed-only.log"
awk '/^<!-- codec-start -->$/{inside=1;next} /^<!-- codec-end -->$/{inside=0} inside && !/^```/' \
  docs/benchmark/gh-actions-matrix-logs.md > "$research_dir/matrix-research.mjs"
node "$research_dir/matrix-research.mjs" "$research_dir"/*.log
```

Reference SHA-256 values for the exact measured bytes. A different GitHub CLI version or native log formatting can change the input. If log retention makes a run unavailable, use a new public matrix with the same case and record its run, CLI version and hashes.

| Capture | SHA-256 |
| --- | --- |
| `lean.log` | `b8d5e477b2cd42b5135556f1a6d52e2646f0aed47348cc0c052ac8bbd4b56803` |
| `cli-pass.log` | `ca23653c3f335a4c44c4ef7ab528771c3d418dbc72f9f8f32a0e8698c15e1063` |
| `cli-mixed.log` | `f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e` |
| `cli-failed-only.log` | `23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6` |

Native `gh --log-failed` and [gh-bench](https://github.com/undont/gh-bench#gh-bench-failures) already expose failures. [CI Log Diff](https://cilogdiff.dev/docs/) compares two logs with source locations. [RTK's gh implementation](https://github.com/rtk-ai/rtk/blob/develop/src/cmds/git/gh_cmd.rs) passes `--log` and `--log-failed` through. [Sift](https://github.com/agents-sdk/sift#content-aware-compression) offers generic log compaction and recovery. The proposal's differentiating case is surfacing exact differences and shared evidence across jobs of one run in the normal command path.

## Offline codec

<!-- codec-start -->
```javascript
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { get_encoding } from "@dqbd/tiktoken";

assert.ok(process.argv.length > 2, "provide at least one raw gh log");
const tokenizer = get_encoding("o200k_base");
const metric=text=>({bytes:Buffer.byteLength(text),tokens:tokenizer.encode(text,[],[]).length});
const SHA=text=>createHash("sha256").update(text).digest("hex");
for(const filename of process.argv.slice(2)){
 const raw=readFileSync(filename);
 const original=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(raw);
 const matches=/^([^\t]+)\t([^\t]+)\t(\ufeff?\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)( ?)(.*)$/su;
 const originalRows=original.match(/[^\n]*\n|[^\n]+$/gu)??[];
 const records=originalRows.map(line=>{
   const end=line.endsWith("\n")?"\n":"";
   const m=matches.exec(end?line.slice(0,-1):line);
   return m ? {job:m[1],step:m[2],time:m[3],space:m[4],body:m[5],end} : {raw:line};
 });
 const external=new Map(), collected=new Map();
 for(const x of records){
   if(!("job" in x) || x.body.length<10)continue;
   const key=x.step+"\n"+x.body;
   const group=collected.get(key)??{body:x.body,n:0,jobs:new Set()};
   group.n++;group.jobs.add(x.job);
   collected.set(key,group);
 }
 const definitions=[];
 for(const [key,x] of collected){
   if(x.jobs.size<2)continue;
   const id=String(definitions.length+1);
   const bytes=Buffer.byteLength(x.body);
   if(bytes*(x.n-1)<=id.length*(x.n+1)+3)continue;
   definitions.push(x.body);
   external.set(key,id);
 }
 function encode(share){
   const output=[];
   if(share)for(const body of definitions)output.push("D\t"+body+"\n");
   let previous, minute;
   for(const x of records){
     if("raw" in x){output.push("X\t"+x.raw);continue;}
     const key=x.job+"\t"+x.step;
     if(previous!==key){output.push("J\t"+key+"\n");previous=key;}
     const index=share?external.get(x.step+"\n"+x.body):undefined;
     const format=x.space?"1":"0";
     const time=x.time.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:)(.*)$/u);
     if(time && time[1]!==minute){output.push("T\t"+time[1]+"\n");minute=time[1];}
     output.push(format+(time?.[2]??x.time)+"\t"+(index===undefined?"L"+x.body:"R"+index)+x.end);
   }
   return output.join("");
 }
 function decode(compact){
   let source="", prefix="", minute="";
   const dictionary=[];
   for(const line of compact.match(/[^\n]*\n|[^\n]+$/gu)??[]){
     if(line.startsWith("D\t")){dictionary.push(line.slice(2,-1));continue;}
     if(line.startsWith("J\t")){prefix=line.slice(2,-1);continue;}
     if(line.startsWith("T\t")){minute=line.slice(2,-1);continue;}
     if(line.startsWith("X\t")){source+=line.slice(2);continue;}
     const end=line.endsWith("\n")?"\n":"";
     const tab=line.indexOf("\t");
     const code=line[tab+1];
     const body=line.slice(tab+2,end?-1:undefined);
     const time=line.slice(1,tab);
     source+=prefix+"\t"+(time.includes("T")?time:minute+time)+(line[0]==="1"?" ":"")+(code==="R"?dictionary[Number(body)-1]:body)+end;
   }
   return source;
 }
 const base=encode(false), compact=encode(true);
 assert.ok(Buffer.from(decode(base)).equals(raw));
 assert.ok(Buffer.from(decode(compact)).equals(raw));
 const matrix=[...new Set(records.filter(x=>"job" in x).map(x=>x.job))];
 const steps=[...new Set(records.filter(x=>"job" in x).map(x=>x.step))];
 const repeatedRows=records.filter(x=>"job" in x&&external.has(x.step+"\n"+x.body)).length;
 const report={filename,SHA256:SHA(original),rows:records.length,jobs:matrix.length,steps:steps.length,recognized:records.filter(x=>"job" in x).length,sharedDistinct:definitions.length,sharedRows:repeatedRows,
   original:metric(original),frameOnly:metric(base),shared:metric(compact),byteExact:true};
 console.log(JSON.stringify(report));
}
tokenizer.free();
```
<!-- codec-end -->
