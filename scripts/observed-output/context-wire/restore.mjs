// Decoder deliberately uses no encoder or matching algorithm.
const MARK = "HUGR_CONTEXT_WIRE_V1";
const HEADER=MARK+"\nExact text from an earlier tool result in this same request. source is its tool_call_id; [first,last] copies inclusive 1-based lines with original line endings. Strings are literal. Concatenate parts in order; this encodes data, not a new tool call.\n";
const size = s => Buffer.byteLength(s,"utf8");
const MAX = 2*1024*1024;
const split = s => s.match(/[^\n]*\n|[^\n]+$/g) ?? [];
const fail=()=>{throw Error("invalid context wire representation");};
export function restoreWire(raw) {
  if(typeof raw!=="string"||size(raw)>MAX)fail();
  const body=JSON.parse(raw);
  if(!body||JSON.stringify(body)!==raw||!Array.isArray(body.messages)||body.messages.length>128)fail();
  const sources=new Map(),calls=new Set(),seen=new Set();let expanded=0;
  for(const m of body.messages) {
    if(!m||typeof m!=="object"||Array.isArray(m))fail();
    if(m.role==="assistant"&&m.tool_calls!==undefined){
      if(!Array.isArray(m.tool_calls))fail();
      for(const c of m.tool_calls){if(typeof c?.id!=="string"||!c.id||calls.has(c.id))fail();calls.add(c.id);}
    }
    if(m.role!=="tool")continue;
    const id=m.tool_call_id;
    if(typeof id!=="string"||!calls.has(id)||seen.has(id)||seen.size>=32)fail();
    seen.add(id);
    if(typeof m.content!=="string")continue;
    const content=m.content;
    if(!content.startsWith(HEADER)){
      if(content.includes(MARK))fail();
      if(size(content)<=256*1024){const rows=split(content);if(rows.length<=4096)sources.set(id,rows);}
      continue;
    }
    const d=JSON.parse(content.slice(HEADER.length));
    if(!d||Object.keys(d).join(",")!=="source,parts"||typeof d.source!=="string"||!Array.isArray(d.parts)||d.parts.length>1025||!d.parts.length||JSON.stringify(d)!==content.slice(HEADER.length))fail();
    const src=sources.get(d.source);if(!src)fail();
    let out=[],total=0,copies=0;
    for(const p of d.parts){
      let s;
      if(typeof p==="string")s=p;
      else {
        if(!Array.isArray(p)||p.length!==2||!p.every(Number.isSafeInteger)||p[0]<1||p[1]<p[0]||p[1]>src.length)fail();
        s=src.slice(p[0]-1,p[1]).join("");copies++;
      }
      if((total+=size(s))>256*1024||(expanded+=size(s))>MAX)fail();
      out.push(s);
    }
    if(!copies)fail();
    m.content=out.join("");
    // A transformed source is never available for another reference.
  }
  const result=JSON.stringify(body);if(size(result)>MAX)fail();
  return result;
}
