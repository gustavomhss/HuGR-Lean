const readline=require("readline"),crypto=require("crypto");
const t=require(process.env.ATLAS_NPM+"/node_modules/@dqbd/tiktoken");
const e=t.get_encoding("o200k_base");
const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
rl.on("line",line=>{
 try {
  const s=JSON.parse(line);
  const b=Buffer.from(s,"utf8");
  process.stdout.write(JSON.stringify({bytes:b.length,tokens:e.encode(s,[],[]).length,sha256:crypto.createHash("sha256").update(b).digest("hex")})+"\n");
 }catch(err){process.stdout.write(JSON.stringify({error:"tokenization_failed"})+"\n");}
});
rl.on("close",()=>e.free());
