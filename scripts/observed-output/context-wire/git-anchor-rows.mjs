// Offline research: exact subject templates for a complete raw Git-log anchor.
// Full object IDs and varying subject words stay literal. No production export.
const MARK="HUGR_GIT_ROWS_V1";
const LEGEND="Git rows in original order. A line is SHA<TAB>literal subject, or SHA<TAB>@N<TAB>literal word. For @N, reconstruct subject as templates[N][0] + word + templates[N][1]. The JSON templates and this legend are not Git rows. References from other tool results count these original expanded rows, starting at 1.";
const HEADER=MARK+"\n"+LEGEND+"\n";
const LIMIT=256*1024;
const size=s=>Buffer.byteLength(s,"utf8");
const hash=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const safe=s=>typeof s==="string"&&!/[\r\n\t]/.test(s)&&!s.includes(MARK)&&!s.includes("HUGR_RESULT_V1")&&!s.includes("HUGR_CONTEXT_WIRE_V1");
function readRows(text){
 if(typeof text!=="string"||size(text)>LIMIT||!text.endsWith("\n")||Buffer.from(text).toString("utf8")!==text)return;
 const rows=text.slice(0,-1).split("\n");
 if(rows.length<1||rows.length>4096)return;
 const out=[];
 for(const line of rows){
   const p=line.split("\t");
   if(p.length!==2||!hash.test(p[0])||!p[1]||!safe(p[1])||size(p[1])>2048)return;
   out.push({id:p[0],subject:p[1]});
 }
 return out;
}
export function restoreGitRows(text){
 if(typeof text!=="string"||size(text)>LIMIT)throw Error("input bound");
 if(!text.startsWith(HEADER)){if(text.includes(MARK))throw Error("marker collision");return text;}
 const rest=text.slice(HEADER.length),at=rest.indexOf("\n");
 if(at<0||!rest.endsWith("\n"))throw Error("invalid template header");
 const raw=rest.slice(0,at),header=JSON.parse(raw);
 if(JSON.stringify(header)!==raw||Object.keys(header).join()!=="templates"||!Array.isArray(header.templates)||header.templates.length<1||header.templates.length>128)throw Error("template schema");
 for(const t of header.templates)if(!Array.isArray(t)||t.length!==2||!t.every(safe)||!t.join("").length||size(t.join(""))>512)throw Error("template shape");
 const rows=rest.slice(at+1,-1).split("\n");
 if(rows.length<3||rows.length>4096)throw Error("row count");
 const used=new Set(),out=[];let total=0;
 for(const line of rows){
   const p=line.split("\t");
   if(!hash.test(p[0])||![2,3].includes(p.length))throw Error("row shape");
   let subject;
   if(p.length===2)subject=p[1];
   else{
     if(!/^@(0|[1-9][0-9]{0,2})$/.test(p[1])||!p[2]||/\s/u.test(p[2])||!safe(p[2]))throw Error("operand");
     const n=Number(p[1].slice(1)),t=header.templates[n];
     if(!t)throw Error("reference");
     used.add(n);subject=t[0]+p[2]+t[1];
   }
   if(!subject||!safe(subject)||size(subject)>2048)throw Error("subject");
   const row=p[0]+"\t"+subject+"\n";total+=size(row);
   if(total>LIMIT)throw Error("expansion bound");
   out.push(row);
 }
 if(used.size!==header.templates.length)throw Error("unused template");
 return out.join("");
}
export function packGitRows(text){
 const fallback=reason=>({text,changed:false,reason,templates:0,templatedRows:0});
 try{
   const rows=readRows(text);
   if(!rows||rows.length<3)return fallback("unsupported");
   const groups=new Map();let budget=30000;
   for(let i=0;i<rows.length;i++){
     const subject=rows[i].subject;
     for(const m of subject.matchAll(/\S+/gu)){
       if(--budget<0)return fallback("candidate-bound");
       const prefix=subject.slice(0,m.index),suffix=subject.slice(m.index+m[0].length);
       const fixed=size(prefix)+size(suffix);
       if(fixed<32||fixed>512)continue;
       const key=JSON.stringify([prefix,suffix]);
       let g=groups.get(key);
       if(!g){g={key,prefix,suffix,fixed,items:[]};groups.set(key,g);}
       g.items.push([i,m[0]]);
     }
   }
   const sorted=[...groups.values()].filter(g=>g.items.length>=3).sort((a,b)=>(b.fixed*b.items.length-size(b.key))-(a.fixed*a.items.length-size(a.key))||(a.key<b.key?-1:a.key>b.key?1:0));
   const assigned=new Map(),templates=[];
   for(const g of sorted){
     if(templates.length===128)break;
     const items=g.items.filter(([i])=>!assigned.has(i));
     const index=templates.length;
     const gain=items.reduce((s,[i,w])=>s+size(rows[i].subject)-size("@"+index+"\t"+w),0)-size(g.key)-1;
     if(items.length<3||gain<=0)continue;
     templates.push([g.prefix,g.suffix]);for(const [i,w] of items)assigned.set(i,[index,w]);
   }
   if(!templates.length)return fallback("no-template");
   const packed=HEADER+JSON.stringify({templates})+"\n"+rows.map((r,i)=>{
     const a=assigned.get(i);return r.id+"\t"+(a?"@"+a[0]+"\t"+a[1]:r.subject)+"\n";
   }).join("");
   if(size(packed)>=size(text)||restoreGitRows(packed)!==text)return fallback("no-gain-or-verification");
   return {text:packed,changed:true,reason:"reduced",templates:templates.length,templatedRows:assigned.size};
 }catch{return fallback("guard");}
}
export { MARK,HEADER };
