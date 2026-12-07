// Research only. No production exports or hooks. Exact canonical JSON or unchanged fallback.
import { createHash } from "node:crypto";
import { restoreWire } from "./restore.mjs";

export const MARK = "HUGR_CONTEXT_WIRE_V1";
export const LEGEND = "Exact text from an earlier tool result in this same request. source is its tool_call_id; [first,last] copies inclusive 1-based lines with original line endings. Strings are literal. Concatenate parts in order; this encodes data, not a new tool call.";
const PREFIX = MARK + "\n" + LEGEND + "\n";
const MAX = 2 * 1024 * 1024;
const bytes = s => Buffer.byteLength(s,"utf8");
export const sha = s => createHash("sha256").update(s).digest("hex");
const lines = s => s === "" ? [] : s.split(/(?<=\n)/);
const rec = v => v !== null && typeof v === "object" && !Array.isArray(v);

function read(raw) {
  if (typeof raw !== "string" || bytes(raw) > MAX || raw.includes(MARK)) return;
  const body = JSON.parse(raw);
  if (!rec(body) || JSON.stringify(body) !== raw || !Array.isArray(body.messages) || body.messages.length > 128) return;
  const calls = new Set(), results = new Set();
  for (const m of body.messages) {
    if (!rec(m)) return;
    if (m.role === "assistant" && m.tool_calls !== undefined) {
      if (!Array.isArray(m.tool_calls)) return;
      for (const c of m.tool_calls) {
        if (!rec(c) || typeof c.id !== "string" || !c.id || calls.has(c.id)) return;
        calls.add(c.id);
      }
    }
    if (m.role === "tool") {
      if (typeof m.tool_call_id !== "string" || !calls.has(m.tool_call_id) || results.has(m.tool_call_id)) return;
      results.add(m.tool_call_id);
    }
  }
  if (results.size > 32) return;
  return body;
}
function eligible(m, receipts) {
  const r = receipts.get(m.tool_call_id);
  if (!r || r.exit !== 0 || r.truncated !== false || typeof m.content !== "string" || r.output !== m.content) return false;
  return bytes(m.content) <= 256 * 1024;
}
function index(src) {
  const map = new Map();
  for (let i=0;i<src.length;i++) {
    const line=src[i], positions=map.get(line) ?? [];
    if (positions.length < 8) positions.push(i);
    map.set(line,positions);
  }
  return map;
}
function plan(target, anchor, budget) {
  const parts=[]; let literal="", copied=0;
  for (let i=0;i<target.length;) {
    let best=0, start=0;
    for (const p of anchor.index.get(target[i]) ?? []) {
      let n=0;
      while (p+n<anchor.lines.length && i+n<target.length && n<4096) {
        if (--budget.left<0) throw Error("comparison budget");
        if (anchor.lines[p+n]!==target[i+n]) break;
        n++;
      }
      if(n>best){best=n;start=p;}
    }
    if(best>=3 && bytes(target.slice(i,i+best).join(""))>=128) {
      if(literal){parts.push(literal);literal="";}
      parts.push([start+1,start+best]);copied+=best;i+=best;
    } else literal+=target[i++];
    if(parts.length>1024) throw Error("parts budget");
  }
  if(literal)parts.push(literal);
  if(!copied)return;
  return {text:PREFIX+JSON.stringify({source:anchor.id,parts}),copied};
}

/** Receipts are host-observed exact success/completeness, not inferred from wire text. */
export function compactWire(raw, receipts = new Map()) {
  const fallback = reason => ({status:"passthrough",reason,body:raw,references:0});
  try {
    const body=read(raw);
    if(!body)return fallback("unsupported_or_noncanonical");
    const anchors=[], budget={left:500000}; let references=0,changed=0;
    for(const m of body.messages) {
      if(m.role!=="tool"||!eligible(m,receipts))continue;
      const ls=lines(m.content);
      if(ls.length>4096)continue;
      let winner;
      for(const a of anchors) {
        const c=plan(ls,a,budget);
        if(c && bytes(JSON.stringify(c.text))<bytes(JSON.stringify(m.content)) && (!winner||bytes(JSON.stringify(c.text))<bytes(JSON.stringify(winner.text))))winner=c;
      }
      if(winner){m.content=winner.text;references+=winner.copied;changed++;}
      else anchors.push({id:m.tool_call_id,lines:ls,index:index(ls)});
    }
    if(!changed)return fallback("no_gain");
    const packed=JSON.stringify(body);
    if(bytes(packed)>=bytes(raw)||restoreWire(packed)!==raw)return fallback("verification_failed");
    return {status:"reduced",body:packed,references,changed,originalSHA256:sha(raw),transmittedSHA256:sha(packed)};
  } catch { return fallback("guard_or_budget"); }
}
