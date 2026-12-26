test("decoded escaped key inside repeated data cannot alias a generated reference", () => {
  const item=JSON.stringify({name:"novel-component ".repeat(25),nested:[true,12,"value"]});
  const group="["+Array.from({length:36},(_,i)=>'{"index":'+i+',"info":'+item+'}').join(",")+"]";
  const noCollision='{"records":'+group+',"literal":"prefix @1"}';
  const view=jsonReferences(noCollision);
  assert.ok(view);
  assert.match(view,/\n@1 = /u);
  assert.equal(jsonLexemes(expandJsonReferences(view)),jsonLexemes(noCollision));
  const ambiguous='{"records":'+group+',"\\u00401":"literal data"}';
  assert.equal(jsonReferences(ambiguous),undefined);
});
