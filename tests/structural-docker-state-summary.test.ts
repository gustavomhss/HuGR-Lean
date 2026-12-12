import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Tiktoken } from "js-tiktoken/lite";
import ranks from "js-tiktoken/ranks/o200k_base";
import type { Observation } from "../src/core/types.js";
import { RawStore } from "../src/raw/index.js";
import { renderReduction } from "../src/core/structured-render.js";
import { dockerPsProfile } from "../src/profiles/docker-ps.js";
import { proposeBoundGrouped } from "../src/profiles/structural/docker-bound-encode.js";
import { createWorkBudget } from "../src/profiles/structural/work.js";
import { selectBoundDocker } from "../src/profiles/structural/docker-bound-admission.js";
import { decodeBoundDocker } from "../src/profiles/structural/docker-bound-decode.js";
import { attachDockerRecall, buildDockerOperationalBodies } from "../src/profiles/structural/docker-operational-encode.js";
import { readDockerOperationalView, verifyDockerOperationalView } from "../src/profiles/structural/docker-operational-read.js";
import { persistBoundDocker, recoverBoundDocker } from "../src/cli/structural-bound-docker.js";
import { prepareHybridDocker } from "../src/cli/structural-hybrid-docker.js";
import type { HybridDockerPersistence } from "../src/cli/structural-docker-protocol.js";

const HEAD = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
const PREFIX = "State counts: ";
const SPECIAL = [
  "Up 5 seconds", "Up 2 seconds (Paused)", "Up 3 seconds (healthy)",
  "Up 4 seconds (unhealthy)", "Up 1 second (health: starting)",
  "Restarting (-7) 1 second ago", "Exited (-2) 1 second ago", "Created", "Dead",
  "Removal In Progress", "Up 6 seconds", "Exited (-2) 2 seconds ago",
];
const SPECIAL_STATES = [
  "Up", "Up (Paused)", "Up (healthy)", "Up (unhealthy)", "Up (health: starting)",
  "Restarting (-7)", "Exited (-2)", "Created", "Dead", "Removal In Progress", "Up", "Exited (-2)",
];
const SPECIAL_SUMMARY = "State counts: Up=2, Up (Paused)=1, Up (healthy)=1, Up (unhealthy)=1, " +
  "Up (health: starting)=1, Restarting (-7)=1, Exited (-2)=2, Created=1, Dead=1, " +
  "Removal In Progress=1. Total=12.\n";

function native(states: readonly string[], eol = "\n"): string {
  const rows = [HEAD, ...states.map((status, i) => [
    (i + 1).toString(16).padStart(12, "0"), "busybox:1.37.0", '"sleep 600"',
    "24 seconds ago", status, "", "test-replica-" + String(states.length - 1 - i).padStart(3, "0"),
  ])];
  const widths = HEAD.map((_, i) => Math.max(10, ...rows.map(row => row[i]!.length + 3)));
  return rows.map(row => row.map((cell, i) => i === 6 ? cell : cell.padEnd(widths[i]!)).join("")).join(eol) + eol;
}
const observation = (output: string): Observation => ({
  source: "shell", command: "docker ps -a", output, completeness: "complete", presentation: "unknown",
  termination: { kind: "exited", code: 0 },
});
const homogeneous = (n: number, eol = "\n") => observation(native(Array<string>(n).fill("Up 5 seconds"), eol));
function legacyView(o: Observation): string {
  const reduction = dockerPsProfile.reduce(o.output, o);
  assert.ok(reduction);
  const proposals = proposeBoundGrouped(renderReduction(o.output, reduction), createWorkBudget());
  const selected = proposals.find(p => p.kind === "running") ?? proposals.find(p => p.kind === "groups");
  assert.ok(selected);
  assert.equal(decodeBoundDocker(selected.view)?.raw, o.output);
  return selected.view;
}
const countedPartial = (view: string) => view.startsWith(PREFIX) ||
  / partial (?:operations|roster) \([1-9][0-9]* rows, (?:raw line=row\+1; |native name order; )/.test(view.split("\n")[0]!);
const permissiveCounter = (raw: string) => (text: string) => text === raw ? 100 : 30;
let tokenizer: Tiktoken | undefined;
const count = (text: string): number => (tokenizer ??= new Tiktoken(ranks)).encode(text, [], []).length;

function corruptions(summary: string, legacy: string): string[] {
  const view = summary + legacy;
  return [
    view.replace(". Total=12.", ". Total=13."),
    view.replace("Up=2,", "Up=3,"),
    view.replace("Up=2,", "Up=2, Up=2,"),
    view.replace("Up=2, Up (Paused)=1", "Up (Paused)=1, Up=2"),
    view.replace("Up=2,", "Up=0,"),
    view.replace("Up=2,", "Up=02,"),
    view.replace("Restarting (-7)=1", "Restarting (7)=1"),
    view.replace("Up (healthy)=1", "Up (unhealthy)=1"),
    summary + view,
    legacy.replace("\n", "\n" + summary),
    legacy + summary,
    summary.replace("\n", "\r\n") + legacy,
  ];
}

test("strict state summary preserves special categories, native line endings and legacy recovery", () => {
  for (const eol of ["\n", "\r\n"]) {
    const o = observation(native(SPECIAL, eol));
    const selected = selectBoundDocker(o, permissiveCounter(o.output));
    assert.equal(selected.admitted, true);
    assert.equal(decodeBoundDocker(selected.selected)?.raw, o.output);
    const legacy = legacyView(o), prefixed = SPECIAL_SUMMARY + legacy;
    assert.equal(decodeBoundDocker(prefixed)?.raw, o.output);
    assert.equal(decodeBoundDocker(legacy)?.raw, o.output);
    assert.ok(legacy.endsWith("hugr-lean recover structural<v\n"));
    for (const bad of corruptions(SPECIAL_SUMMARY, legacy)) {
      assert.notEqual(bad, prefixed);
      assert.equal(decodeBoundDocker(bad), undefined, "invalid summary must not produce original bytes");
    }
  }
});

test("operations and both roster forms independently validate counts against every retained state", () => {
  const id = "a".repeat(32);
  for (const eol of ["\n", "\r\n"]) {
    const o = observation(native(SPECIAL, eol));
    const allBodies = buildDockerOperationalBodies(o, text => text.length);
    assert.ok(allBodies);
    // The new ordered-block roster has its own counted grammar; these three
    // retained formats still accept their historical optional prefix.
    const bodies = allBodies.filter(body => !body.body.includes("native name order"));
    assert.equal(bodies.length, 3);
    assert.ok(bodies.some(body => body.tier === "operations"));
    assert.ok(bodies.some(body => body.tier === "roster" && body.body.includes("Name|State")));
    assert.ok(bodies.some(body => body.tier === "roster" && !body.body.includes("Name|State")));
    for (const body of bodies) {
      const legacy = attachDockerRecall(body.body, id);
      const view = SPECIAL_SUMMARY + legacy;
      assert.equal(verifyDockerOperationalView(legacy, o, id), true);
      const parsed = readDockerOperationalView(view);
      assert.ok(parsed);
      assert.equal(parsed.n, SPECIAL.length);
      assert.deepEqual(parsed.fields.get("State(no times)"), SPECIAL_STATES);
      assert.equal(verifyDockerOperationalView(view, o, id), true);
      assert.equal(verifyDockerOperationalView(view, o, "b".repeat(32)), false);
      for (const bad of corruptions(SPECIAL_SUMMARY, legacy)) {
        assert.notEqual(bad, view);
        assert.equal(readDockerOperationalView(bad), undefined);
        assert.equal(verifyDockerOperationalView(bad, o, id), false);
      }
    }
  }
});

test("actual o200k counts retain the qualified compact view when its optional summary crosses 70 percent", () => {
  // Same native fixture family on either side of the complete-display boundary.
  // No external captures, estimated character counts or hypothetical recall IDs.
  for (const n of [8, 10]) {
    const o = homogeneous(n);
    const result = selectBoundDocker(o, count);
    assert.equal(result.admitted, true);
    if (!result.admitted) throw Error("expected strict admission");
    const summary = `State counts: Up=${n}. Total=${n}.\n`;
    const legacy = legacyView(o);
    const augmented = summary + legacy;
    const nativeTokens = count(o.output), legacyTokens = count(legacy), augmentedTokens = count(augmented);
    assert.ok(legacyTokens * 10 <= nativeTokens * 3);
    assert.equal(result.originalTokens, nativeTokens);
    assert.equal(result.viewTokens, count(result.selected));
    assert.ok(result.viewTokens * 10 <= nativeTokens * 3);
    assert.equal(decodeBoundDocker(result.selected)?.raw, o.output);
    if (n === 8) {
      assert.ok(augmentedTokens * 10 > nativeTokens * 3, "fixture must exercise summary refusal");
      assert.equal(result.selected, legacy);
      assert.equal(result.selected.startsWith(PREFIX), false);
    } else {
      assert.ok(augmentedTokens * 10 <= nativeTokens * 3, "fixture must leave room for the summary");
      assert.ok(result.selected === augmented || result.selected === `Docker running (${n} rows; Up=${n})\n` + legacy,
        "an admitted count display must use a supported complete representation");
    }
  }
});

test("partial summary preference measures the final actual locator and publishes the original once", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lean-state-summary-raw-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = new RawStore({ directory });
  const o = observation(native(SPECIAL));
  for (const tier of ["operations", "roster"] as const) {
    for (const fits of [true, false]) {
      let publications = 0, bindings = 0;
      const persistence: HybridDockerPersistence = {
        async bind() { bindings++; return false; },
        async raw() { publications++; return { status: "stored", id: await store.put(o.output) }; },
      };
      const measuredSummaries: string[] = [];
      const measure = (text: string): number => {
        if (text === o.output) return 100;
        if (text.endsWith("hugr-lean recover structural<v\n")) return 90;
        if (countedPartial(text)) measuredSummaries.push(text);
        if (text.includes(" partial operations ("))
          return tier !== "operations" ? 31 : countedPartial(text) ? (fits ? 30 : 31) : 29;
        if (text.includes(" partial roster (")) return countedPartial(text) ? (fits ? 30 : 31) : 29;
        return 5;
      };
      const result = await prepareHybridDocker(o, measure, persistence);
      assert.equal(result.admitted, true);
      if (!result.admitted) throw Error("expected partial admission");
      assert.equal(result.kind, tier);
      assert.equal(countedPartial(result.selected), fits);
      assert.equal(result.originalTokens, 100);
      assert.equal(result.selectedTokens, fits ? 30 : 29);
      assert.equal(publications, 1);
      assert.equal(bindings, 0);
      const parsed = readDockerOperationalView(result.selected);
      assert.ok(parsed);
      assert.equal(await store.get(parsed.id), o.output);
      assert.equal(verifyDockerOperationalView(result.selected, o, parsed.id), true);
      assert.ok(measuredSummaries.length > 0);
      assert.ok(measuredSummaries.every(view => view.endsWith(`[full output: hugr-lean recall ${parsed.id}]\n`)));
    }
  }
});

test("strict storage binds the final summary bytes while old stored views remain independently recoverable", async t => {
  const directory = await mkdtemp(join(tmpdir(), "lean-state-summary-bound-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const o = homogeneous(10, "\r\n");
  const legacy = legacyView(o), prefixed = "State counts: Up=10. Total=10.\n" + legacy;
  assert.equal(await persistBoundDocker(prefixed, o.output, directory), true);
  assert.equal(await recoverBoundDocker(prefixed, directory), o.output);
  assert.equal(await recoverBoundDocker(legacy, directory), undefined, "the full final view is the storage identity");
  assert.equal(await recoverBoundDocker(prefixed.replace("Up=10", "Up=9"), directory), undefined);
  assert.equal(await persistBoundDocker(legacy, o.output, directory), true);
  assert.equal(await recoverBoundDocker(legacy, directory), o.output);
  assert.equal(await recoverBoundDocker(prefixed, directory), o.output);
});
