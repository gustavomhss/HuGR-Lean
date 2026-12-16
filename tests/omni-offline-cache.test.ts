import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const { verifyOmniCacheLock } = await import(new URL("../scripts/omni-offline-cache.mjs", import.meta.url).href);
const expected = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8")).packages;
const main = "node_modules/hugr-omni", windows = "node_modules/@gmhs/hugr-omni-win32-x64-msvc";
const rows = [main, ...Object.keys(expected[main].optionalDependencies).map(name => "node_modules/" + name)];
const locked = () => structuredClone(Object.fromEntries([["", {}], ...rows.map(key => [key, expected[key]])]));

test("offline proof cache must resolve all nine locked Omni identities and nothing else", () => {
  assert.equal(verifyOmniCacheLock(expected, locked()).length, 8);
  for (const key of ["integrity", "version", "resolved"]) {
    const wrong = locked();
    wrong[windows][key] = "unreviewed";
    assert.throws(() => verifyOmniCacheLock(expected, wrong), /cache differs/);
  }
  const missing = locked();
  delete missing[windows];
  assert.throws(() => verifyOmniCacheLock(expected, missing), /Unexpected Omni cache graph/);
  assert.throws(() => verifyOmniCacheLock(expected, { ...locked(), "node_modules/extra": {} }), /Unexpected Omni cache graph/);
  const renamed = locked();
  delete renamed[main].optionalDependencies["@gmhs/hugr-omni-win32-x64-msvc"];
  assert.throws(() => verifyOmniCacheLock(expected, renamed), assert.AssertionError);
});
