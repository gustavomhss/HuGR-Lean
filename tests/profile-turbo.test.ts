import assert from "node:assert/strict";
import { test } from "node:test";
import { filter } from "../src/core/index.js";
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
