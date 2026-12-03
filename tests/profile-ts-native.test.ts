import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { filter } from "../src/core/index.js";
import type { Observation } from "../src/types.js";

function fixture(name: string): string {
  return readFileSync(new URL("../fixtures/profiles/tsc/native-compiler/" + name, import.meta.url), "utf8");
}

const flags = "--verbose --pretty false --force";
function build(compiler: string, root: string): Observation {
  return {
    source: "shell",
    command: [compiler, "-b", root === "build" ? "tsconfig.json" : "", flags].filter(Boolean).join(" "),
    output: fixture(compiler + "-" + root + ".stdout"),
    termination: { kind: "exited", code: 0 },
    completeness: "complete",
    presentation: "unknown",
  };
}

function exact(observation: Observation): void {
  assert.equal("replacement" in filter(observation), false);
}

for (const compiler of ["tsc", "tsgo"]) {
  for (const root of ["build", "implicit"]) {
    test(compiler + " preserves the complete native reference build while removing duplicate timestamps (" + root + " root)", () => {
      const input = build(compiler, root);
      const expected = fixture(compiler + "-" + root + ".expected");
      const result = filter(input);
      assert.equal(result.status, "reduced");
      assert.ok("replacement" in result);
      assert.equal(result.profile, "tsc");
      assert.equal(result.replacement, expected);
      assert.equal(result.inputBytes, Buffer.byteLength(input.output));
      assert.equal(result.outputBytes, Buffer.byteLength(expected));
      assert.ok(result.outputBytes < result.inputBytes);

      const unicode = (text: string) => text.replaceAll("b/tsconfig.json", "café🔥/tsconfig.json");
      const unicodeResult = filter({ ...input, output: unicode(input.output) });
      assert.ok("replacement" in unicodeResult);
      assert.equal(unicodeResult.replacement, unicode(expected));
      assert.equal(unicodeResult.outputBytes, Buffer.byteLength(unicode(expected)));
    });
  }

  test(compiler + " refuses wrong action paths, mixed path modes, malformed reports and incomplete observations", () => {
    const input = build(compiler, "build");
    const original = input.output;
    for (const output of [
      original.replace("Building project 'a/tsconfig.json'", "Building project 'b/tsconfig.json'"),
      original.replace("Building project 'a/tsconfig.json'", "Building project '/a/tsconfig.json'"),
      original.replace("Building project 'a/tsconfig.json'", "Building project '../a/tsconfig.json'"),
      original.replace("Project 'b/tsconfig.json' is being forcibly rebuilt", "Project 'c/tsconfig.json' is being forcibly rebuilt"),
      original.slice(0, -1),
      original + fixture(compiler + "-error.stdout"),
    ]) {
      assert.notEqual(output, original);
      exact({ ...input, output });
    }
    exact({ ...input, command: input.command.replace("tsconfig.json", "other/tsconfig.json") });
    exact({ ...input, command: input.command + " --watch" });
    exact({ ...input, completeness: "truncated" });
    exact({ ...input, termination: { kind: "exited", code: 1 } });
    exact({ ...input, command: compiler + " --noEmit --pretty false --ignoreConfig broken.ts",
      output: fixture(compiler + "-error.stdout"), termination: { kind: "exited", code: 1 } });
  });
}

test("tsgo only admits the witnessed forced build", () => {
  const classic = new URL("../fixtures/profiles/tsc/direct-build-up-to-date/native.txt", import.meta.url);
  const input = build("tsgo", "build");
  exact({ ...input, command: "tsgo -b refs --verbose --pretty false", output: readFileSync(classic, "utf8") });
});
