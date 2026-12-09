// Consolidated pure candidate; intentionally not registered or natively dispatched.
// Donor paths, pinned MIT source commits and modifications: W04-IAC-EVENT-CANDIDATE.md.
import { createHash } from "node:crypto";

const LIMIT = 1024 * 1024, MAX_ROWS = 4096, MAX_GROUPS = 256;
const bytes = (s: string): number => Buffer.byteLength(s, "utf8");
const sha = (s: string): string => createHash("sha256").update(s, "utf8").digest("hex");
const legend = "# G=[UI module,resource module,provider,type]; P=[group,timestamp suffix,name,key,action,reason(null=absent)]; L=literal JSON line. Prefix+suffix is timestamp; address=module.type.name[key] (empty module/no key omitted); message=address+': Plan to '+action. Restore LF per row, in order.";
const stamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/u;
const name = /^[A-Za-z_][A-Za-z0-9_-]{0,255}$/u;
const actions = new Set(["create", "delete", "update", "replace"]);
const versions = ["E1", "E2", "E3"] as const;
type Version = (typeof versions)[number];
type JsonObject = Record<string, unknown>;
type Group = readonly [string, string, string, string];
type Key = string | number | null;
interface Row {
  readonly group: Group;
  readonly ts: string;
  readonly name: string;
  readonly key: Key;
  readonly action: string;
  readonly reason: string | null;
}
interface Source { readonly lines: readonly string[]; readonly records: readonly JsonObject[] }

const object = (x: unknown): x is JsonObject => x !== null && typeof x === "object" && !Array.isArray(x);
function canonical(raw: string): unknown {
  try { const v: unknown = JSON.parse(raw); return JSON.stringify(v) === raw ? v : undefined; }
  catch { return undefined; }
}
function cleanString(s: unknown, max = 1024): s is string {
  return typeof s === "string" && s.length <= max && !/[\x00-\x1f\x7f]/u.test(s);
}
function groupOf(x: unknown): Group | undefined {
  if (!Array.isArray(x) || x.length !== 4) return;
  const [a,b,c,d]: unknown[] = x;
  return cleanString(a) && cleanString(b) && cleanString(c) && cleanString(d) ? [a,b,c,d] : undefined;
}
function rowOf(group: Group, ts: unknown, n: unknown, key: unknown, action: unknown, reason: unknown): Row | undefined {
  if (typeof ts !== "string" || !stamp.test(ts) || typeof n !== "string" || !name.test(n) ||
      !name.test(group[3]) || !group[0] || !group[2] || group[0].length > 128 ||
      typeof action !== "string" || !actions.has(action) || !(reason === null || cleanString(reason))) return;
  if (!(key === null || cleanString(key) || typeof key === "number" && Number.isSafeInteger(key) && key >= 0)) return;
  return {group, ts, name:n, key, action, reason};
}
function renderRow(row: Row): string {
  const [ui,module,provider,type] = row.group;
  const resource = type+"."+row.name+(row.key === null ? "" : "["+JSON.stringify(row.key)+"]");
  const addr = module ? module+"."+resource : resource;
  const change: JsonObject = {resource:{addr,module,resource,implied_provider:provider,
    resource_type:type,resource_name:row.name,resource_key:row.key},action:row.action};
  if (row.reason !== null) change.reason = row.reason;
  return JSON.stringify({"@level":"info","@message":addr+": Plan to "+row.action,
    "@module":ui,"@timestamp":row.ts,change,type:"planned_change"});
}
function classify(raw: string, record: JsonObject): Row | undefined {
  if (record.type !== "planned_change" || !object(record.change) || !object(record.change.resource)) return;
  const c=record.change, r=record.change.resource;
  const group=groupOf([record["@module"],r.module,r.implied_provider,r.resource_type]);
  if (!group || Object.hasOwn(c,"reason") && c.reason === null) return;
  const row=rowOf(group,record["@timestamp"],r.resource_name,r.resource_key,c.action,Object.hasOwn(c,"reason")?c.reason:null);
  return row && renderRow(row) === raw ? row : undefined;
}
function boundedText(s: unknown): s is string {
  return typeof s === "string" && s.length <= LIMIT && bytes(s) <= LIMIT &&
    Buffer.from(s,"utf8").toString("utf8") === s && s.endsWith("\n") && !s.includes("\r");
}
function splitSource(source: string): Source | undefined {
  if (!boundedText(source)) return;
  // Bounded split avoids building an unbounded line list for newline-dense input.
  const lines=source.slice(0,-1).split("\n",MAX_ROWS+1);
  if (lines.length<2 || lines.length>MAX_ROWS) return;
  const records: JsonObject[]=[];
  for (const raw of lines) {
    const r=canonical(raw);
    if (!object(r) || typeof r.type!=="string" || r.type==="diagnostic" || r["@level"]==="error") return;
    records.push(r);
  }
  if (records[0]?.type!=="version" || records.filter(r=>r.type==="change_summary").length!==1) return;
  return {lines,records};
}
function accepts(source: Source, version: Version): boolean {
  const {records}=source, tail=records.at(-1);
  if (!tail) return false;
  if (version==="E1") return tail.type==="change_summary" && object(tail.changes) && tail.changes.operation==="plan";
  const summary=records.at(-2);
  if (!summary || summary.type!=="change_summary" || !object(summary.changes) || summary.changes.operation!=="plan" ||
      tail.type!=="outputs" || records.filter(r=>r.type==="outputs").length!==1 || tail["@level"]!=="info" ||
      !cleanString(tail["@module"]) || tail["@module"]!==summary["@module"] ||
      typeof tail["@timestamp"]!=="string" || !stamp.test(tail["@timestamp"]) || !object(tail.outputs)) return false;
  const items=Object.entries(tail.outputs);
  if (!items.length || items.length>MAX_ROWS || tail["@message"]!=="Outputs: "+items.length || Object.keys(tail).length!==6) return false;
  const allowed=version==="E2"?["create","delete","update","no-op"]:["create","delete","update","no-op","noop"];
  return items.every(([k,v])=>cleanString(k) && !!k && object(v) && Object.keys(v).length===2 &&
    typeof v.sensitive==="boolean" && typeof v.action==="string" && allowed.includes(v.action));
}
function prefix(values: readonly string[]): string {
  let p=values[0]??"";
  for (const v of values) {let i=0;while(i<p.length&&i<v.length&&p[i]===v[i])i++;p=p.slice(0,i);}
  return p;
}
function render(source: string, parsed: Source, version: Version): string | undefined {
  const typed=parsed.lines.map((l,i)=>classify(l,parsed.records[i]!));
  const accepted=typed.filter((row): row is Row => row!==undefined);
  if (accepted.length<2) return;
  const common=prefix(accepted.map(row=>row.ts)), groups: Group[]=[], ids=new Map<string,number>(), body:string[]=[];
  let size=0;
  for (let i=0;i<parsed.lines.length;i++) {
    const row=typed[i];let line:string;
    if (!row) line="L "+parsed.lines[i]!;
    else {
      const key=JSON.stringify(row.group);
      let id=ids.get(key);
      if (id===undefined) {
        if (groups.length>=MAX_GROUPS) return;
        id=groups.length;ids.set(key,id);groups.push(row.group);
      }
      line="P "+JSON.stringify([id,row.ts.slice(common.length),row.name,row.key,row.action,row.reason]);
    }
    size+=bytes(line)+1;if(size>LIMIT)return;body.push(line);
  }
  const view=["# IaC plan events "+version+" "+bytes(source)+" "+sha(source),legend,"Timestamp prefix "+JSON.stringify(common),
    ...groups.map((g,i)=>"G"+i+" "+JSON.stringify(g)),"# Rows",...body,""].join("\n");
  return bytes(view)<bytes(source) && bytes(view)<=LIMIT && decodeIacPlanEvents(view)===source ? view : undefined;
}

/** Pure recovery. Does not depend on producer, filesystem, or prior observation. */
export function decodeIacPlanEvents(view: string): string | undefined {
  try {
    if (!boundedText(view)) return;
    const lines=view.slice(0,-1).split("\n",MAX_ROWS+MAX_GROUPS+5);
    if (lines.length>MAX_ROWS+MAX_GROUPS+4 || lines[1]!==legend) return;
    const h=/^# IaC plan events (E[123]) ([1-9]\d*) ([a-f0-9]{64})$/u.exec(lines[0]??"");
    if (!h) return;
    const version=versions.find(v=>v===h[1]), expected=Number(h[2]);
    if (!version || !Number.isSafeInteger(expected) || expected>LIMIT) return;
    const pre="Timestamp prefix ";
    if (!lines[2]?.startsWith(pre)) return;
    const common=canonical(lines[2].slice(pre.length));
    if (typeof common!=="string" || common.length>40) return;
    const groups:Group[]=[];let i=3;
    while(lines[i]!=="# Rows"){
      const key="G"+groups.length+" ", line=lines[i++];
      if(groups.length>=MAX_GROUPS || !line?.startsWith(key))return;
      const group=groupOf(canonical(line.slice(key.length)));if(!group)return;groups.push(group);
    }
    i++;
    const out:string[]=[];let size=0,typed=0;
    for(;i<lines.length;i++){
      if(out.length>=MAX_ROWS)return;
      const line=lines[i]!;let raw:string;
      if(line.startsWith("L "))raw=line.slice(2);
      else if(line.startsWith("P ")){
        const r=canonical(line.slice(2));
        if(!Array.isArray(r)||r.length!==6||typeof r[0]!=="number"||!Number.isSafeInteger(r[0])||
          r[0]<0||r[0]>=groups.length||typeof r[1]!=="string"||r[1].length>40)return;
        const row=rowOf(groups[r[0]]!,common+r[1],r[2],r[3],r[4],r[5]);if(!row)return;
        raw=renderRow(row);typed++;
      }else return;
      size+=bytes(raw)+1;if(size>expected)return;out.push(raw);
    }
    if(typed<2||size!==expected)return;
    const source=out.join("\n")+"\n", parsed=splitSource(source);
    return sha(source)===h[3] && parsed && accepts(parsed,version) ? source : undefined;
  }catch{return undefined;}
}

export interface IacPlanEventsCandidate {
  readonly text:string;
  readonly version:Version;
  readonly originalTokens:number;
  readonly viewTokens:number;
  readonly originalSha256:string;
}

/** Completed successful output only. Caller owns process authority and exact fallback. */
export function proposeIacPlanEvents(source:string,count:(s:string)=>number): IacPlanEventsCandidate | undefined {
  try {
    const parsed=splitSource(source);if(!parsed)return;
    const compatible=versions.filter(version=>accepts(parsed,version));if(!compatible.length)return;
    const originalTokens=count(source);
    if(!Number.isSafeInteger(originalTokens)||originalTokens<=0||originalTokens>bytes(source))return;
    for(const version of compatible){
      const text=render(source,parsed,version);if(!text)continue;
      const viewTokens=count(text);
      if(!Number.isSafeInteger(viewTokens)||viewTokens<=0||viewTokens>bytes(text))return;
      if(viewTokens<originalTokens)return {text,version,originalTokens,viewTokens,originalSha256:sha(source)};
    }
  }catch{/* native fallback */}
  return undefined;
}
