import assert from "node:assert/strict";
import { test } from "node:test";
import { createKubectlResourceView, decodeKubectlResourcesJsonV2, resourceKinds, type ResourceKind } from "../src/profiles/kubectl-resources-json-v2.js";
import { admitKubectlResourceJson, kubectlResourcesShellReport } from "../src/cli/kubectl-resources-native.js";

function fixture(kind: ResourceKind, n = 16): string {
  return JSON.stringify({apiVersion:"v1",kind:"List",items:Array.from({length:n},(_,i)=>({
    apiVersion:kind==="Node"?"v1":"apps/v1",kind,
    metadata:{name:"resource-"+i,uid:"uid-"+i,...(kind==="Node"?{}:{namespace:"test"}),
      labels:{app:"repeated-long-resource-value",component:"shared-component"},
      annotations:{description:"This repeated resource field must be recoverable in the original JSON."}},
    spec:kind==="Node"?{unschedulable:i%3===0,providerID:"fixture://node/"+i,
      podCIDR:"10.244."+i+".0/24",taints:[{key:"fixture",effect:"NoSchedule"}]}:
      {replicas:3,selector:{matchLabels:{app:"fixture"}},template:{metadata:{labels:{app:"fixture"}},
        spec:{containers:[{name:"application",image:"registry.example.invalid/fixture:1.0.0",
          resources:{requests:{cpu:"100m",memory:"128Mi"},limits:{cpu:"500m",memory:"512Mi"}}}]}}},
    status:kind==="Node"?{conditions:[{type:"Ready",status:i%4===0?"False":"True"},
      {type:"DiskPressure",status:"False"}],capacity:{cpu:"4",memory:"16384000Ki"}}:
      {readyReplicas:i%4,availableReplicas:i%3,replicas:3}
  }))},null,4)+"\n";
}
function mustView(source:string,kind:ResourceKind) {
  const view=createKubectlResourceView(source,kind);
  assert.ok(view);
  assert.equal(decodeKubectlResourcesJsonV2(view.text),source);
  assert.ok(view.outputBytes<view.inputBytes);
  return view;
}
function mutate(source:string,fn:(root:any)=>void):string {
  const root=JSON.parse(source);fn(root);return JSON.stringify(root,null,4)+"\n";
}

for(const kind of resourceKinds)test("resource candidate exact recovery: "+kind,()=>{
  const source=fixture(kind),view=mustView(source,kind);
  assert.equal(view.count,16);
  assert.deepEqual(view.namespaces,[kind==="Node"?null:"test"]);
  assert.match(view.text,/Exact recovery: hugr-lean recover kubectl-resources-json-v2/);
  const head=view.text.slice(0,view.text.indexOf("\n# Exact JSON v2 ")).split("\n");
  const columns=JSON.parse(head[2]!);
  const original=JSON.parse(source).items;
  assert.equal(head.length-3,original.length);
  for(let i=0;i<original.length;i++){
    const x=original[i],row=JSON.parse(head[i+3]!);
    assert.equal(row.length,columns.length);
    assert.deepEqual(row.slice(0,4),[i,x.metadata.namespace??null,x.metadata.name,x.metadata.uid]);
    assert.deepEqual(row.slice(4),kind==="Node"?[x.spec.unschedulable,x.status.conditions.map((c:any)=>[c.type,c.status])]:
      [x.spec.replicas,x.status.readyReplicas,x.status.availableReplicas]);
  }
  for(const changed of [
    view.text.replace('"resource-0"','"changed"'),
    view.text.replace("null denotes absent","null denotes ready"),
    view.text.replace(/(# Exact JSON v2 \d+ )[a-f0-9]{64}/u,"$1"+"0".repeat(64)),
    view.text.slice(0,-1),view.text+"extra\n",view.text.replace("Exact recovery","Other recovery"),
  ])assert.equal(decodeKubectlResourcesJsonV2(changed),undefined);
});

test("resource candidate admits only bounded valid resource lists",()=>{
  const original=fixture("Deployment");
  for(const source of [
    fixture("Deployment",0),fixture("Deployment",1),fixture("Deployment",257),
    original.slice(0,-5),original.replace('"kind": "List"','"kind": "Status"'),
    original.replace('"kind": "List"','"kind": "List", "kind": "List"'),
    original.replace('"replicas": 3','"replicas": 9007199254740993'),
    original.replace('"replicas": 3','"replicas": 3.0000000000000001'),
    original.replace('"replicas": 3','"replicas": null'),
    original.replace('"replicas": 3','"replicas": -1'),
    mutate(original,x=>{x.items[1].metadata.uid=x.items[0].metadata.uid;}),
    mutate(original,x=>{x.items[1].metadata.name=x.items[0].metadata.name;}),
    mutate(original,x=>{delete x.items[1].metadata.namespace;}),
    mutate(original,x=>{x.items[1].apiVersion="apps/v2";}),
    mutate(original,x=>{x.items[1].kind="Service";}),
    mutate(original,x=>{x.items[1].status=null;}),
    original.replace("fixture","fi\u200bxture"),
  ])assert.equal(createKubectlResourceView(source,"Deployment"),undefined);
  assert.equal(createKubectlResourceView(original,"ReplicaSet"),undefined);
});

test("absent status remains absent, not zero or ready",()=>{
  const src=mutate(fixture("Deployment"),x=>{delete x.items[0].status;delete x.items[0].spec.replicas;});
  const view=mustView(src,"Deployment");
  assert.deepEqual(JSON.parse(view.text.split("\n")[3]!).slice(4),[null,null,null]);
  const n=mutate(fixture("Node"),x=>{delete x.items[0].status.conditions;delete x.items[0].spec.unschedulable;});
  assert.deepEqual(JSON.parse(mustView(n,"Node").text.split("\n")[3]!).slice(4),[null,null]);
  const invalid=mutate(fixture("Node"),x=>{x.items[0].status.conditions.push(x.items[0].status.conditions[0]);});
  assert.equal(createKubectlResourceView(invalid,"Node"),undefined);
});

test("native candidate report grammar and namespace gate (not capture authorization)",async()=>{
  const command="kubectl get deployments -n test --chunk-size=0 -o json";
  assert.deepEqual(admitKubectlResourceJson(command.split(" ")),{kind:"Deployment",namespace:"test"});
  assert.deepEqual(admitKubectlResourceJson("kubectl get replicasets -n test --chunk-size=0 -o json".split(" ")),{kind:"ReplicaSet",namespace:"test"});
  assert.deepEqual(admitKubectlResourceJson("kubectl get nodes --chunk-size=0 -o json".split(" ")),{kind:"Node",namespace:null});
  for(const value of [
    "kubectl get services -n test --chunk-size=0 -o json",
    "kubectl get pods -n test --chunk-size=0 -o json",
    "kubectl get deployments -A --chunk-size=0 -o json",
    "kubectl get deployments -n test -o json",
    "kubectl get deployments -n test --chunk-size=0 -o yaml",
    "kubectl get deployments -n test --chunk-size=0 -o json | cat",
    "kubectl get deployments -n test --chunk-size=0 -o json > out",
    "kubectl get deployments -n test --chunk-size=0 -o json; true",
    "kubectl get deployments -n $NS --chunk-size=0 -o json",
    "kubectl get deployments -n 'test' --chunk-size=0 -o json",
    "kubectl get nodes -n test --chunk-size=0 -o json",
    "kubectl get nodes --chunk-size=0 -o json --watch",
  ])assert.equal(kubectlResourcesShellReport(value),undefined,value);
  const report=kubectlResourcesShellReport(command);
  assert.ok(report);
  const source=fixture("Deployment"),view=await report.reduce(source);
  assert.ok(view);assert.equal(decodeKubectlResourcesJsonV2(view),source);
  assert.equal(await report.reduce(mutate(source,x=>{x.items[1].metadata.namespace="other";})),undefined);
  assert.equal(await report.reduce(fixture("ReplicaSet")),undefined);
  assert.equal(await report.reduce(fixture("Deployment",1)),undefined);
});
