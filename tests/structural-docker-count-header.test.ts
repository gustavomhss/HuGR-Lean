import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Tiktoken } from "js-tiktoken/lite";
import ranks from "js-tiktoken/ranks/o200k_base";
import type { Observation } from "../src/core/types.js";
import { renderReduction } from "../src/core/structured-render.js";
import { dockerPsProfile } from "../src/profiles/docker-ps.js";
import { proposeBoundGrouped, proposeBoundScoped } from "../src/profiles/structural/docker-bound-encode.js";
import { decodeBoundDocker } from "../src/profiles/structural/docker-bound-decode.js";
import { selectBoundDocker } from "../src/profiles/structural/docker-bound-admission.js";
import { withDockerStateHeader } from "../src/profiles/structural/docker-state-summary.js";
import { createWorkBudget } from "../src/profiles/structural/work.js";
import { buildDockerOperationalBodies, attachDockerRecall } from "../src/profiles/structural/docker-operational-encode.js";
import { readDockerOperationalView, verifyDockerOperationalView } from "../src/profiles/structural/docker-operational-read.js";
import { prepareBoundDocker, persistBoundDocker, recoverBoundDocker } from "../src/cli/structural-bound-docker.js";
import { prepareHybridDocker } from "../src/cli/structural-hybrid-docker.js";
import type { HybridDockerPersistence } from "../src/cli/structural-docker-protocol.js";
import { RawStore } from "../src/raw/index.js";

const HEAD = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
type Fixture = { o: Observation; tsv: string; names: string[] };
function fixture(states: readonly string[], eol = "\n", names?: string[]): Fixture {
  const actualNames = names ?? states.map((_, i) => "test-replica-" + String(states.length - 1 - i).padStart(3, "0"));
  assert.equal(actualNames.length, states.length);
  const rows = [HEAD, ...states.map((status, i) => [
    (i + 1).toString(16).padStart(12, "0"), "busybox:1.37.0", '"sleep 600"',
    "24 seconds ago", status, "", actualNames[i]!,
  ])];
  const widths = HEAD.map((_, i) => Math.max(10, ...rows.map(row => row[i]!.length + 3)));
  const output = rows.map(row => row.map((cell, i) => i === 6 ? cell : cell.padEnd(widths[i]!)).join("")).join(eol) + eol;
  const o: Observation = { source: "shell", command: "docker ps -a", output,
    completeness: "complete", presentation: "unknown", termination: { kind: "exited", code: 0 } };
  const reduced = dockerPsProfile.reduce(output, o);
  assert.ok(reduced);
  const tsv = renderReduction(output, reduced);
  assert.equal(tsv, rows.map(row => row.join("\t")).join(eol) + eol);
  return { o, tsv, names: actualNames };
}
const grouped = (f: Fixture) => {
  const proposal = proposeBoundGrouped(f.tsv, createWorkBudget()).find(p => p.kind === "groups");
  assert.ok(proposal);
  return proposal.view;
};
let tokenizer: Tiktoken | undefined;
const count = (text: string) => (tokenizer ??= new Tiktoken(ranks)).encode(text, [], []).length;
const isReadablePartial = (text: string) =>
  / partial (?:operations|roster) \([1-9][0-9]* rows, (?:raw line=row\+1; |native name order; )/.test(text.split("\n")[0]!);

test("counted strict headers preserve every legacy format, body, EOL tag and complete inverse", () => {
  for (const eol of ["\n", "\r\n"]) {
    const f = fixture(Array<string>(12).fill("Up 5 seconds"), eol);
    const proposals = proposeBoundGrouped(f.tsv, createWorkBudget());
    assert.deepEqual(proposals.map(p => p.kind), ["running", "groups", "runs"]);
    const scoped = proposeBoundScoped(f.tsv, text => text.length, createWorkBudget());
    assert.ok(scoped);
    for (const proposal of [...proposals, scoped]) {
      const legacy = proposal.view;
      assert.equal(decodeBoundDocker(legacy)?.raw, f.o.output);
      const view = withDockerStateHeader(legacy, f.tsv);
      assert.ok(view);
      let expected: string;
      if (proposal.kind === "running") expected = "Docker running (12 rows; Up=12)\n" + legacy;
      else if (proposal.kind === "scoped")
        expected = legacy.replace("Docker scoped (ID order)", "Docker scoped (12 rows, ID order; Up=12)");
      else {
        const marker = proposal.kind === "groups" ? "Docker9G" : "Docker9R";
        expected = `${marker} (12 rows; Up=12)\n` + legacy.slice(marker.length + 1);
      }
      assert.equal(view, expected);
      assert.equal(decodeBoundDocker(view)?.raw, f.o.output);
      assert.equal(decodeBoundDocker("State counts: Up=12. Total=12.\n" + view), undefined);
      assert.equal(decodeBoundDocker(view.replace("12 rows", "13 rows")), undefined);
      assert.equal(decodeBoundDocker(view.replace("Up=12", "Up=11")), undefined);
    }
    assert.equal(decodeBoundDocker("Docker running (12 rows; Up=12)\n" + scoped.view), undefined,
      "a running header cannot relabel a different strict grammar");
  }
});

const CODE_STATES = [
  "Exited (1) 1 second ago", "Up 5 seconds", "Exited (01) 1 second ago", "Restarting (1) 1 second ago",
  "Exited (-0) 1 second ago", "Up 2 seconds (Paused)", "Exited (0) 1 second ago", "Restarting (-0) 1 second ago",
  "Exited (1) 2 seconds ago", "Up 1 second (health: starting)", "Restarting (01) 1 second ago",
  "Up 3 seconds (healthy)", "Up 4 seconds (unhealthy)", "Created", "Dead", "Removal In Progress",
];
const COUNTS = "Exited=5 (codes -0=1, 0=1, 01=1, 1=2); Up=1; " +
  "Restarting=3 (codes -0=1, 01=1, 1=1); Up (Paused)=1; Up (health: starting)=1; " +
  "Up (healthy)=1; Up (unhealthy)=1; Created=1; Dead=1; Removal In Progress=1";
function badCounts(view: string): string[] {
  const firstLine = view.slice(0, view.indexOf("\n") + 1);
  return [
    ...["0", "17", "257", "9007199254740992"].map(n => view.replace("16 rows", n + " rows")),
    view.replace("Exited=5", "Exited=4"),
    view.replace("codes -0=1, 0=1, 01=1, 1=2", "codes -0=1, 01=1, 0=1, 1=2"),
    view.replace("codes -0=1, 0=1", "codes -0=1, -0=1, 0=1"),
    view.replace("codes -0=1, 0=1", "codes 0=2"),
    view.replace("01=1", "1=1"),
    view.replace("Exited=5 (codes -0=1, 0=1, 01=1, 1=2); Up=1", "Up=1; Exited=5 (codes -0=1, 0=1, 01=1, 1=2)"),
    view.replace("Up (healthy)=1", "Up (unhealthy)=1"),
    view.replace("Restarting=3", "Restarting=03"),
    view.replace("1=2", "1=0"),
    firstLine + view,
    view + firstLine,
    view.replace("\n", "\r\n"),
  ];
}

test("strict and partial headers verify family order, code spelling, sorted codes, qualifiers and limits", () => {
  const id = "a".repeat(32);
  for (const eol of ["\n", "\r\n"]) {
    const f = fixture(CODE_STATES, eol);
    const legacy = grouped(f), strict = withDockerStateHeader(legacy, f.tsv);
    assert.ok(strict);
    assert.ok(strict.startsWith(`Docker9G (16 rows; ${COUNTS})\n`));
    assert.equal(decodeBoundDocker(strict)?.raw, f.o.output);
    for (const bad of badCounts(strict)) {
      assert.notEqual(bad, strict);
      assert.equal(decodeBoundDocker(bad), undefined);
    }
    const bodies = buildDockerOperationalBodies(f.o, text => text.length);
    assert.ok(bodies);
    const columns = bodies.filter(body => /\(16 rows; raw line=row\+1\)/.test(body.body));
    assert.deepEqual(columns.map(body => body.tier), ["operations", "roster"]);
    for (const body of columns) {
      const original = attachDockerRecall(body.body, id);
      const view = withDockerStateHeader(original, f.tsv);
      assert.ok(view);
      assert.ok(view.startsWith(`docker ps -a partial ${body.tier} (16 rows, raw line=row+1; ${COUNTS})\n`));
      assert.equal(readDockerOperationalView(view)?.n, 16);
      assert.equal(verifyDockerOperationalView(original, f.o, id), true);
      assert.equal(verifyDockerOperationalView(view, f.o, id), true);
      assert.equal(readDockerOperationalView("State counts: Up=16. Total=16.\n" + view), undefined);
      for (const bad of badCounts(view)) {
        assert.notEqual(bad, view);
        assert.equal(readDockerOperationalView(bad), undefined);
        assert.equal(verifyDockerOperationalView(bad, f.o, id), false);
      }
    }
  }
});

test("readable roster counts contiguous blocks, preserves interleaving and rejects noncanonical or shifted rows", () => {
  const names = ["api", "worker", "batch", "queue", "cache", "db", "other", "health"];
  const states = ["Up 5 seconds", "Up 6 seconds", "Up 2 seconds (Paused)", "Up 7 seconds", "Up 8 seconds",
    "Exited (-2) 1 second ago", "Exited (-2) 2 seconds ago", "Up 1 second (health: starting)"];
  const expectedBody = "docker ps -a partial roster (8 rows, native name order; raw line=position+1)\n" +
    "2 Up: api, worker\n1 Up (Paused): batch\n2 Up: queue, cache\n" +
    "2 Exited (-2): db, other\n1 Up (health: starting): health\n";
  const id = "b".repeat(32);
  for (const eol of ["\n", "\r\n"]) {
    const f = fixture(states, eol, names);
    const candidate = buildDockerOperationalBodies(f.o, text => text.length)?.find(body => body.body.includes("native name order"));
    assert.ok(candidate);
    assert.equal(candidate.tier, "roster");
    assert.equal(candidate.body, expectedBody);
    const view = attachDockerRecall(candidate.body, id), parsed = readDockerOperationalView(view);
    assert.ok(parsed);
    assert.equal(parsed.n, 8);
    assert.deepEqual(parsed.fields.get("Names"), names);
    assert.deepEqual(parsed.fields.get("State(no times)"), ["Up", "Up", "Up (Paused)", "Up", "Up", "Exited (-2)", "Exited (-2)", "Up (health: starting)"]);
    assert.equal(verifyDockerOperationalView(view, f.o, id), true);
    const malformed = [
      ...["0", "9", "257"].map(n => view.replace("8 rows", n + " rows")),
      view.replace("2 Up: api, worker", "3 Up: api, worker"),
      view.replace("2 Up: api, worker", "1 Up: api\n1 Up: worker"),
      view.replace("2 Up: queue, cache", "2 Up: api, cache"),
      view.replace("2 Up: api, worker", "2 Up: api,, worker"),
      view.replace("2 Up: api, worker", "02 Up: api, worker"),
      view.replace("2 Up: api, worker", "0 Up: api, worker"),
      view.replace("2 Up: api, worker", "9007199254740992 Up: api, worker"),
      view.replace("1 Up (Paused): batch", "1 Up Paused: batch"),
      view.replace("1 Up (health: starting): health", "1 Up (health: unknown): health"),
      "State counts: Up=4. Total=8.\n" + view,
      view.slice(0, -1),
    ];
    for (const bad of malformed) {
      assert.notEqual(bad, view);
      assert.equal(readDockerOperationalView(bad), undefined);
    }
    // These are valid self-contained rosters, but they no longer describe
    // this native snapshot. The observation-bound verifier must reject them.
    for (const changed of [
      view.replace("2 Up: api, worker", "2 Up: worker, api"),
      view.replace("1 Up (Paused): batch", "1 Up (healthy): batch"),
      view.replace("2 Exited (-2): db, other", "2 Exited (0): db, other"),
    ]) {
      assert.ok(readDockerOperationalView(changed));
      assert.equal(verifyDockerOperationalView(changed, f.o, id), false);
    }
  }
});

test("actual tokenizer admits counted headers only within the complete-view floor and binds the final bytes", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lean-count-header-bound-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const n of [8, 10]) {
    const f = fixture(Array<string>(n).fill("Up 5 seconds"));
    const running = proposeBoundGrouped(f.tsv, createWorkBudget()).find(p => p.kind === "running");
    assert.ok(running);
    const counted = withDockerStateHeader(running.view, f.tsv);
    assert.ok(counted);
    const selected = selectBoundDocker(f.o, count);
    assert.equal(selected.admitted, true);
    if (!selected.admitted) throw Error("expected strict candidate");
    assert.equal(selected.originalTokens, count(f.o.output));
    assert.equal(selected.viewTokens, count(selected.selected));
    assert.ok(selected.viewTokens * 10 <= selected.originalTokens * 3);
    assert.equal(decodeBoundDocker(selected.selected)?.raw, f.o.output);
    if (n === 8) {
      assert.ok(count(counted) * 10 > count(f.o.output) * 3, "fixture must reject the new header");
      assert.equal(selected.selected, running.view);
    } else {
      assert.ok(count(counted) * 10 <= count(f.o.output) * 3, "fixture must admit the new header");
      assert.equal(selected.selected, counted);
      const stored = await prepareBoundDocker(f.o, count, directory);
      assert.equal(stored.selected, counted);
      assert.equal(await recoverBoundDocker(counted, directory), f.o.output);
      assert.equal(await recoverBoundDocker(running.view, directory), undefined);
      assert.equal(await recoverBoundDocker(counted.replace("Up=10", "Up=9"), directory), undefined);
      assert.equal(await persistBoundDocker(running.view, f.o.output, directory), true);
      assert.equal(await recoverBoundDocker(running.view, directory), f.o.output);
      assert.equal(await recoverBoundDocker(counted, directory), f.o.output);
    }
  }
});

test("hybrid prefers a qualified readable view without changing tiers or publishing another raw locator", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lean-count-header-partial-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = new RawStore({ directory }), f = fixture(CODE_STATES);
  for (const tier of ["operations", "roster"] as const) {
    let publications = 0, bindings = 0;
    const persistence: HybridDockerPersistence = {
      async bind() { bindings++; return false; },
      async raw() { publications++; return { status: "stored", id: await store.put(f.o.output) }; },
    };
    const measuredReadable: string[] = [];
    const measure = (text: string): number => {
      if (text === f.o.output) return 100;
      if (text.endsWith("hugr-lean recover structural<v\n")) return 90;
      if (text.includes(" partial operations (") && tier === "roster") return 31;
      if (isReadablePartial(text)) { measuredReadable.push(text); return 30; }
      // A cheaper old prefix is available; readability is an explicit
      // preference, while the information-tier order remains unchanged.
      if (text.startsWith("State counts: ")) return 28;
      if (text.includes(" partial operations (") || text.includes(" partial roster (")) return 29;
      return 5;
    };
    const result = await prepareHybridDocker(f.o, measure, persistence);
    assert.equal(result.admitted, true);
    if (!result.admitted) throw Error("expected partial candidate");
    assert.equal(result.kind, tier);
    assert.equal(result.originalTokens, 100);
    assert.equal(result.selectedTokens, 30);
    assert.equal(isReadablePartial(result.selected), true);
    assert.equal(publications, 1);
    assert.equal(bindings, 0);
    const parsed = readDockerOperationalView(result.selected);
    assert.ok(parsed);
    assert.equal(await store.get(parsed.id), f.o.output);
    assert.equal(verifyDockerOperationalView(result.selected, f.o, parsed.id), true);
    assert.ok(measuredReadable.length > 0);
    assert.ok(measuredReadable.every(view => view.endsWith(`[full output: hugr-lean recall ${parsed.id}]\n`)));
  }
});
