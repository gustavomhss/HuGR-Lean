// Narrow trusted HTTP/SSE front end, using Node's native streaming path as in Lean's OpenCode boundary proof.
// The Python backend alone performs actual OpenRouter requests and counts physical POSTs.
import http from "node:http";
delete process.env.OPENROUTER_API_KEY;
const upstreamHost=process.env.PILOT_UPSTREAM_HOST||"127.0.0.1";
const upstreamPort=Number(process.env.PILOT_UPSTREAM_PORT||8091);
const server=http.createServer(async(req,res)=>{
  const path=(req.url||"").split("?")[0];
  if(!["/health","/v1/models","/models","/v1/chat/completions","/chat/completions"].includes(path)){
    res.writeHead(404,{"Content-Type":"application/json",Connection:"close"});res.end('{"error":{"message":"forbidden path"}}');return;
  }
  try{
    let count=0;const parts=[];
    for await(const bytes of req){count+=bytes.length;if(count>8*1024*1024)throw Error("size");parts.push(bytes);}
    const body=Buffer.concat(parts);
    const upstream=http.request({hostname:upstreamHost,port:upstreamPort,path,method:req.method,headers:{"Content-Type":"application/json","Content-Length":body.length}},u=>{
      res.writeHead(u.statusCode??502,{"Content-Type":u.headers["content-type"]??"application/json","Cache-Control":"no-cache",Connection:"close"});
      u.pipe(res);
    });
    upstream.setTimeout(180000,()=>upstream.destroy());
    upstream.on("error",()=>{if(!res.headersSent)res.writeHead(502,{"Content-Type":"application/json",Connection:"close"});res.end('{"error":{"message":"local backend unavailable"}}');});
    upstream.end(body);
  }catch{res.writeHead(400,{"Content-Type":"application/json",Connection:"close"});res.end('{"error":{"message":"invalid local request"}}');}
});
server.requestTimeout=200000;server.listen(8092,process.env.PILOT_BIND||"0.0.0.0");
