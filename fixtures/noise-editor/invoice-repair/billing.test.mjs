import { test } from "node:test";
import assert from "node:assert/strict";
import { invoiceTotal } from "./billing.mjs";

const tiers = [[50000,1500],[25000,1000],[10000,500],[0,0]];
const expected = cents => cents - Math.floor(cents * tiers.find(([minimum]) => cents >= minimum)[1] / 10000);
for (let i = 0; i < 997; i++) {
  const cents = (i * 7919 + 17) % 80000;
  test("invoice " + cents + "c", () => assert.equal(invoiceTotal(cents), expected(cents)));
}
for (const [cents,total] of [[10000,9500],[25000,22500],[50000,42500]]) {
  test("discount begins at " + cents + "c", () => assert.equal(invoiceTotal(cents), total));
}
