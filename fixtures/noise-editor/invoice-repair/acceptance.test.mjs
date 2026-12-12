import {test} from "node:test";
import assert from "node:assert/strict";
import {discountRate,invoiceTotal} from "./billing.mjs";
test("inclusive tiers and neighboring values",()=>{
  for(const [cents,bps] of [[0,0],[9999,0],[10000,500],[10001,500],[24999,500],[25000,1000],[25001,1000],[49999,1000],[50000,1500],[50001,1500],[1000000000,1500]]) {
    assert.equal(discountRate(cents),bps);
    assert.equal(invoiceTotal(cents),cents-Math.floor(cents*bps/10000));
  }
});
test("fractional discount rounds down",()=>{
  assert.equal(invoiceTotal(10019),9519);
  assert.equal(invoiceTotal(25009),22509);
  assert.equal(invoiceTotal(50003),42503);
});
test("invalid input remains rejected",()=>{
  for(const x of [-1,1.5,NaN,Infinity,"10000",1000000001]) assert.throws(()=>invoiceTotal(x),RangeError);
});
