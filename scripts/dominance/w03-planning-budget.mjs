// Research-only logical planning budget; no host or runtime dependencies.
export const MAX_SOURCE_BYTES=1024*1024;
export const MAX_WORK=64*1024*1024;
export const MAX_TOKEN_CALLS=50000;
export const MAX_TOKEN_BYTES=16*1024*1024;
const bytes=s=>Buffer.byteLength(s,"utf8");
const ceiling=(value,max)=>{
  if(!Number.isSafeInteger(value)||value<1||value>max)throw Error("invalid planning limit");
  return value;
};
export function createPlanningBudget(tokenCount,limits={}){
  if(typeof tokenCount!=="function")throw Error("token counter required");
  const workLimit=ceiling(limits.work??MAX_WORK,MAX_WORK),
    callLimit=ceiling(limits.tokenCalls??MAX_TOKEN_CALLS,MAX_TOKEN_CALLS),
    tokenByteLimit=ceiling(limits.tokenBytes??MAX_TOKEN_BYTES,MAX_TOKEN_BYTES);
  let work=0,tokenCalls=0,tokenBytes=0,refusal=null;
  const fail=reason=>{refusal=reason;throw Error(reason);};
  function charge(n=1){
    if(refusal!==null)throw Error(refusal);
    if(!Number.isSafeInteger(n)||n<0||n>workLimit-work)fail("WORK_LIMIT");
    work+=n;
  }
  function text(s){
    if(typeof s!=="string"||s.length>MAX_SOURCE_BYTES)fail("STRING_LIMIT");
    const n=bytes(s);if(n>MAX_SOURCE_BYTES)fail("STRING_LIMIT");
    charge(n+1);return s;
  }
  function joined(parts,separator=""){
    let total=0;charge(parts.length+1);
    const sep=bytes(separator);
    for(let i=0;i<parts.length;i++){
      if(typeof parts[i]!=="string")fail("INVALID_PIECE");
      total+=bytes(parts[i])+(i?sep:0);
      if(total>MAX_SOURCE_BYTES)fail("STRING_LIMIT");
    }
    charge(total);return parts.join(separator);
  }
  function count(s){
    text(s);
    const n=bytes(s);
    if(tokenCalls>=callLimit)fail("TOKEN_CALL_LIMIT");
    if(n>tokenByteLimit-tokenBytes)fail("TOKEN_BYTE_LIMIT");
    tokenCalls++;tokenBytes+=n;
    const value=tokenCount(s);
    if(!Number.isSafeInteger(value)||value<0||value>n)fail("INVALID_TOKEN_COUNT");
    return value;
  }
  return {charge,text,joined,count,receipt:()=>({work,tokenCalls,tokenBytes,refusal})};
}
