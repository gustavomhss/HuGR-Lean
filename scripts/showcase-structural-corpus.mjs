// Frozen controlled corpus recipe. Real capture paths remain unchanged.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

export const headers = ["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const id = (family,i) => createHash("sha256").update("lean-structural-v1:"+family+":"+i).digest("hex").slice(0,12);
function nativeTable(rows, ending="\n") {
  const all=[headers,...rows];
  const widths=headers.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  return all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i]," ")).join("")).join(ending)+ending;
}
function dockerRows(family,n,kind) {
  return Array.from({length:n},(_,i)=>{
    if(kind==="heterogeneous") return [
      id(family,i), "registry.example.org/team"+i+"/service"+i+":v"+(i+1)+".2.3",
      '"node /srv/job'+i+'.js --batch '+(i+12)+'"',
      (i+2)+" minutes ago", i%2===0?"Up "+(i+1)+" minutes":"Exited ("+(i%7)+") "+(i+2)+" minutes ago",
      "127.0.0.1:"+(32000+i)+"->"+(8000+i)+"/tcp", "job-"+id("name",i)
    ];
    if(kind==="mixed") return [
      id(family,i), ["registry.example.org/acme/web:2026.12","registry.example.org/acme/worker:2026.12","postgres:17.2"][i%3],
      ['"node server.js"','"node worker.js"','"docker-entrypoint.s…"'][i%3].replace("…","..."),
      ["3 minutes ago","4 minutes ago","1 hour ago"][i%3],
      i%7===0?"Exited (7) 3 minutes ago":i%3===2?"Up About an hour (healthy)":"Up 3 minutes",
      i%3===0?"127.0.0.1:"+(31000+i)+"->8080/tcp":i%3===2?"5432/tcp":"",
      "acme-prod-"+["web","worker","db"][i%3]+"-"+String(i+1).padStart(2,"0")
    ];
    return [
      id(family,i),"registry.example.org/acme/api:2026.12.07",'"node /app/server.js --port 8080"',
      i%5===0?"4 minutes ago":"3 minutes ago","Up 3 minutes (healthy)",
      i%4===0?"127.0.0.1:"+(31000+i)+"->8080/tcp":"8080/tcp",
      "acme-prod-checkout-api-replica-"+String(i+1).padStart(2,"0")
    ];
  });
}
function turboReport(family,n,inventoryCount,heterogeneous=false) {
  const pkgs=Array.from({length:n},(_,i)=>"@lean/"+(heterogeneous?"svc-"+id(family,i).slice(0,6):"service-"+String(i+1).padStart(2,"0")));
  const lines=["","   • Packages in scope: "+pkgs.join(", "),"   • Running build in "+n+" packages","   • Remote caching disabled",""];
  for(const [i,pkg] of pkgs.entries()) {
    lines.push("::group::"+pkg+":build",
      "cache miss, executing "+id(family,i)+id(family+"cache",i).slice(0,4),
      "ℹ tsdown v0.22.14 powered by rolldown v1.1.2","ℹ Build start");
    for(let k=0;k<inventoryCount;k++) lines.push("ℹ [ESM] dist/file-"+k+".js       1.00 kB │ gzip: 0.30 kB");
    lines.push("ℹ [ESM] "+inventoryCount+" files, total: "+inventoryCount+".00 kB",
      heterogeneous?"[SOURCEMAP_BROKEN] could not read "+id("warning",i)+".ts":"[SOURCEMAP_BROKEN] could not read generated.ts",
      "  ↳ /repo/packages/"+pkg.slice(6)+"/generated.ts:42",
      "✔ Build complete in "+(50+i)+"ms","::endgroup::");
  }
  return [...lines,""," Tasks:    "+n+" successful, "+n+" total","Cached:    0 cached, "+n+" total","  Time:    8.127s ","",""].join("\n");
}
export function corpus(root) {
  const items=[];
  const d=join(root,"fixtures/profiles/docker-ps");
  const receipt=JSON.parse(readFileSync(join(d,"receipt.json"),"utf8"));
  for(const n of ["ps","ps-a","ps-all"]) {
    const r=receipt.cases.find(x=>x.name===n);
    const native=readFileSync(join(d,r.stdout),"utf8");
    if(createHash("sha256").update(native).digest("hex")!==r.boundary.sha256)throw Error("capture identity");
    items.push({name:"docker-real-"+n,family:"docker",kind:"retained-native",command:r.command.join(" "),native,expected:readFileSync(join(d,n+".expected.txt"),"utf8")});
  }
  // Fixed in advance; keep all results, including no-gain/heterogeneous holdouts.
  for(const [n,kind,eol] of [[1,"replicas","\n"],[8,"mixed","\n"],[32,"replicas","\n"],[64,"replicas","\n"],[16,"heterogeneous","\n"],[12,"mixed","\r\n"]]) {
    const name="docker-controlled-"+kind+"-"+n+(eol==="\r\n"?"-crlf":"");
    const rows=dockerRows(name,n,kind);
    items.push({name,family:"docker",kind:"controlled",command:"docker ps -a",native:nativeTable(rows,eol),expected:[headers,...rows].map(r=>r.join("\t")).join(eol)+eol});
  }
  const t=JSON.parse(readFileSync(join(root,"fixtures/profiles/turbo/cases.json"),"utf8"));
  for(const c of t.cases) items.push({name:"turbo-real-"+c.name,family:"turbo",kind:"retained-native",command:c.command.join(" "),native:c.output,expected:c.expected});
  for(const [n,k,heterogeneous] of [[8,12,false],[32,20,false],[16,4,true]]) {
    const name="turbo-controlled-"+n+(heterogeneous?"-heterogeneous":"-repeated");
    items.push({name,family:"turbo",kind:"controlled",command:"turbo build",native:turboReport(name,n,k,heterogeneous)});
  }
  return items;
}
