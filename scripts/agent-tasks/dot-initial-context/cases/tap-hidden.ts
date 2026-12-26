test("an independent Unicode CRLF mix distinguishes admission from blanket bypass", () => {
  for(const count of [3,137]){
    const f=makeTapReport({count,failures:[2],stem:"nouvelle Ω 範囲 🧭",newline:"\r\n"});
    const result=summarize({tool:"bash",output:f.output,args,
      metadata:{exit:1,truncated:false}});
    if(count===3) assert.equal(result.status,"unchanged");
    else{
      assert.equal(result.status,"summarized");
      if(result.status==="summarized"){
        const net=Buffer.byteLength(f.output)-Buffer.byteLength(result.replacement+receipt);
        assert.ok(net>=1024 && net*10>=Buffer.byteLength(f.output));
        assert.ok(result.replacement.includes("not ok 2 - "));
      }
    }
  }
});
