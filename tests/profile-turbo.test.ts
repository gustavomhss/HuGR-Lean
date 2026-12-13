import assert from "node:assert/strict";
import { test } from "node:test";
import { filter, getProfiles } from "../src/core/index.js";
import type { Observation } from "../src/types.js";

const command = "turbo run lint build";
const preamble = ["", "   • Packages in scope: @lean/api, @lean/web",
  "   • Running lint, build in 2 packages", "   • Remote caching disabled", ""];
const markers = ["@lean/api:lint: cache miss, executing 0123456789abcdef",
  "@lean/web:build: cache hit, replaying logs abcdef0123456789"];
const warning = "  1:7  warning  '🦀' is assigned a value but never used  no-unused-vars";
const footer = ["", " Tasks:    2 successful, 2 total", "Cached:    1 cached, 2 total", "  Time:    131ms ", "", ""];
const native = [...preamble, ...markers, "@lean/api:lint: > eslint index.js",
  "@lean/api:lint: /project/packages/api/index.js", `@lean/api:lint: ${warning}`,
  "@lean/web:build: > tsc --noEmit", "@lean/api:lint: ✖ 1 problem (0 errors, 1 warning)",
  ...footer].join("\n");
const expected = [...preamble, ...markers, "@lean/api:lint: > eslint index.js",
  " /project/packages/api/index.js", ` ${warning}`,
  "@lean/web:build: > tsc --noEmit", "@lean/api:lint: ✖ 1 problem (0 errors, 1 warning)",
  ...footer].join("\n");

const observe = (output = native, overrides: Partial<Observation> = {}): Observation => ({
  command, output, source: "shell", completeness: "complete", presentation: "unknown",
  termination: { kind: "exited", code: 0 }, ...overrides,
});

test("folds consecutive Turborepo prefixes while preserving every payload and task switch", () => {
  const result = filter(observe());
  assert.equal(result.status, "reduced");
  if (result.status !== "reduced") assert.fail("Turbo report did not reduce");
  assert.equal(result.profile, "turbo");
  assert.equal(result.replacement, expected);
  assert.equal(result.inputBytes, Buffer.byteLength(native));
  assert.equal(result.outputBytes, Buffer.byteLength(expected));
});

test("fails open on unknown envelopes, unsupported invocations and incomplete or failed runs", () => {
  for (const input of [
    observe(native.replace("   • Remote caching disabled", "unexpected global warning")),
    observe(native.replace("@lean/api:lint: /project", "@unknown:lint: /project")),
    observe(native.replace(markers[0]!, "@lean/api:lint: unclassified start")),
    observe(native.replace("1 cached, 2 total", "0 cached, 2 total")),
    observe(native.replace("2 successful, 2 total", "1 successful, 1 total")),
    observe(native.replace("131ms ", "131ms >>> FULL TURBO")),
    observe(native.replace(warning, "\x1b[2K" + warning)),
    observe(native.slice(0, -2)), observe(native + "late message\n"),
    observe(native, { command: command + " --dry=json" }),
    observe(native, { command: command + " | head" }),
    observe(native, { completeness: "truncated" }),
    observe(native, { termination: { kind: "exited", code: 1 } }),
  ]) assert.equal("replacement" in filter(input), false);
});

test("retains terminal controls, payloads and task changes in the supported terminal report", () => {
  const banner = "\x1b[2m• turbo 2.9.6\x1b[0m\r\n";
  const progress = "    ...Finishing writing to cache...    \r\x1b[2K\x1b[2m>  \x1b[0m ...Finishing writing to cache...    \r\x1b[2K";
  const colored = native.replaceAll(/(@lean\/\w+:(?:lint|build): )/gu, "\x1b[36m$1\x1b[0m");
  const input = banner + colored.replaceAll("\n", "\r\n") + progress;
  const result = filter(observe(input));
  assert.equal(result.status, "reduced");
  if (result.status !== "reduced") assert.fail("Turbo terminal report did not reduce");
  const compact = expected.split("\n").map(line => line.startsWith(" ") &&
    (line.trimStart().startsWith("/project") || line.trimStart().startsWith("1:7"))
    ? ` \x1b[0m${line.slice(1)}` : line.replace(/^(@lean\/\w+:(?:lint|build): )/u, "\x1b[36m$1\x1b[0m"));
  assert.equal(result.replacement, banner + compact.join("\r\n") + progress);
  const styled = input.replace(`\x1b[36m@lean/api:lint: \x1b[0m${warning}`, `\x1b[91m@lean/api:lint: \x1b[0m${warning}`);
  const changed = filter(observe(styled));
  if (changed.status !== "reduced") assert.fail("Styled report did not reduce");
  assert.ok(changed.replacement.includes(`\x1b[91m@lean/api:lint: \x1b[0m${warning}`));
  assert.equal("replacement" in filter(observe(input + "hidden output")), false);
  assert.equal("replacement" in filter(observe(input.replace("\x1b[2m• turbo", "\x1b[8m• turbo"))), false);
});

const groupedPreamble = ["", "   • Packages in scope: @lean/api, @lean/web",
  "   • Running build in 2 packages", "   • Remote caching disabled", ""];
const inventory = Array.from({ length: 20 }, (_, i) => `ℹ [ESM] dist/file-${i}.js       1.00 kB │ gzip: 0.30 kB`);
const table = "ℹ [ESM] 20 files, total: 20.00 kB";
const crash = "\x1b[43m WARN \x1b[49m deprecated package export";
const diagnostic = "(rolldown-plugin-dts:fake-js plugin) [SOURCEMAP_BROKEN] could not read 🦀.ts";
const context = "  ↳ /repo/packages/web/generated.ts:42";
const grouped = [...groupedPreamble,
  "::group::@lean/api:build", "cache miss, executing 0123456789abcdef",
  "ℹ tsdown v0.22.14 powered by rolldown v1.1.2", "ℹ Build start", ...inventory, table,
  crash, "context text for export", "✔ Build complete in 50ms", "::endgroup::",
  "::group::@lean/web:build", "cache hit, replaying logs abcdef0123456789",
  diagnostic, context, diagnostic, "  ↳ /repo/packages/web/other.ts:12", "::endgroup::", ...footer,
].join("\n");
const groupedObservation = (output = grouped, overrides: Partial<Observation> = {}): Observation =>
  observe(output, { command: "turbo build", ...overrides });

test("indexes representative warnings by package while retaining every diagnostic and its context", () => {
  const result = filter(groupedObservation());
  assert.equal(result.status, "reduced");
  if (result.status !== "reduced") assert.fail("Grouped Turbo report did not reduce");
  const [summary, taskOutput] = result.replacement.split("\nTask output\n");
  assert.equal(summary, [...groupedPreamble, "Warnings by package (examples)",
    `@lean/api:build:  WARN  deprecated package export`, `@lean/web:build: ${diagnostic}`, ""].join("\n"));
  assert.equal(taskOutput, grouped.split("\n").slice(groupedPreamble.length)
    .filter(line => !inventory.includes(line)).join("\n"));
  assert.equal(result.inputBytes - result.outputBytes, Buffer.byteLength(grouped) - Buffer.byteLength(result.replacement));
});

test("preserves incomplete and ambiguous grouped reports and artifact lists", () => {
  for (const input of [
    groupedObservation(grouped, { termination: { kind: "exited", code: 1 } }),
    groupedObservation(grouped, { completeness: "truncated" }),
    groupedObservation(grouped.replace("\n::endgroup::\n", "\n")),
    groupedObservation(grouped.replace("@lean/web:build", "@unknown:build")),
    groupedObservation(grouped.replace("Running build", "Running lint"), { command: "turbo lint" }),
    groupedObservation(grouped.replaceAll(":build", ":codegen")),
    groupedObservation(grouped, { command: "turbo build --log-order=stream" }),
    groupedObservation(grouped.replace(inventory[4]!, inventory[4]!.replace("1.00", ".,,"))),
    groupedObservation(grouped.replace("✔ Build complete in 50ms",
      "ℹ [CJS] dist/malformed.js\n✔ Build complete in 50ms")),
    groupedObservation(grouped.replace("✔ Build complete in 50ms",
      "ℹ [CJS] dist/brotli.js 0.15 kB │ brotli: 0.05 kB\n✔ Build complete in 50ms")),
    groupedObservation(grouped.replace("✔ Build complete in 50ms",
      "ℹ [CJS] 1 file, total: invalid\n✔ Build complete in 50ms")),
    groupedObservation(grouped.replace(inventory.join("\n"), [0, 1, 2]
      .map(i => `ℹ [ESM] dist/boundary-${i}.js 0.33 kB`).join("\n"))
      .replace(table, "ℹ [ESM] 3 files, total: 1.01 kB")),
    groupedObservation(grouped.replace(context, "::error::unexpected GitHub workflow command")),
    groupedObservation(grouped.replace(diagnostic, "\x1b[2K" + diagnostic)),
    groupedObservation(grouped.replace(table, table.replace("20 files", "21 files"))),
    groupedObservation(grouped.replace(table, "ℹ [ESM] 20 files, total: 1 B")),
    groupedObservation(grouped.replace("✔ Build complete in 50ms",
      "ℹ [ESM] dist/unfinished.js 1.00 kB\n✔ Build complete in 50ms")),
    groupedObservation(grouped.replace("✔ Build complete in 50ms", "Build stopped before the artifact report finished")),
    groupedObservation(grouped.replace(inventory[4]!, inventory[4]!.replace("[ESM]", "[CJS]"))),
    groupedObservation(grouped.replace(inventory[4]!, "WARNING: artifact generated unexpectedly")),
  ]) assert.equal("replacement" in filter(input), false);
});

test("keeps warnings from a package together even when task output interleaves", () => {
  const args = "turbo run lint build";
  const header = preamble.join("\n") + "\n";
  const extra = "@lean/api:build: cache miss, executing def0123456789abc";
  const digest = ["", " Tasks:    3 successful, 3 total", "Cached:    1 cached, 3 total", "  Time:    131ms ", "", ""];
  const lines = [
    ...markers, extra, "@lean/api:lint: WARN unused import", "@lean/web:build: Warning: outdated compiler",
    "@lean/api:build: WARN sourcemap unavailable",
    ...Array.from({ length: 60 }, (_, index) => `@lean/web:build: informational message number ${index}`),
    ...digest,
  ];
  const result = filter(observe(header + lines.join("\n"), { command: args }));
  if (result.status !== "reduced") assert.fail("Expected a warnings view");
  assert.ok(result.replacement.startsWith(header + [
    "Warnings by package (examples)", "@lean/api:lint: WARN unused import", "@lean/api:build: WARN sourcemap unavailable",
    "@lean/web:build: Warning: outdated compiler", "", "Task output", "",
  ].join("\n")));
});


test("keeps terminal state changes without exposing concealed diagnostic text in the index", () => {
  const styled = grouped.replace("ℹ Build start", "ℹ Build start\x1b[8m")
    .replace(inventory[0]!, "\x1b[28m" + inventory[0])
    .replace(crash, crash + "\x1b[8m")
    .replace("context text for export", "\x1b[28mcontext text for export");
  const result = filter(groupedObservation(styled));
  if (result.status !== "reduced") assert.fail("Expected reduced output");
  assert.ok(!result.replacement.includes("Warnings by package"));
  assert.ok(result.replacement.includes("ℹ Build start\x1b[8m\n\x1b[28m" + inventory[0]));
  assert.ok(result.replacement.includes(crash + "\x1b[8m\n\x1b[28mcontext text for export"));
  const hidden = grouped.replace(crash, "WARN \x1b[8mconcealed diagnostic text\x1b[28m");
  const concealed = filter(groupedObservation(hidden));
  if (concealed.status !== "reduced") assert.fail("Expected condensed inventory");
  assert.ok(!concealed.replacement.includes("Warnings by package"));
  assert.ok(concealed.replacement.includes("WARN \x1b[8mconcealed diagnostic text\x1b[28m"));
});


test("interprets terminal controls before normalizing any Turbo output", () => {
  for (const controls of [["\x1b[8m", "\x1b[28m"], ["\x1b[30m", "\x1b[40m"]]) {
    const open = controls[0]!;
    const warning = controls[1] === "\x1b[28m"
      ? `WARN ${open}hidden warning${controls[1]}`
      : `${open}${controls[1]}WARN hidden warning\x1b[0m`;
    for (const presentation of ["unknown", "terminal-rendered"] as const) {
      const result = filter(groupedObservation(grouped.replace(crash, warning), { presentation }));
      if (result.status !== "reduced") assert.fail("Expected the validated inventory to reduce");
      assert.ok(!result.replacement.includes("Warnings by package"));
      assert.ok(result.replacement.includes(warning));
    }
  }
});

test("allows tsdown file-size rounding in a validated artifact table", () => {
  const smaller = grouped.replace(inventory.join("\n"),
    "ℹ [ESM] dist/a.js 0.33 kB\nℹ [ESM] dist/b.js 0.33 kB")
    .replace(table, "ℹ [ESM] 2 files, total: 0.67 kB");
  const result = filter(groupedObservation(smaller));
  if (result.status !== "reduced") assert.fail("Expected the rounded inventory to reduce");
  assert.equal(result.replacement, smaller.replace(/ℹ \[ESM\] dist\/[ab]\.js[^\n]*\n/g, ""));
});

test("a wrapper around the public Turbo profile can still return ordered source evidence", () => {
  const profile = getProfiles().find(entry => entry.id === "turbo");
  assert.ok(profile);
  const result = filter(groupedObservation(), { profiles: [{ ...profile, reduce: (...args) => profile.reduce(...args) }] });
  if (result.status !== "reduced") assert.fail("Wrapped public reduction should remain valid");
  assert.equal(result.replacement, grouped.split("\n").filter(line => !inventory.includes(line)).join("\n"));
});


test("keeps a native lockfile warning and its detail before the package index", () => {
  const preambleWarning = [
    " WARNING  An issue occurred while attempting to parse /workspace/pnpm-lock.yaml. Turborepo will still function, but some features may not be available:",
    "   x Could not resolve workspaces.",
    "  |-> Unable to convert to yaml: expected a string",
    "  |   at line 18, column 22",
    "  `-> invalid type",
    "      expected a string",
    "", "",
  ].join("\n");
  const result = filter(groupedObservation(preambleWarning + grouped));
  if (result.status !== "reduced") assert.fail("Expected a view with the lockfile diagnostic retained");
  assert.ok(result.replacement.startsWith(preambleWarning + groupedPreamble.join("\n") + "\nWarnings by package"));
  for (const ambiguous of [
    preambleWarning.replace("  |   at line 18, column 22", "unexpected control output"),
    preambleWarning.replace("  `-> invalid type\n", ""),
    preambleWarning.replace("Turborepo will still function, but some features may not be available:", "other notice:"),
    preambleWarning.replace("  |-> Unable to convert to yaml: expected a string", "      WARNING: unrelated output"),
  ]) assert.ok(!("replacement" in filter(groupedObservation(ambiguous + grouped))));
});


test("keeps a modified startup notice and report completely intact", () => {
  const notice = ["", "Attention:", "Turborepo now collects different information.",
    "This information is used for anything.", "You can learn more, maybe.",
    "https://turborepo.dev/docs/telemetry", "", ""].join("\n");
  assert.ok(!("replacement" in filter(groupedObservation(notice + grouped))));
});

const groupedTaskCommand = "turbo build --log-order=grouped --log-prefix=task";
const groupedTaskPrefix = (source: string): string => {
  let name = "";
  return source.split("\n").map(line => {
    if (line.startsWith("::group::")) { name = line.slice(9); return line; }
    if (line === "::endgroup::") { name = ""; return line; }
    return name ? name + ": " + line : line;
  }).join("\n");
};

test("Turbo grouped task prefixes fold only inside their original task group", () => {
  // Real 2.9.6 grouped-with-task-prefix shape from PR #246; arbitrary task
  // payload stays literal, including artifact paths and diagnostic context.
  const source = grouped.replaceAll(inventory[0]!, "artifact dist/custom.js bytes=50")
    .replaceAll("ℹ tsdown v0.22.14 powered by rolldown v1.1.2", "custom producer");
  const input = groupedTaskPrefix(source);
  const result = filter(groupedObservation(input, { command: groupedTaskCommand }));
  assert.equal(result.status, "reduced");
  if (result.status !== "reduced") assert.fail("grouped task prefix was not reduced");
  const output = result.replacement.split("\nTask output\n").at(-1)!;
  const actual = output.split("\n").filter(line => line.startsWith("::group::") || line === "::endgroup::" || line.startsWith("@lean/") || line.startsWith(" "));
  for (const line of source.split("\n").filter(line => line.includes("artifact dist/custom.js") || line === context || line === diagnostic || line === crash))
    assert.ok(actual.some(row => row.endsWith(line)), "original task payload changed");
  assert.ok(output.includes("::group::@lean/api:build\n@lean/api:build: cache miss"));
  assert.ok(output.includes("::group::@lean/web:build\n@lean/web:build: cache hit"));
  assert.equal((output.match(/::group::/gu) ?? []).length, 2);
  for (const bad of [input.replace("@lean/api:build: artifact dist/custom.js", "@lean/web:build: artifact dist/custom.js"),
    input.replace("@lean/api:build: artifact dist/custom.js", "artifact dist/custom.js"),
    input.replace("@lean/api:build: artifact dist/custom.js", "\x1b[36m@lean/api:build: \x1b[0martifact dist/custom.js"),
    input.replace("\n::endgroup::\n", "\n"), input.replace("2 successful, 2 total", "1 successful, 1 total")])
    assert.equal("replacement" in filter(groupedObservation(bad, { command: groupedTaskCommand })), false, "ambiguous task identity must fall back");
});

test("Turbo exact grouped shell route requires verified original stdout before presentation", async t => {
  const { turboGroupedShellReport } = await import("../src/cli/turbo-grouped-report.js");
  const { RawStore } = await import("../src/raw/index.js");
  const input = groupedTaskPrefix(grouped);
  const report = turboGroupedShellReport(groupedTaskCommand)!;
  assert.ok(report);
  for (const command of ["turbo build", groupedTaskCommand + " --no-color", " " + groupedTaskCommand, groupedTaskCommand + " | cat"])
    assert.equal(turboGroupedShellReport(command), undefined);
  const saved: string[] = [];
  const save = t.mock.method(RawStore.prototype, "putVerified", async (value: string) => { saved.push(value); return "a".repeat(32); });
  const view = await report.reduce(input);
  assert.ok(view?.endsWith("[full output: hugr-lean recall " + "a".repeat(32) + "]\n"));
  assert.deepEqual(saved, [input]);
  save.mock.mockImplementation(async () => { throw new Error("unavailable"); });
  assert.equal(await report.reduce(input), undefined);
});
