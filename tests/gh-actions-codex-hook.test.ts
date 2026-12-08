import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { codexGhRewrite } from "../src/cli/gh-actions-codex-hook.js";
import { literalGhArguments } from "../src/cli/gh-actions-codex-literal.js";

const literal = "gh run view 42 --repo owner/repo --attempt=1 --log";
const input = (command: string) => ({ hook_event_name: "PreToolUse", tool_name: "Bash",
  tool_use_id: "call-1", tool_input: { command } });
const paths = { node: "/usr/bin/node", pipe: "/tmp/lean pipe.js", gh: "/usr/bin/gh" };
const selected = (command: string, chosen = paths) => {
  const result = codexGhRewrite(input(command), chosen) as { hookSpecificOutput?: { updatedInput: { command: string } } };
  return result.hookSpecificOutput?.updatedInput.command;
};

test("literal hook shares the native GH argument admission and declines shell syntax", () => {
  assert.deepEqual(literalGhArguments(literal), literal.split(" ").slice(1));
  assert.ok(selected(literal));
  assert.ok(selected("gh run view --job=123 --log-failed -R owner/repo -a 2"));
  for (const command of [literal + " | cat", "cat /dev/null | " + literal, literal + " > out", literal + " 2>&1",
    literal + " < /dev/null", literal + "; :", "gh run view 42 --log $(id)", "gh run view 42 --log --json jobs",
    "gh  run view 42 --log", "gh run view '42' --log", "gh run view 42 --job 123 --log",
    "gh run view 42 --log --log-failed", "gh run view 42 --log\n", "gh run view 42 --log --repo owner/repo --repo owner/repo"]) {
    assert.equal(selected(command), undefined, command);
  }
  assert.deepEqual(codexGhRewrite({ ...input(literal), tool_name: "write_stdin" }, paths), {});
  assert.deepEqual(codexGhRewrite({ ...input(literal), tool_use_id: "" }, paths), {});
  assert.equal(selected(literal, { ...paths, gh: "gh" }), undefined);
});

test("Bash guard keeps alias/function/other path and runtime options native", { skip: process.platform !== "linux" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "lean hook ' test "));
  try {
    const gh = join(dir, "gh"), node = join(dir, "node"), pipe = join(dir, "pipe.js");
    const other = mkdtempSync(join(dir, "other-"));
    for (const [path, contents] of [[gh, '#!/bin/sh\nprintf "native:%s\\n" "$@"\n'],
      [node, '#!/bin/sh\nprintf "wrapped:%s\\n" "$@"\n'], [join(other, "gh"), '#!/bin/sh\nprintf "other:%s\\n" "$@"\n']]) {
      writeFileSync(path!, contents!); chmodSync(path!, 0o700);
    }
    writeFileSync(pipe, "");
    const command = selected(literal, { gh, node, pipe })!;
    const run = (prefix = "", env = {}) => spawnSync("/bin/bash", ["--noprofile", "--norc", "-c", prefix + command],
      { encoding: "utf8", env: { PATH: dir + ":/usr/bin:/bin", ...env } });
    const wrap = run();
    assert.equal(wrap.status, 0, wrap.stderr);
    assert.equal(wrap.stdout, [pipe, gh, ...literal.split(" ").slice(1)].map(x => "wrapped:" + x + "\n").join(""));
    const fallback = run("", { NODE_OPTIONS: "--trace-warnings" });
    assert.equal(fallback.stdout, literal.split(" ").slice(1).map(x => "native:" + x + "\n").join(""));
    assert.equal(run("gh() { printf 'function\\n'; }; ").stdout, "function\n");
    assert.equal(run("shopt -s expand_aliases\nalias gh='printf alias\\\\n'\n").stdout.startsWith("alias"), true);
    assert.equal(run("", { PATH: other + ":/usr/bin:/bin" }).stdout.startsWith("other:"), true);
    rmSync(pipe);
    assert.equal(run().stdout.startsWith("native:"), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
