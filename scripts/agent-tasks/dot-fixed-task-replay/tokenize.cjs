const fs=require("fs"),crypto=require("crypto");
const t=require(process.env.RUNNER_TEMP+"/token-tools/node_modules/@dqbd/tiktoken");
const e=t.get_encoding("o200k_base");
try{
 const messages=JSON.parse(fs.readFileSync(0,"utf8"));
 const result=messages.map(({id,text})=>({id,tokens:e.encode(text,[],[]).length,bytes:Buffer.byteLength(text,"utf8"),sha256:crypto.createHash("sha256").update(text,"utf8").digest("hex")}));
 process.stdout.write(JSON.stringify(result));
}finally{e.free()}
