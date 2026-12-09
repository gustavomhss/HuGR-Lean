import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile, chmod } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { RawStore } from "../src/raw/index.js";
import { admitSqliteBytecodeArgv, recognizeSqliteBytecodeCommand } from "../src/cli/sqlite-bytecode-admission.js";
import { recoverSqliteBytecodeDocument, sqliteBytecodeRecallId, sqliteBytecodeShellReport } from "../src/cli/sqlite-bytecode-report.js";
import { selectSqliteBytecode } from "../src/profiles/sqlite-bytecode-selection.js";

const prefix="sqlite3 -batch -readonly -init /dev/null -cmd '.explain off'";
const sql="EXPLAIN WITH r AS (SELECT 'São Paulo, \"VIP\"' AS label) SELECT label FROM r;";
const quoted=(s:string)=>"'"+s.replaceAll("'","'\\''")+"'";
const shlex=(s:string)=>"'"+s.replaceAll("'","'\"'\"'")+"'";
const argv=["sqlite3","-batch","-readonly","-init","/dev/null","-cmd",".explain off","-json","fixture.db",sql];
const command=prefix+" -json fixture.db "+quoted(sql);
const csvCommand=prefix+" -csv -header -nullvalue __NULL__ /tmp/fixture.db 'EXPLAIN SELECT id FROM fixture;'";
test("finite observed argv grammar and literal apostrophe forms",()=>{
  const expected=admitSqliteBytecodeArgv(argv);
  assert.ok(expected);assert.deepEqual(expected.argv,argv);
  assert.deepEqual(recognizeSqliteBytecodeCommand(command),expected);
  assert.deepEqual(recognizeSqliteBytecodeCommand(prefix+" -json fixture.db "+shlex(sql)),expected);
  assert.ok(recognizeSqliteBytecodeCommand(csvCommand));
  assert.ok(recognizeSqliteBytecodeCommand(prefix+' -json ./fixture.db "EXPLAIN SELECT (1+2);"'));
  assert.ok(recognizeSqliteBytecodeCommand(prefix+" -json fixture.db "+quoted("EXPLAIN SELECT 'a;--b', CASE WHEN 1 THEN 'UPDATE' ELSE 'END' END;")));
});
test("reject unsupported formats, statements, shell forms and ambiguous paths without execution",()=>{
  const cases=[
    command+" | cat",command+" > report",command+"; true",command+" ",command+" &",
    "X=1 "+command,command.replace("sqlite3","/usr/bin/sqlite3"),command.replace("-readonly ",""),
    command.replace("-init /dev/null","-init custom"),command.replace("-json","-json -csv"),
    command.replace("fixture.db","../fixture.db"),command.replace("fixture.db","file:fixture.db"),
    command.replace("fixture.db","-fixture.db"),command.replace("fixture.db","x//fixture.db"),
    prefix+" -json fixture.db 'EXPLAIN QUERY PLAN SELECT 1;'",
    prefix+" -json fixture.db 'SELECT 1;'",
    prefix+" -json fixture.db 'EXPLAIN SELECT 1; SELECT 2;'",
    prefix+" -json fixture.db 'EXPLAIN WITH r AS (SELECT 1) UPDATE t SET a=1;'",
    prefix+" -json fixture.db 'EXPLAIN SELECT 1 /*comment*/;'",
    prefix+" -json fixture.db 'EXPLAIN SELECT 1 --comment\n;'",
    prefix+' -json fixture.db "EXPLAIN SELECT $VALUE;"',
    prefix+' -json fixture.db "EXPLAIN SELECT \\n;"',
    prefix+" -json fixture.db 'EXPLAIN SELECT 1;",
    prefix+" -json fixture.db 'EXPLAIN SELECT 1;'extra",
    prefix+" -json fixture.db 'EXPLAIN SELECT 1;'$(echo extra)",
    prefix+" -csv -header -nullvalue NULL fixture.db 'EXPLAIN SELECT 1;'"
  ];
  for(const c of cases)assert.equal(recognizeSqliteBytecodeCommand(c),undefined,c);
  assert.equal(admitSqliteBytecodeArgv([...argv,"extra"]),undefined);
});
test("accepted benign literals equal actual Bash argv using an inert test executable",{skip:process.platform!=="linux"},async()=>{
  const tmp=await mkdtemp(join(tmpdir(),"lean-sql-argv-"));
  try{
    const file=join(tmp,"sqlite3");
    await writeFile(file,"#!"+process.execPath+"\nconsole.log(JSON.stringify(process.argv.slice(2)))\n");
    await chmod(file,0o700);
    for(const c of [command,prefix+" -json fixture.db "+shlex(sql),csvCommand,
      prefix+' -json ./fixture.db "EXPLAIN SELECT (1+2);"']){
      const parsed=recognizeSqliteBytecodeCommand(c);assert.ok(parsed);
      const r=spawnSync("/bin/bash",["--noprofile","--norc","-c",c],{env:{PATH:tmp,LANG:"C.UTF-8"},encoding:"utf8"});
      assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,"");
      assert.deepEqual(JSON.parse(r.stdout),parsed.argv.slice(1));
    }
  }finally{await rm(tmp,{recursive:true,force:true});}
});
const json="["+Array.from({length:160},(_,i)=>JSON.stringify({addr:i,opcode:i%5?"Column":"Next",p1:i%10,p2:i+7,p3:0,p4:i%4?"vtab:ABCDEF":null,p5:0,comment:null})).join(",\n")+"]\n";
test("real local RawStore, exact receipt, footer and full-document inverse",async()=>{
  const tmp=await mkdtemp(join(tmpdir(),"lean-sql-receipt-"));
  try{
    const store=new RawStore({directory:join(tmp,"sqlite")}),report=sqliteBytecodeShellReport(command,store);
    assert.ok(report);
    const body=selectSqliteBytecode(json,"json");assert.ok(body);
    const full=await report.reduce(json);assert.ok(full);assert.ok(full.startsWith(body));
    const id=sqliteBytecodeRecallId(/sqlite-bytecode:[a-f0-9]{32}/u.exec(full)![0]);assert.ok(id);
    assert.equal(await store.get(id),json);assert.equal(recoverSqliteBytecodeDocument(full),json);
    assert.equal(recoverSqliteBytecodeDocument(full.replace(/sqlite-bytecode:[a-f0-9]{32}/u,"sqlite-bytecode:bad")),undefined);
    assert.equal(recoverSqliteBytecodeDocument(full.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined);
    assert.equal(recoverSqliteBytecodeDocument(full+"extra\n"),undefined);
    assert.equal(recoverSqliteBytecodeDocument(body),undefined);
    assert.equal(sqliteBytecodeRecallId("sqlite-bytecode:"+id+"\n"),undefined);
  }finally{await rm(tmp,{recursive:true,force:true});}
});
test("fail-open on missing, invalid or altered raw receipts and unknown output",async()=>{
  const id="a".repeat(32);
  for(const store of [
    {put:async()=>{throw Error("full");},get:async()=>json},
    {put:async()=>"bad",get:async()=>json},
    {put:async()=>id,get:async()=>undefined},
    {put:async()=>id,get:async()=>json+" "},
    {put:async()=>id,get:async()=>{throw Error("unavailable");}}
  ]){
    const report=sqliteBytecodeShellReport(command,store);assert.ok(report);
    assert.equal(await report.reduce(json),undefined);
  }
  let writes=0;
  const report=sqliteBytecodeShellReport(command,{put:async()=>{writes++;return id;},get:async()=>json});
  assert.ok(report);assert.equal(await report.reduce("unknown output\n"),undefined);assert.equal(writes,0);
  assert.equal(sqliteBytecodeShellReport(command+" | cat"),undefined);
});
