import assert from "node:assert/strict";
import { test } from "node:test";
const { capacityFallback } = await import(new URL("../scripts/release-macos.mjs", import.meta.url).href);

test("only a documented ARM allocation failure on the preceding release selects Intel", () => {
  const previous = { id: 7, run_number: 19, head_branch: "v0.16.1", conclusion: "failure" };
  const mac = { id: 42, name: "check / general (macos-latest)", labels: ["macos-latest"],
    runner_name: "", steps: [], conclusion: "cancelled" };
  const notes = [{ message: "The job was not acquired by Runner of type hosted even after multiple attempts" },
    { message: "Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times." }];
  function check(change = {}, run = {}, messages = notes, rest = [{ conclusion: "success" }], total = 2) {
    const responses = new Map<string, unknown>([
      ["actions/workflows/release.yml/runs?per_page=5", { workflow_runs: [{ ...previous, ...run }] }],
      ["actions/runs/7/jobs?per_page=100", { jobs: [{ ...mac, ...change }, ...rest], total_count: total }],
      ["check-runs/42/annotations", messages],
    ]);
    return capacityFallback((key: string) => responses.get(key), 20);
  }
  assert.equal(check(), true);
  for (const edit of [{ steps: [{}] }, { runner_name: "host" }, { conclusion: "failure" },
    { labels: ["windows-latest"] }, { name: "another job" }, { steps: undefined }]) {
    assert.equal(check(edit), false);
  }
  for (const edit of [{ run_number: 18 }, { head_branch: "main" }, { conclusion: "success" }]) {
    assert.equal(check({}, edit), false);
  }
  assert.equal(check({}, {}, notes.slice(1)), false);
  assert.equal(check({}, {}, notes.slice(0, 1)), false);
  assert.equal(check({}, {}, notes, [{ conclusion: "failure" }]), false);
  assert.equal(check({}, {}, notes, [], 2), false);
});
