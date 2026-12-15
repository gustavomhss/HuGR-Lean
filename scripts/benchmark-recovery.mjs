// Separate from automatic reducer timings. Measure a reused, growing store,
// including locked publication and verification. Independent reads happen after timing.
import assert from "node:assert/strict";
import { RawStore } from "../dist/raw/index.js";
import { withRecovery } from "./with-recovery.mjs";

const warmups = 20, samples = 100, bytes = 256 * 1024;
const prefix = "sample 000\r\n";
const payload = "record\t🔥\r\n".repeat(Math.floor((bytes - prefix.length) / Buffer.byteLength("record\t🔥\r\n")));
const text = i => prefix.replace("000", String(i).padStart(3, "0")) + payload;
await withRecovery(async ({ raw }) => {
  const store = new RawStore(raw), ids = [], elapsed = [];
  for (let i = 0; i < warmups + samples; i++) {
    const input = text(i), start = performance.now();
    const id = await store.putVerified(input);
    const duration = performance.now() - start;
    ids.push(id);
    if (i >= warmups) elapsed.push(duration);
  }
  const reader = new RawStore(raw);
  assert.equal((await reader.list()).length, ids.length);
  for (const [i, id] of ids.entries()) assert.equal(await reader.get(id), text(i));
  elapsed.sort((a, b) => a - b);
  console.log(JSON.stringify({ schema: "hugr-lean/growing-store/1", commit: process.env.GITHUB_SHA,
    warmups, samples, bytes: Buffer.byteLength(text(0)), verified: ids.length, p50Ms: elapsed[49], p95Ms: elapsed[94] }));
});
