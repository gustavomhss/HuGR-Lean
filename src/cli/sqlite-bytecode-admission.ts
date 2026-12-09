// Unregistered finite literal grammar for the observed SQLite CLI bytecode forms.
// Recognition only: never execute, expand, canonicalize or reconstruct the command.
import { safeJsonText } from "../profiles/kubectl-pods-json-model.js";

type Format = "json" | "csv";
export interface SqliteBytecodeAdmission {
  readonly format: Format;
  readonly database: string;
  readonly sql: string;
  readonly argv: readonly string[];
}
const prefix = ["sqlite3","-batch","-readonly","-init","/dev/null","-cmd",".explain off"] as const;
const modes = {json:["-json"],csv:["-csv","-header","-nullvalue","__NULL__"]} as const;
const commandLimit = 32 * 1024;
const forbidden = new Set([
  "INSERT","UPDATE","DELETE","REPLACE","CREATE","DROP","ALTER","ATTACH","DETACH","VACUUM",
  "PRAGMA","REINDEX","ANALYZE","BEGIN","COMMIT","ROLLBACK","SAVEPOINT","RELEASE","END"
]);

function databaseName(s: string): boolean {
  if(s.length>1024||!/^(?:\/|\.\/)?[A-Za-z0-9_][A-Za-z0-9_./-]*\.(?:db|sqlite|sqlite3)$/u.test(s))return false;
  const parts=s.replace(/^(?:\/|\.\/)/u,"").split("/");
  return parts.every(p=>p.length>0&&p!=="."&&p!==".."&&!p.startsWith("-"));
}

/** A conservative lexical subset, not a SQL parser or permission/side-effect check.
 * The caller must separately prove the actual native producer and capture boundary.
 */
function explainSelect(s: string): boolean {
  if(Buffer.byteLength(s,"utf8")>commandLimit||!safeJsonText(s))return false;
  if(!/^EXPLAIN[ \t\r\n]+(?:SELECT|WITH)(?=[ \t\r\n(])/iu.test(s))return false;
  let pos=0,seenSelect=false,ended=false;
  while(pos<s.length){
    const c=s[pos]!;
    if(/[ \t\r\n]/u.test(c)){pos++;continue;}
    if(ended)return false;
    if(c===";"){ended=true;pos++;continue;}
    if(c==="'"||c==='"'){
      pos++;let closed=false;
      while(pos<s.length){
        if(s[pos]!==c){pos++;continue;}
        if(s[pos+1]===c){pos+=2;continue;}
        pos++;closed=true;break;
      }
      if(!closed)return false;
      continue;
    }
    if(s.startsWith("--",pos)||s.startsWith("/*",pos))return false;
    const word=/^[A-Za-z_][A-Za-z0-9_]*/u.exec(s.slice(pos))?.[0];
    if(word){
      const key=word.toUpperCase();
      // END is valid within CASE; it is never the statement root in this subset.
      if(key!=="END"&&forbidden.has(key))return false;
      if(key==="SELECT")seenSelect=true;
      pos+=word.length;continue;
    }
    if(c==="."&&/^[ \t]*$/u.test(s.slice(s.lastIndexOf("\n",pos-1)+1,pos)))return false;
    if(!/[0-9.,()*/+<>=!%|&~-]/u.test(c))return false;
    pos++;
  }
  return seenSelect;
}
export function admitSqliteBytecodeArgv(argv: readonly string[]): SqliteBytecodeAdmission | undefined {
  if(!prefix.every((x,i)=>argv[i]===x))return;
  const format=argv[prefix.length]==="-json"?"json":argv[prefix.length]==="-csv"?"csv":undefined;
  if(!format)return;
  const flags=modes[format],at=prefix.length+flags.length;
  if(argv.length!==at+2||!flags.every((x,i)=>argv[prefix.length+i]===x))return;
  const database=argv[at]!,sql=argv[at+1]!;
  if(!databaseName(database)||!explainSelect(sql))return;
  return Object.freeze({format,database,sql,argv:Object.freeze([...argv])});
}

// Last argv only. Whole single-quoted word and the two usual literal
// apostrophe spellings are supported. No shell substitutions or expansions.
function literalSql(word: string): string | undefined {
  if(word.startsWith('"')){
    if(!word.endsWith('"')||word.length<2)return;
    const inner=word.slice(1,-1);
    return /["$\x60\\!\r\n]/u.test(inner)?undefined:inner;
  }
  let at=0,result="";
  while(word[at]==="'"){
    const close=word.indexOf("'",at+1);
    if(close<0)return;
    result+=word.slice(at+1,close);
    at=close+1;
    if(at===word.length)return result;
    if(word.startsWith("\\'",at)){at+=2;result+="'";}
    else if(word.startsWith('"\'"',at)){at+=3;result+="'";}
    else return;
  }
}
export function recognizeSqliteBytecodeCommand(command: string): SqliteBytecodeAdmission | undefined {
  if(Buffer.byteLength(command,"utf8")>commandLimit||!safeJsonText(command))return;
  const m=/^sqlite3 -batch -readonly -init \/dev\/null -cmd (?:'\.explain off'|"\.explain off") (-json|-csv -header -nullvalue __NULL__) ([A-Za-z0-9_./-]+) ([\s\S]+)$/u.exec(command);
  if(!m||m[0]!==command)return;
  const sql=literalSql(m[3]!);
  if(sql===undefined)return;
  return admitSqliteBytecodeArgv([...prefix,...m[1]!.split(" "),m[2]!,sql]);
}
