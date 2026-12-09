// Fresh workload plan frozen with the typed implementation. No tuning
// based on observed token ratios. Use only a disposable local CI daemon.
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
const make=(name,i,state="running",port=false,health=null)=>({name,state,port,health,image:i%2,
  exit:state==="exited"?i%5:null,cmd:state==="exited"?["sh","-c","exit "+(i%5)]:["sleep",String(600+(i%3)*30)]});
const num=(prefix,i)=>prefix+"-"+String(i).padStart(2,"0");
const plans=[
  {name:"empty-all",args:["ps","--all"],specs:[]},
  {name:"four-small",args:["ps","-a"],specs:["api","cache","db","jobs"].map((v,i)=>make(v,i,i===0?"created":"running",i===2))},
  {name:"ten-operational",args:["ps"],specs:[
    make("front",0,"running",true,"healthy"),make("db",1,"running",false,"unhealthy"),
    make("queue",2,"paused"),...["scheduler","worker-a","worker-b","proxy","cache","metrics","alerts"].map((s,i)=>make(s,i+3,"running",i%3===0))
  ]},
  {name:"twentythree-jobs",args:["ps","--all"],specs:Array.from({length:23},(_,i)=>make(num("task",i),i,i%5<=1?"exited":i%5===2?"created":"running",i%5===4))},
  {name:"fiftythree-matrix",args:["ps","-a"],specs:Array.from({length:53},(_,i)=>make(
    ["api","search","gateway","db","worker","storage","proxy","web","batch"][i%9]+"-"+["east","west","blue","green","canary","stable"][Math.floor(i/9)],
    i,i%6===0?"exited":i%6===1?"created":"running",i%6===4))},
  {name:"ninetysix-mixed",args:["ps","--all"],specs:Array.from({length:96},(_,i)=>make(num("service",i),i,
    i%7<=1?"exited":i%7===2?"created":"running",i%7===5))}
];
export async function captureHybridHoldout(out,verify){
  mkdirSync(out,{mode:0o700});writeFileSync(join(out,"plan.json"),JSON.stringify(plans,null,2)+"\n");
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
      for(const spec of plan.specs){
        const args=["create","--name",spec.name,"--label","hugr-lean.hybrid-holdout="+(process.env.GITHUB_RUN_ID??"local")];
        if(spec.port)args.push("--publish","127.0.0.1::8080/tcp");else args.push("--network","none");
        if(spec.health)args.push("--health-cmd",spec.health==="healthy"?"exit 0":"exit 1","--health-interval","1s","--health-timeout","1s","--health-retries","1");
        args.push(images[spec.image],...spec.cmd);
        const id=value(args);assert.match(id,/^[a-f0-9]{64}$/);owned.push({...spec,id});
      }
      const active=owned.filter(s=>s.state!=="created");
      if(active.length)docker(["start",...active.map(s=>s.id)]);
      for(const s of active.filter(s=>s.state==="exited"))assert.equal(value(["wait",s.id]),String(s.exit));
      for(const s of active.filter(s=>s.state==="paused")){docker(["pause",s.id]);paused.push(s.id);}
      for(const s of active.filter(s=>s.health)){
        const deadline=Date.now()+20000;
        while(value(["inspect","--format","{{.State.Health.Status}}",s.id])!==s.health){
          assert.ok(Date.now()<deadline,"health check deadline");
          await new Promise(r=>setTimeout(r,200));
        }
      }
      const result=docker(plan.args);assert.equal(result.stderr.length,0);
      const raw=utf8(result.stdout),command="docker "+plan.args.join(" ");
      const truth=verify(raw,command);
      const expected=owned.filter(s=>plan.args.length>1||s.state==="running"||s.state==="paused");
      if(!expected.length)assert.ok(!truth,"empty report must remain native");
      else{
        assert.ok(truth);assert.equal(truth.rows.length,expected.length);
        const byId=new Map(expected.map(s=>[s.id.slice(0,12),s]));
        for(const r of truth.rows){
          const s=byId.get(r[0]);assert.ok(s);assert.equal(r[6],s.name);assert.equal(r[1],images[s.image]);
          if(s.state==="created")assert.equal(r[4],"Created");
          else if(s.state==="exited")assert.ok(r[4].startsWith("Exited ("+s.exit+") "));
          else{
            assert.ok(r[4].startsWith("Up "));
            if(s.state==="paused")assert.ok(r[4].endsWith(" (Paused)"));
            if(s.health)assert.ok(r[4].endsWith(" ("+s.health+")"));
          }
          if(s.port&&s.state==="running")assert.match(r[5],/^127\.0\.0\.1:[0-9]+->8080\/tcp$/);
          else if(!s.port)assert.equal(r[5],"");
        }
      }
      const folder=join(out,plan.name);mkdirSync(folder,{mode:0o700});
      writeFileSync(join(folder,"native.stdout"),result.stdout);
      if(truth)writeFileSync(join(folder,"native.tsv"),truth.tsv);
      writeFileSync(join(folder,"expected.json"),JSON.stringify(expected,null,2)+"\n");
      captures.push({name:plan.name,command,raw,truth,folder});console.log("FRESH CAPTURE",plan.name,expected.length);
    }finally{
      try{if(paused.length)docker(["unpause",...paused]);}
      finally{if(owned.length)docker(["rm","--force",...owned.map(s=>s.id)]);}
    }
  }
  assert.equal(value(["ps","-aq"]),"");
  for(const image of images)assert.equal(value(["image","inspect",image,"--format","{{.Id}}"]),imageIds[image]);
  return {captures,dockerVersion,imageIds};
}
