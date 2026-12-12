// Research-only raw/3 codec. No filesystem access, production imports, persisted
// validity cache, migration or RawStore integration. Quota bytes are the actual
// supplied frame length; this does not model descriptor-size races or I/O faults.
import {isUtf8} from "node:buffer";

const FORMAT2="hugr-lean/raw/2",FORMAT3="hugr-lean/raw/3";
const MAGIC=Buffer.from("HUGR-LEAN/RAW/3\n","ascii"),PREFIX_BYTES=MAGIC.length+4;
const HEADER_LIMIT=512,ID=/^[a-f0-9]{32}$/u;
// Unicode mode treats a valid surrogate pair as one non-surrogate code point.
const LONE_SURROGATE=/[\uD800-\uDFFF]/u;

function validId(id){return typeof id==="string"&&id.length===32&&ID.test(id);}
function validTimes(createdAt,expiresAt){
  return Number.isSafeInteger(createdAt)&&createdAt>=0&&Number.isSafeInteger(expiresAt)&&expiresAt>createdAt;
}

/** New frames are UTF-8 only; lone-surrogate strings use exact legacy raw/2 JSON. */
export function encodeUnescapedRecord(record){
  if(typeof record!=="object"||record===null||Array.isArray(record))throw new TypeError("Invalid raw record input");
  const {id,createdAt,expiresAt,text}=record;
  if(!validId(id)||!validTimes(createdAt,expiresAt)||typeof text!=="string")throw new TypeError("Invalid raw record input");
  if(LONE_SURROGATE.test(text))return Buffer.from(JSON.stringify({format:FORMAT2,id,createdAt,expiresAt,text}),"utf8");
  const payload=Buffer.from(text,"utf8");
  const header=Buffer.from(JSON.stringify({format:FORMAT3,id,createdAt,expiresAt,payloadBytes:payload.length}),"utf8");
  if(header.length<1||header.length>HEADER_LIMIT)throw new RangeError("Raw/3 header length is invalid");
  const length=Buffer.alloc(4);length.writeUInt32BE(header.length);
  return Buffer.concat([MAGIC,length,header,payload]);
}

function readFrame(bytes,expectedId){
  if(bytes.length<PREFIX_BYTES)throw new Error("Truncated raw/3 frame");
  const headerLength=bytes.readUInt32BE(MAGIC.length);
  if(headerLength<1||headerLength>HEADER_LIMIT||headerLength>bytes.length-PREFIX_BYTES){
    throw new RangeError("Raw/3 header length is invalid");
  }
  const headerBytes=bytes.subarray(PREFIX_BYTES,PREFIX_BYTES+headerLength);
  const header=JSON.parse(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(headerBytes));
  if(typeof header!=="object"||header===null||Array.isArray(header)||Object.keys(header).length!==5||
      header.format!==FORMAT3||!validId(header.id)||!validTimes(header.createdAt,header.expiresAt)||
      !Number.isSafeInteger(header.payloadBytes)||header.payloadBytes<0){
    throw new Error("Invalid raw/3 header");
  }
  if(header.id!==expectedId)throw new Error("Raw/3 identifier mismatch");
  const canonical=Buffer.from(JSON.stringify({format:FORMAT3,id:header.id,createdAt:header.createdAt,
    expiresAt:header.expiresAt,payloadBytes:header.payloadBytes}),"utf8");
  if(!headerBytes.equals(canonical))throw new Error("Noncanonical raw/3 header");
  const payload=bytes.subarray(PREFIX_BYTES+headerLength);
  if(header.payloadBytes!==payload.length)throw new Error("Raw/3 payload length mismatch");
  if(!isUtf8(payload))throw new TypeError("Invalid raw/3 payload UTF-8");
  return {metadata:{format:FORMAT3,id:header.id,createdAt:header.createdAt,expiresAt:header.expiresAt,bytes:bytes.length},payload};
}

// Preserve the raw/2 decoder grammar from MIT src/raw/index.ts at
// eaf186a02e4a38171d73d3ef20e81e8051aef46a. Only the input is a supplied buffer
// and bytes is its length, rather than a filesystem descriptor's stat.size.
// Whole-document BOM stripping and JSON.parse duplicate-member semantics stay.
function readLegacy(bytes,id){
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(typeof data!=="object"||data===null||Array.isArray(data)||!("format" in data)||data.format!==FORMAT2||
      !("id" in data)||data.id!==id||!("createdAt" in data)||typeof data.createdAt!=="number"||
      !Number.isSafeInteger(data.createdAt)||data.createdAt<0||!("expiresAt" in data)||typeof data.expiresAt!=="number"||
      !Number.isSafeInteger(data.expiresAt)||data.expiresAt<=data.createdAt||!("text" in data)||typeof data.text!=="string"||
      Object.keys(data).length!==5){
    throw new Error("Invalid raw record");
  }
  return {metadata:{format:FORMAT2,id,createdAt:data.createdAt,expiresAt:data.expiresAt,bytes:bytes.length},text:data.text};
}

function readRecord(bytes,expectedId){
  if(!Buffer.isBuffer(bytes))throw new TypeError("Raw codec input must be a Buffer");
  if(!validId(expectedId))throw new TypeError("Invalid raw identifier");
  return bytes.subarray(0,MAGIC.length).equals(MAGIC)?readFrame(bytes,expectedId):readLegacy(bytes,expectedId);
}

/** Every current byte is validated; scan metadata retains no payload or input buffer. */
export function scanUnescapedRecord(bytes,expectedId){
  return readRecord(bytes,expectedId).metadata;
}

/** A leading payload U+FEFF is text, not a file marker; preserve it exactly. */
export function decodeUnescapedRecord(bytes,expectedId){
  const record=readRecord(bytes,expectedId);
  return {...record.metadata,text:record.payload===undefined?record.text:
    new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(record.payload)};
}
