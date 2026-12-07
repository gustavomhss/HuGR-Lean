// Pure guard tests only. No process spawning, namespace operation or network.
import assert from "node:assert/strict";
import test from "node:test";
import { CAP_KEYS, parseIdentityStatus, requireUnprivilegedIdentity } from "./ci-network-identity.mjs";

const original = () => ({ uid: [1001, 1001, 1001, 1001], gid: [1001, 1001, 1001, 1001], groups: [1001, 998],
  capabilities: Object.fromEntries(CAP_KEYS.map(key => [key, "0000000000000000"])), noNewPrivs: 0,
  namespaces: { net: "net:[1]", user: "user:[2]", mnt: "mnt:[3]", pid: "pid:[4]" } });
const dropped = () => { const value = original(); value.groups = []; value.noNewPrivs = 1; value.namespaces.net = "net:[5]"; return value; };

test("requires every real/effective/saved/filesystem ID, capability set, groups and NNP", () => {
  assert.deepEqual(requireUnprivilegedIdentity(dropped(), original()), dropped());
  for (const key of ["uid", "gid"]) for (const index of [0, 1, 2, 3]) {
    const value = dropped(); value[key][index] = 0;
    assert.throws(() => requireUnprivilegedIdentity(value, original()));
  }
  for (const key of CAP_KEYS) {
    const value = dropped(); value.capabilities[key] = "0000000000000001";
    assert.throws(() => requireUnprivilegedIdentity(value, original()));
  }
  for (const change of [value => value.groups.push(998), value => { value.noNewPrivs = 0; }]) {
    const value = dropped(); change(value); assert.throws(() => requireUnprivilegedIdentity(value, original()));
  }
});

test("only the network namespace may change and it must change", () => {
  for (const key of ["net", "user", "mnt", "pid"]) {
    const value = dropped(); value.namespaces[key] = key === "net" ? original().namespaces.net : `${key}:[99]`;
    assert.throws(() => requireUnprivilegedIdentity(value, original()));
  }
});

test("parses all four IDs and fails on a missing capability field", () => {
  const text = "Uid:\t1001 1001 1001 1001\nGid:\t1001 1001 1001 1001\nGroups:\t\nNoNewPrivs:\t1\n" + CAP_KEYS.map(key => `${key}:\t0000000000000000\n`).join("");
  assert.deepEqual(parseIdentityStatus(text), { uid: [1001, 1001, 1001, 1001], gid: [1001, 1001, 1001, 1001], groups: [],
    capabilities: original().capabilities, noNewPrivs: 1 });
  const value = dropped(); delete value.capabilities.CapBnd;
  assert.throws(() => requireUnprivilegedIdentity(value, original()));
});
