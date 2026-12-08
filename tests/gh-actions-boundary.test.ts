import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ghActionsTerminalReport } from "../src/cli/gh-actions.js";
import { globalPrograms } from "../src/cli/global.js";
import { RawStore } from "../src/raw/index.js";

const args = ["run", "view", "123456", "--log", "--repo", "owner/project"];
const raw = ["linux", "windows", "macos"].map(job => Array.from({ length: 90 }, (_, i) =>
  `${job}\tBuild\t2026-12-05T12:00:00.000Z ${i === 80 && job === "windows" ? "##[error] exact failure 😀\twith tab" : "shared original payload ".repeat(6)}\r\n`
).join("")).join("");
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

test("global activation includes gh and admits only unambiguous explicit log selections", () => {
  assert.ok((globalPrograms as readonly string[]).includes("gh"));
  for (const argv of [args, ["run", "view", "123", "--log-failed"],
    ["run", "view", "--job", "123", "--log"], ["run", "view", "--log", "--job=123"],
    ["run", "view", "--repo=owner/project", "--attempt=2", "123", "--log"],
    ["run", "view", "-R", "github.com/owner/project", "--log", "123", "-a", "2"],
    ["run", "view", "-j", "123", "--log-failed"]]) {
    const report = ghActionsTerminalReport(argv);
    assert.ok(report, argv.join(" "));
    assert.deepEqual(report.document, { maxBytes: 16 * 1024 * 1024, idleMs: 2000, replyMs: 12000 });
  }
});

test("normal summaries, help, JSON, pickers, run+job warnings and unsupported grammar remain native", () => {
  for (const argv of [[], ["run", "view"], ["run", "view", "--log"], ["run", "view", "123"],
    ["run", "view", "123", "--help"], ["run", "view", "123", "--json", "jobs"],
    ["run", "view", "123", "--job", "456", "--log"], ["run", "view", "123", "-j456", "--log"],
    ["run", "view", "0", "--log"], ["run", "view", "abc", "--log"],
    ["run", "view", "123", "--log", "--log-failed"], ["run", "view", "123", "--log=true"],
    ["run", "view", "123", "--attempt", "0", "--log"],
    ["run", "view", "123", "--repo", "owner/project", "--repo", "other/project", "--log"],
    ["run", "view", "123", "--repo", "bad repo", "--log"],
    ["run", "view", "123", "--log", "--"], ["--repo", "owner/project", "run", "view", "123", "--log"]]) {
    assert.equal(ghActionsTerminalReport(argv), undefined, argv.join(" "));
  }
});

test("replacement is withheld until exact raw publication and verification complete", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lean-gh-raw-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = new RawStore({ directory });
  const view = await ghActionsTerminalReport(args, store)!.reduce(raw);
  assert.ok(view);
  assert.ok(Buffer.byteLength(view) <= 16 * 1024);
  const id = /\[full output: hugr-lean recall gh-actions:([a-f0-9]{32})\]/u.exec(view)?.[1];
  assert.ok(id, view);
  const recovered = await store.get(id);
  assert.equal(recovered, raw);
  assert.equal(sha(recovered!), sha(raw));
  assert.ok(view.includes(sha(raw)));
  // RawStore enforces Unix ownership/mode on POSIX; Windows ACLs are caller-managed.
  // The byte-exact recovery and expiry assertions remain mandatory on every OS.
  if (process.platform !== "win32") {
    assert.equal((await stat(directory)).mode & 0o777, 0o700);
    assert.equal((await stat(join(directory, id + ".json"))).mode & 0o777, 0o600);
  }
  const record = JSON.parse(await readFile(join(directory, id + ".json"), "utf8"));
  assert.equal(record.expiresAt - record.createdAt, 7 * 24 * 60 * 60 * 1000);
  record.createdAt = Date.now() - 2;
  record.expiresAt = record.createdAt + 1;
  await writeFile(join(directory, id + ".json"), JSON.stringify(record));
  assert.equal(await new RawStore({ directory }).get(id), undefined);
});

test("storage failure, capacity and missing or different recovery keep original output", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lean-gh-full-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const saved: string[] = [];
  const valid = "a".repeat(32);
  for (const store of [new RawStore({ directory, maxBytes: 32 }),
    { put: async () => { throw new Error("disk full"); }, get: async () => raw },
    { put: async () => valid, get: async () => undefined },
    { put: async () => valid, get: async () => raw.slice(1) },
    { put: async () => "invalid", get: async () => raw },
    { put: async () => valid, get: async () => { throw new Error("readback failed"); } }]) {
    assert.equal(await ghActionsTerminalReport(args, store)!.reduce(raw), undefined);
  }
  const delayed = { put: async (text: string) => { saved.push(text); return valid; }, get: async () => raw };
  assert.ok(await ghActionsTerminalReport(args, delayed)!.reduce(raw));
  assert.deepEqual(saved, [raw]);
});

test("unrecognized and oversized originals never create recovery entries", async () => {
  let writes = 0;
  const store = { put: async () => { writes++; return "a".repeat(32); }, get: async () => raw };
  const report = ghActionsTerminalReport(args, store)!;
  for (const original of ["unknown native warning\n" + raw, "", "x".repeat(16 * 1024 * 1024 + 1)]) {
    assert.equal(await report.reduce(original), undefined);
  }
  assert.equal(writes, 0);
});
