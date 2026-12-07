// Read-only Node guard. Importing this module starts no process or network service.
import assert from "node:assert/strict";
import { readFileSync, readlinkSync, fstatSync, statSync } from "node:fs";

export const CI_NETWORK_MECHANISM = "fresh network namespace; original user, mount and PID namespaces; runner identity with zero capabilities and no_new_privs; loopback only";
export const CAP_KEYS = ["CapInh", "CapPrm", "CapEff", "CapBnd", "CapAmb"];
export function parseIdentityStatus(text) {
  const fields = Object.fromEntries(text.split("\n").filter(line => line.includes(":")).map(line => {
    const i = line.indexOf(":"); return [line.slice(0, i), line.slice(i + 1).trim()];
  }));
  return { uid: fields.Uid.split(/\s+/).map(Number), gid: fields.Gid.split(/\s+/).map(Number),
    groups: fields.Groups ? fields.Groups.split(/\s+/).map(Number) : [],
    capabilities: Object.fromEntries(CAP_KEYS.map(key => [key, fields[key]])), noNewPrivs: Number(fields.NoNewPrivs) };
}
export function readProcessIdentity() {
  return { ...parseIdentityStatus(readFileSync("/proc/self/status", "utf8")), pid: process.pid, parentPID: process.ppid,
    namespaces: Object.fromEntries(["net", "user", "mnt", "pid"].map(key => [key, readlinkSync(`/proc/self/ns/${key}`)])) };
}
export function requireUnprivilegedIdentity(actual, original) {
  for (const key of ["uid", "gid"]) {
    assert(original[key]?.length === 4 && original[key].every(value => Number.isSafeInteger(value) && value > 0 && value === original[key][0]), `Original ${key} is not the non-root runner`);
    assert.deepEqual(actual[key], original[key], `Effective/saved/filesystem ${key} differs`);
  }
  assert.deepEqual(actual.groups, []);
  assert.deepEqual(Object.keys(actual.capabilities).sort(), [...CAP_KEYS].sort());
  for (const key of CAP_KEYS) { assert.match(actual.capabilities[key], /^[0-9a-fA-F]+$/); assert.equal(BigInt("0x" + actual.capabilities[key]), 0n, `${key} remains`); }
  assert.equal(actual.noNewPrivs, 1);
  for (const key of ["user", "mnt", "pid"]) assert.equal(actual.namespaces[key], original.namespaces[key], `${key} namespace changed`);
  assert.match(actual.namespaces.net, /^net:\[\d+\]$/); assert.notEqual(actual.namespaces.net, original.namespaces.net);
  return actual;
}
export function requireStandardDescriptors() {
  const nullDevice = statSync("/dev/null").rdev, receipt = {};
  for (const fd of [0, 1, 2]) {
    const info = fstatSync(fd);
    const kind = info.isFIFO() ? "pipe" : info.isFile() ? "regular" : info.isCharacterDevice() && info.rdev === nullDevice ? "devnull" : "unsupported";
    assert.notEqual(kind, "unsupported", `Inherited standard FD ${fd} is unsupported`); receipt[fd] = { kind };
  }
  assert.equal(receipt[0].kind, "devnull"); return receipt;
}
