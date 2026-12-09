// W04-A offline controlled-data selection study; not production routing.
// Reuses the existing exact JSON v2 codec unchanged.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync,writeFileSync } from "node:fs";
import { join,resolve } from "node:path";
import { encodeKubectlJsonV2,decodeKubectlJsonV2 } from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import { safeJsonText } from "../../src/profiles/kubectl-pods-json-model.ts";
import { parseJson } from "../../src/core/structured-json.ts";

const [output,deps]=process.argv.slice(2);
if(!output||!deps)throw Error("usage: <output> <tokenizer-prefix>");
const require=createRequire(join(resolve(deps),"package.json"));
const encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoder.encode(s,[],[]).length;
const bytes=s=>Buffer.byteLength(s);
const sha=s=>createHash("sha256").update(s).digest("hex");
const families={Deployment:"apps/v1",ReplicaSet:"apps/v1",Service:"v1",Node:"v1"};
const scenarios=[["small",1],["similar",48],["varied",32],["empty",0]];
const stamp="2026-09-30T10:00:00Z";
const uid=(kind,i)=>sha(kind+":"+i).slice(0,32).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/u,"$1-$2-$3-$4-$5");
function metadata(kind,i,scenario){
  const varied=scenario==="varied", group=varied?i%5:0;
  const component=["web","worker","api","scheduler","cache"][group];
  const name=component+"-"+String(i).padStart(3,"0");
  const ns=["application","batch","shared","staging","analytics"][group];
  return {
    name,...(kind==="Node"?{}:{namespace:ns}),uid:uid(kind,i),resourceVersion:String(100000+i*17),
    creationTimestamp:stamp,
    labels:{"app.kubernetes.io/name":component,"app.kubernetes.io/part-of":"dominance-controlled-inventory",
      "app.kubernetes.io/managed-by":"fixture-controller","app.kubernetes.io/component":component,
      "app.kubernetes.io/version":varied?"2."+group+".0":"2.0.0",
      ...(varied&&i%3===0?{"topology.kubernetes.io/zone":"zone-"+(i%3)}:{})},
    annotations:{"inventory.example/description":"Synthetic resource inventory used only for deterministic compression measurements",
      ...(varied&&i%4===0?{"inventory.example/group":ns+"/"+component}:{})},
    ...(kind==="Deployment"||kind==="ReplicaSet"?{generation:1+i%4}:{})
  };
}
function workload(kind,i,scenario,m){
  const varied=scenario==="varied", c=m.labels["app.kubernetes.io/component"], desired=varied?1+i%7:3;
  const ready=varied&&i%5===0?desired-1:desired, available=varied&&i%7===0?Math.max(0,ready-1):ready;
  const containers=[{name:"application",image:"registry.example.invalid/fixture/"+c+":"+m.labels["app.kubernetes.io/version"],
    imagePullPolicy:"IfNotPresent",ports:[{name:"http",containerPort:8080,protocol:"TCP"}],
    resources:{requests:{cpu:"100m",memory:"128Mi"},limits:{cpu:"500m",memory:"512Mi"}},
    readinessProbe:{httpGet:{path:"/ready",port:8080,scheme:"HTTP"},initialDelaySeconds:2,periodSeconds:5,timeoutSeconds:1,failureThreshold:3},
    livenessProbe:{httpGet:{path:"/health",port:8080,scheme:"HTTP"},periodSeconds:10,timeoutSeconds:2,failureThreshold:3},
    env:[{name:"APP_ENV",value:"controlled"},{name:"LOG_LEVEL",value:varied&&i%2===0?"debug":"info"}],
    securityContext:{allowPrivilegeEscalation:false,readOnlyRootFilesystem:true,runAsNonRoot:true}}];
  if(varied&&i%4===0)containers.push({name:"sidecar",image:"registry.example.invalid/fixture/sidecar:1.0.0",
    resources:{requests:{cpu:"50m",memory:"32Mi"},limits:{cpu:"200m",memory:"128Mi"}},args:["--mode=fixture"]});
  const spec={replicas:desired,selector:{matchLabels:{component:c}},template:{metadata:{labels:{component:c,release:"stable"}},
    spec:{containers,restartPolicy:"Always",terminationGracePeriodSeconds:30,dnsPolicy:"ClusterFirst",
      schedulerName:"default-scheduler",securityContext:{runAsNonRoot:true},serviceAccountName:"default"}},
    ...(kind==="Deployment"?{strategy:{type:"RollingUpdate",rollingUpdate:{maxUnavailable:"25%",maxSurge:"25%"}},revisionHistoryLimit:10,progressDeadlineSeconds:600}:{minReadySeconds:0})};
  const status={observedGeneration:m.generation,replicas:desired,readyReplicas:ready,availableReplicas:available,
    ...(kind==="Deployment"?{updatedReplicas:desired,unavailableReplicas:desired-available}:{fullyLabeledReplicas:desired}),
    conditions:[{type:"Available",status:available===desired?"True":"False",
      lastTransitionTime:stamp,reason:available===desired?"MinimumReplicasAvailable":"MinimumReplicasUnavailable",
      message:available===desired?"Resource has minimum availability.":"Resource is waiting for available replicas."}]};
  if(kind==="ReplicaSet")m.ownerReferences=[{apiVersion:"apps/v1",kind:"Deployment",name:c,uid:uid("Deployment",i%5),controller:true,blockOwnerDeletion:true}];
  return {apiVersion:families[kind],kind,metadata:m,spec,status};
}
function service(i,scenario,m){
  const varied=scenario==="varied", headless=varied&&i%5===0;
  const ports=[{name:"http",protocol:"TCP",port:80,targetPort:8080}];
  if(varied&&i%3===0)ports.push({name:"metrics",protocol:"TCP",port:9090,targetPort:9090});
  const clusterIP=headless?"None":"10.96."+Math.floor(i/250)+"."+(i%250+1);
  return {apiVersion:"v1",kind:"Service",metadata:m,
    spec:{ports,selector:{component:m.labels["app.kubernetes.io/component"]},clusterIP,clusterIPs:[clusterIP],
      type:"ClusterIP",sessionAffinity:"None",ipFamilies:["IPv4"],ipFamilyPolicy:"SingleStack",internalTrafficPolicy:"Cluster"},
    status:{loadBalancer:{}}};
}
function node(i,scenario,m){
  const varied=scenario==="varied", unhealthy=varied&&i%7===0;
  m.name="fixture-node-"+String(i).padStart(3,"0");
  const conditions=["MemoryPressure","DiskPressure","PIDPressure","Ready"].map(type=>({
    type,status:type==="Ready"?(unhealthy?"False":"True"):"False",
    lastHeartbeatTime:stamp,lastTransitionTime:stamp,reason:type==="Ready"?(unhealthy?"KubeletNotReady":"KubeletReady"):"FixtureNoPressure",
    message:type==="Ready"?(unhealthy?"Controlled node not ready":"Controlled node ready"):"Controlled node reports no pressure"}));
  return {apiVersion:"v1",kind:"Node",metadata:m,
    spec:{podCIDR:"10.244."+i+".0/24",podCIDRs:["10.244."+i+".0/24"],providerID:"fixture:///node/"+i,
      unschedulable:varied&&i%4===0,...(varied&&i%4===0?{taints:[{key:"fixture",effect:"NoSchedule"}]}:{})},
    status:{capacity:{cpu:varied&&i%2?"8":"4",memory:"16384000Ki",pods:"110","ephemeral-storage":"100000000Ki"},
      allocatable:{cpu:"3900m",memory:"15000000Ki",pods:"110","ephemeral-storage":"90000000Ki"},
      conditions,addresses:[{type:"InternalIP",address:"192.0.2."+(i+1)},{type:"Hostname",address:m.name}],
      daemonEndpoints:{kubeletEndpoint:{Port:10250}},
      nodeInfo:{machineID:uid("machine",i),systemUUID:uid("system",i),bootID:uid("boot",i),
        kernelVersion:"6.8.0-fixture",osImage:"Controlled Linux",containerRuntimeVersion:"containerd://2.0.0",
        kubeletVersion:"v1.32.2",kubeProxyVersion:"v1.32.2",operatingSystem:"linux",architecture:"amd64"},
      images:[{names:["registry.example.invalid/fixture/web:2.0.0"],sizeBytes:12345678},
        {names:["registry.example.invalid/fixture/worker:2.0.0"],sizeBytes:23456789}]}
  };
}
function fixture(kind,scenario,count){
  const items=Array.from({length:count},(_,i)=>{
    const m=metadata(kind,i,scenario);
    return kind==="Node"?node(i,scenario,m):kind==="Service"?service(i,scenario,m):workload(kind,i,scenario,m);
  });
  return JSON.stringify({apiVersion:"v1",kind:"List",metadata:{resourceVersion:"120000"},items},null,4)+"\n";
}
const isRecord=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const name=x=>typeof x==="string"&&/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/u.test(x);
const identifier=x=>typeof x==="string"&&/^[A-Za-z0-9._:-]{1,254}$/u.test(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const replica=x=>x===undefined?null:nonnegative(x)?x:undefined;
const columns=kind=>["ordinal","namespace","name","uid",...(kind==="Node"?["unschedulable","conditions(type,status)"]:
  kind==="Service"?["type","clusterIP","ports"]:["desired","ready","available"])];
function makeIndex(source,kind){
  if(!Object.hasOwn(families,kind)||!safeJsonText(source)||!parseJson(source))return;
  const root=JSON.parse(source);
  if(!isRecord(root)||root.kind!=="List"||root.apiVersion!=="v1"||!Array.isArray(root.items)||root.items.length>256)return;
  const identities=new Set(),uids=new Set(),rows=[];
  for(const [i,item] of root.items.entries()){
    if(!isRecord(item)||item.kind!==kind||item.apiVersion!==families[kind]||!isRecord(item.metadata)||!isRecord(item.spec))return;
    const m=item.metadata,s=item.spec,t=item.status;
    if(t!==undefined&&!isRecord(t))return;
    if(!name(m.name)||!identifier(m.uid)||(kind==="Node"?m.namespace!==undefined:!name(m.namespace)))return;
    const key=JSON.stringify([m.namespace??null,m.name]);
    if(identities.has(key)||uids.has(m.uid))return;
    identities.add(key);uids.add(m.uid);
    const row=[i,m.namespace??null,m.name,m.uid];
    if(kind==="Node"){
      if(s.unschedulable!==undefined&&typeof s.unschedulable!=="boolean")return;
      if(t?.conditions!==undefined&&!Array.isArray(t.conditions))return;
      const conds=t?.conditions===undefined?null:[];
      const types=new Set();
      for(const c of t?.conditions??[]){
        if(!isRecord(c)||typeof c.type!=="string"||!c.type||types.has(c.type)||!["True","False","Unknown"].includes(c.status))return;
        types.add(c.type);conds.push([c.type,c.status]);
      }
      row.push(s.unschedulable??null,conds);
    }else if(kind==="Service"){
      if(typeof s.type!=="string"||typeof s.clusterIP!=="string"||!Array.isArray(s.ports)||!s.ports.every(isRecord))return;
      row.push(s.type,s.clusterIP,s.ports);
    }else{
      const values=[replica(s.replicas),replica(t?.readyReplicas),replica(t?.availableReplicas)];
      if(values.includes(undefined))return;
      row.push(...values);
    }
    rows.push(row);
  }
  return ["# Resource index "+kind+"; null denotes absent; source item ordinal is zero-based.",
    JSON.stringify(columns(kind)),...rows.map(row=>JSON.stringify(row))].join("\n")+"\n";
}
function candidate(source,kind){
  const index=makeIndex(source,kind);
  if(index===undefined)return;
  const encoded=encodeKubectlJsonV2(source);
  if(!encoded)return;
  return index+encoded.data;
}
// Separate consumer: parse original resource records, then check the literal index columns.
function oracle(source,kind,view){
  assert.equal(decodeKubectlJsonV2(view),source,"exact inverse");
  const marker=view.indexOf("# Exact JSON v2 ");
  assert.ok(marker>0);
  const lines=view.slice(0,marker).trimEnd().split("\n");
  assert.equal(lines.shift(),"# Resource index "+kind+"; null denotes absent; source item ordinal is zero-based.");
  const keys=JSON.parse(lines.shift());
  assert.deepEqual(keys,columns(kind));
  const original=JSON.parse(source).items;
  assert.equal(lines.length,original.length);
  lines.forEach((line,i)=>{
    const row=JSON.parse(line),item=original[i];
    const byKey=Object.fromEntries(keys.map((key,j)=>[key,row[j]]));
    assert.equal(row.length,keys.length);assert.equal(byKey.ordinal,i);
    assert.equal(item.kind,kind);assert.equal(byKey.name,item.metadata.name);
    assert.equal(byKey.uid,item.metadata.uid);assert.equal(byKey.namespace,item.metadata.namespace??null);
    if(kind==="Service"){
      assert.equal(byKey.type,item.spec.type);
      assert.equal(byKey.clusterIP,item.spec.clusterIP);
      assert.deepEqual(byKey.ports,item.spec.ports);
    }else if(kind==="Node"){
      assert.equal(byKey.unschedulable,item.spec.unschedulable??null);
      const actual=byKey["conditions(type,status)"],expected=item.status?.conditions;
      if(expected===undefined)assert.equal(actual,null);
      else{assert.equal(actual.length,expected.length);expected.forEach((c,k)=>{
        assert.equal(actual[k][0],c.type);assert.equal(actual[k][1],c.status);
      });}
    }else{
      assert.equal(byKey.desired,item.spec.replicas??null);
      assert.equal(byKey.ready,item.status?.readyReplicas??null);
      assert.equal(byKey.available,item.status?.availableReplicas??null);
    }
  });
}
function controls(){
  const original=fixture("Deployment","similar",4);
  assert.ok(makeIndex(original,"Deployment"));
  assert.equal(candidate(original.slice(0,-20),"Deployment"),undefined);
  assert.equal(candidate(original,"Service"),undefined);
  assert.equal(candidate(original.replace('"kind": "List"','"kind": "Status"'),"Deployment"),undefined);
  assert.equal(candidate(original.replace('"apiVersion": "apps/v1"','"apiVersion": "apps/v2"'),"Deployment"),undefined);
  const duplicate=JSON.parse(original);duplicate.items.push(duplicate.items[0]);
  assert.equal(candidate(JSON.stringify(duplicate,null,4)+"\n","Deployment"),undefined);
  const missing=JSON.parse(original);delete missing.items[0].metadata.uid;
  assert.equal(candidate(JSON.stringify(missing,null,4)+"\n","Deployment"),undefined);
  assert.equal(candidate(original.replace('"kind": "List"','"kind": "List", "kind": "List"'),"Deployment"),undefined);
  assert.equal(candidate(original.replace("120000","120000\u200b"),"Deployment"),undefined);
  const result=candidate(original,"Deployment");
  assert.ok(result);oracle(original,"Deployment",result);
  const corruptIndex=result.replace('"web-000"','"changed-name"');
  assert.notEqual(result,corruptIndex);assert.throws(()=>oracle(original,"Deployment",corruptIndex));
  const corruptBody=result.replace(/(# Exact JSON v2 \d+ )[a-f0-9]{64}/u,"$1"+"0".repeat(64));
  assert.equal(decodeKubectlJsonV2(corruptBody),undefined);
  const absent=JSON.parse(fixture("Node","small",1));delete absent.items[0].status.conditions;delete absent.items[0].spec.unschedulable;
  const index=makeIndex(JSON.stringify(absent,null,4)+"\n","Node");assert.ok(index);
  const values=JSON.parse(index.trimEnd().split("\n").at(-1));assert.deepEqual(values.slice(-2),[null,null]);
}
const results=[];let failures=0;
try{
  controls();
  if(process.argv[4]==="--emit-client") {
    const {emitFixtures}=await import("./w04-kube-client-score.mjs");
    emitFixtures({output,families,fixture,sha});
  } else if(process.argv[4]==="--score-client") {
    const {scoreCaptures}=await import("./w04-kube-client-score.mjs");
    scoreCaptures({output,captureDir:process.argv[5],fixtureDir:process.argv[6],families,candidate,oracle,tokens,bytes,sha,decodeKubectlJsonV2});
  } else if(process.argv[4]==="--score-cluster") {
    const {scoreCluster}=await import("./w04-kube-cluster-score.mjs");
    scoreCluster({output,captureDir:process.argv[5],candidate,oracle,tokens,bytes,sha,decodeKubectlJsonV2});
  } else {
  for(const kind of Object.keys(families))for(const [scenario,count] of scenarios){
    const original=fixture(kind,scenario,count),n=tokens(original),start=process.hrtime.bigint();
    const base={kind,scenario,count,sourceSha:sha(original),nativeBytes:bytes(original),nativeTokens:n};
    try{
      const view=candidate(original,kind);
      const ms=Number(process.hrtime.bigint()-start)/1e6;
      if(view===undefined){results.push({...base,state:"PASSTHROUGH",effectiveTokens:n,effectiveBytes:bytes(original),elapsedMs:ms});continue;}
      oracle(original,kind,view);
      const c=tokens(view),b=bytes(view),reduced=c<n&&b<bytes(original);
      results.push({...base,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:c,candidateBytes:b,
        effectiveTokens:reduced?c:n,effectiveBytes:reduced?b:bytes(original),viewSha:sha(view),
        reconstructedSha:sha(decodeKubectlJsonV2(view)),indexOracle:"PASS",elapsedMs:ms});
    }catch(e){failures++;results.push({...base,state:"ERROR",error:String(e)});}
  }
  const summary=[];
  for(const kind of ["all",...Object.keys(families)])for(const scope of ["large","global"]){
    const selected=results.filter(r=>(kind==="all"||r.kind===kind)&&(scope==="global"||["similar","varied"].includes(r.scenario)));
    const measured=selected.filter(r=>Number.isInteger(r.effectiveTokens));
    const before=measured.reduce((a,r)=>a+r.nativeTokens,0),after=measured.reduce((a,r)=>a+r.effectiveTokens,0);
    summary.push({kind,scope,cases:measured.length,planned:selected.length,before,after,reductionPercent:before?100*(1-after/before):null});
  }
  const out=resolve(output);mkdirSync(out,{recursive:true});
  const report={schema:"hugr-lean/dominance/kube-resource-feasibility/1",scope:"synthetic offline fixtures; not native qualification",
    candidate:process.env.GITHUB_SHA||null,codecBaseline:"624da70d48e601b9e602790db987ecf7e57284d3",tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base",
    failures,controls:"PASS",results,summary};
  writeFileSync(join(out,"w04-kube-resource-feasibility.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 controlled resource codec feasibility","","| Family | Scope | Measured | Original | Effective | Reduction |","| --- | --- | ---: | ---: | ---: | ---: |",
    ...summary.map(r=>"| "+r.kind+" | "+r.scope+" | "+r.cases+"/"+r.planned+" | "+r.before+" | "+r.after+" | "+(r.reductionPercent===null?"n/a":r.reductionPercent.toFixed(2)+"%")+" |"),
    "","Capture/reconstruction errors: "+failures+"; intended observations: 16."].join("\n")+"\n";
  writeFileSync(join(out,"w04-kube-resource-feasibility.md"),md);console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(failures||results.length!==16)process.exitCode=1;
  }
}finally{encoder.free();}
