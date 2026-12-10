// Fixed fresh holdout, one native capture per workload, local CI daemon.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const images=["busybox:1.37.0","alpine:3.22"];
const env={...process.env,DOCKER_HOST:"unix:///var/run/docker.sock",LC_ALL:"C",TZ:"UTC"};
delete env.DOCKER_CONTEXT;
const utf8=b=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);
function docker(args){
  const r=spawnSync("docker",args,{env,timeout:120000,maxBuffer:4*1024*1024});
  assert.ifError(r.error);assert.equal(r.status,0,args[0]+": "+r.stderr.toString("utf8").slice(-1000));return r;
}
const value=args=>utf8(docker(args).stdout).trim();
const num=(prefix,i)=>prefix+"-"+String(i).padStart(2,"0");
const make=(name,i,state="running",image=i%2,port=false)=>({name,state,image,port,
  exit:state==="exited"?i%7:null,cmd:state==="exited"?["sh","-c","exit "+(i%7)]:["sleep",String(600+(i%4)*30)]});
// Frozen before any capture, not derived from the V33 corpus.
const plans=[
  {name:"single-db",args:["ps","-a"],specs:[make("db",0,"created",1)]},
  {name:"three-live",args:["ps"],specs:[make("api",0,"running",0,true),make("cache",1,"paused",1),make("worker-1",2,"running",0)]},
  {name:"nine-irregular",args:["ps","--all"],specs:["router","broker","search","ingest-blue","ingest-green","db","batch","audit","metrics"].map((s,i)=>make(s,i,i%4===0?"exited":i%4===1?"created":"running",i%2,i%4===3))},
  {name:"twenty-batch",args:["ps","-a"],specs:Array.from({length:20},(_,i)=>make(num("task",i),i,i%5<=1?"exited":i%5===2?"created":"running",i%2,i%5===4))},
  {name:"forty-service-matrix",args:["ps","--all"],specs:Array.from({length:40},(_,i)=>make(
    ["api","store","worker","auth","metrics"][i%5]+"-"+["east","west","green","blue","v2","v3","hot","cold"][Math.floor(i/5)],
    i,i%7<=1?"exited":i%7===2?"created":"running",i%2,i%7===5))},
  {name:"seventytwo-mixed",args:["ps","-a"],specs:Array.from({length:72},(_,i)=>make(num("replica",i),i,i%6===0?"exited":i%6===1?"created":"running",i%2,i%6===3))}
];
export function captureFresh(out,verify){
  mkdirSync(out,{mode:0o700});
  writeFileSync(join(out,"holdout-plan.json"),JSON.stringify(plans,null,2)+"\n");
  assert.equal(value(["ps","-aq"]),"","refuse nonempty daemon");
  const dockerVersion=value(["version","--format","{{.Server.Version}}"]),imageIds={};
  for(const image of images){
    docker(["pull",image]);imageIds[image]=value(["image","inspect",image,"--format","{{.Id}}"]);assert.match(imageIds[image],/^sha256:[a-f0-9]{64}$/);
  }
  const captures=[];
  for(const plan of plans){
    assert.equal(value(["ps","-aq"]),"");
    const owned=[],paused=[];
    try{
      for(const s of plan.specs){
        const args=["create","--name",s.name,"--label","hugr-lean.operational-holdout="+(process.env.GITHUB_RUN_ID??"local")];
        if(s.port)args.push("--publish","127.0.0.1::8080/tcp");else args.push("--network","none");
        args.push(images[s.image],...s.cmd);
        const id=value(args);assert.match(id,/^[a-f0-9]{64}$/);owned.push({...s,id});
      }
      const active=owned.filter(s=>s.state!=="created");
      if(active.length)docker(["start",...active.map(s=>s.id)]);
      for(const s of active.filter(s=>s.state==="exited"))assert.equal(value(["wait",s.id]),String(s.exit));
      for(const s of active.filter(s=>s.state==="paused")){docker(["pause",s.id]);paused.push(s.id);}
      const result=docker(plan.args);assert.equal(result.stderr.length,0);
      const raw=utf8(result.stdout),command="docker "+plan.args.join(" ");
      const expected=owned.filter(s=>plan.args.length>1||s.state==="running"||s.state==="paused");
      const truth=verify(raw,command);
      assert.equal(truth.rows.length,expected.length);
      const byId=new Map(expected.map(s=>[s.id.slice(0,12),s]));
      for(const r of truth.rows){
        const s=byId.get(r[0]);assert.ok(s);assert.equal(r[6],s.name);assert.equal(r[1],images[s.image]);
        if(s.state==="created")assert.equal(r[4],"Created");
        else if(s.state==="exited")assert.ok(r[4].startsWith("Exited ("+s.exit+") "));
        else {assert.ok(r[4].startsWith("Up "));if(s.state==="paused")assert.ok(r[4].endsWith(" (Paused)"));}
        if(s.port&&s.state==="running")assert.match(r[5],/^127\.0\.0\.1:[0-9]+->8080\/tcp$/);
        else if(!s.port)assert.equal(r[5],"");
      }
      const folder=join(out,plan.name);mkdirSync(folder,{mode:0o700});
      writeFileSync(join(folder,"native.stdout"),result.stdout);
      writeFileSync(join(folder,"native.tsv"),truth.tsv);
      writeFileSync(join(folder,"expected.json"),JSON.stringify(expected,null,2)+"\n");
      captures.push({name:plan.name,command,raw,truth,folder});
      console.log("FRESH CAPTURE",plan.name,expected.length);
    }finally{
      // Never remove unrelated containers or prune the host.
      try{if(paused.length)docker(["unpause",...paused]);}
      finally{if(owned.length)docker(["rm","--force",...owned.map(s=>s.id)]);}
    }
  }
  assert.equal(value(["ps","-aq"]),"");
  for(const image of images)assert.equal(value(["image","inspect",image,"--format","{{.Id}}"]),imageIds[image]);
  return {captures,dockerVersion,imageIds};
}
