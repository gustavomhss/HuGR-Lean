import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
// @ts-expect-error Offline JavaScript CLI has no declaration file.
import { frozenInputs } from "../scripts/observed-output/local-groups-feasibility.mjs";

test("local-group diagnostics reject a changed freeze before reading candidate inputs", async () => {
  let reads = 0;
  await assert.rejects(frozenInputs(async () => { reads++; return Buffer.from("{}"); }), /Changed frozen input inventory/);
  assert.equal(reads, 1);
});

test("local-group diagnostics reject altered retained source bytes before measurement", async () => {
  await assert.rejects(frozenInputs(async (file: string) => {
    const raw = await readFile(new URL(`../${file}`, import.meta.url));
    if (!file.endsWith("native/difference.text.json")) return raw;
    const changed = Buffer.from(raw); changed[0] = 91; return changed;
  }), /Changed source digest: fixtures\/observed-output\/kafka\/native\/difference.text.json/);
});
