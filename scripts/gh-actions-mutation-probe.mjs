import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const checks = [];
function probe(file, before, after, tests, expected) {
  const original = readFileSync(file), source = original.toString('utf8');
  assert.equal(source.split(before).length, 2, 'mutation point must be unique: ' + file);
  const run = () => spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', ...tests],
    { encoding: 'utf8', timeout: 60_000, maxBuffer: 2 * 1024 * 1024 });
  let red;
  try {
    writeFileSync(file, source.replace(before, after));
    red = run();
    assert.equal(red.error, undefined);
    assert.equal(red.signal, null);
    assert.equal(red.status, 1, 'preservation mutation survived');
    assert.match(red.stdout, expected, 'expected preservation check did not fail');
  } finally {
    writeFileSync(file, original);
    assert.deepEqual(readFileSync(file), original, 'source bytes were not restored');
  }
  const green = run();
  assert.equal(green.error, undefined);
  assert.equal(green.status, 0, 'restored tests failed');
  checks.push({ file, originalSha256: hash(original), restoredSha256: hash(readFileSync(file)),
    mutationKilled: true, redExit: red.status, greenExit: green.status,
    failingTests: red.stdout.split('\n').filter(line => /^not ok /u.test(line)) });
}
probe('src/profiles/gh-actions-parser.ts', 'span: source.span', 'span: [source.span[0] + 1, source.span[1]]',
  ['tests/profile-gh-actions.test.ts'], /not ok .*parser retains UTF16 spans/u);
probe('src/cli/gh-actions.ts', 'recalled === undefined || !Buffer.from(recalled, "utf8").equals(bytes)',
  'recalled === undefined', ['tests/gh-actions-boundary.test.ts'], /not ok .*storage failure, capacity/u);
probe('src/cli/gh-actions-recovery.ts', 'return join(dirname(defaultRawDirectory()), "gh-actions");',
  'return defaultRawDirectory();', ['tests/gh-actions-recovery.test.ts'],
  /not ok .*published gh receipt survives default-namespace eviction/u);
probe('src/profiles/gh-actions-view.ts', 'return `  L${row.line} ${row.timestamp ?',
  'return `  L${row.line + 1} ${row.timestamp ?', ['tests/gh-actions-proof.test.ts'],
  /not ok .*rendered source lines are independently verified/u);
probe('src/profiles/gh-actions-view.ts',
  'const after = ghActionsFailureContext(job, position, body => command.test(body));',
  'const after = ghActionsFailureContext(job, position, body => command.test(body)).slice(0, 4);',
  ['tests/gh-actions-failure-context.test.ts'], /not ok .*short Error cause chains retain/u);
probe('src/profiles/gh-actions-view.ts',
  'const continuation = (count: number) => count < after.length ?',
  'const continuation = (count: number) => false ?',
  ['tests/gh-actions-failure-context.test.ts'], /not ok .*a bounded TAP excerpt identifies/u);
probe('src/profiles/gh-actions-view.ts',
  'ownScope.run.signature !== siblingScope.run.signature', 'false',
  ['tests/gh-actions-run-script.test.ts'], /not ok .*different second commands abstain/u);
probe('scripts/gh-actions-render-proof.mjs',
  'heading.endsWith(` — #${first.occurrence} ${displayed(first.job)}',
  'heading.endsWith(` ${displayed(first.job)}',
  ['tests/gh-actions-proof.test.ts'], /not ok .*independently verifies occurrence numbers/u);
probe('scripts/gh-actions-named-holdout.mjs',
  'const named = verifyGhActionsNamedEvidence(original, view, expectation);',
  'const named = {};', ['tests/gh-actions-named-holdout.test.ts'],
  /not ok .*API Test labels never qualify native UNKNOWN STEP output/u);
probe('scripts/gh_actions_codex_native.py',
  'check(not data, "installed Lean chain emitted bytes before native exec")',
  'check(True, "installed Lean chain emitted bytes before native exec")',
  ['tests/gh-actions-codex-native.test.ts'],
  /not ok .*complete scope preserves pre-exec runtime thread writes/u);
probe('scripts/gh_actions_codex_native.py',
  '_probe_write(event, probe_destinations)', 'pass # controlled missing probe-output qualification',
  ['tests/gh-actions-codex-native.test.ts'],
  /not ok .*foreground probe rejects unbound, terminal, redirected or malformed writes/u);
probe('src/profiles/gh-actions-view.ts',
  'scope && exitAnnotatedScopes.has(scope) ? 2 : 3', '3',
  ['tests/gh-actions-first-view.test.ts'],
  /not ok .*the original diagnostic in a nonzero-exit command precedes unrelated long Error output/u);
probe('src/profiles/gh-actions-view.ts',
  'if (testAggregate.test(body)) { aggregate = row; break; }',
  'if (false) { aggregate = row; break; }',
  ['tests/gh-actions-first-view.test.ts'],
  /not ok .*named-step comparison retains a literal test aggregate before timing and blank trailing rows/u);
probe('src/profiles/gh-actions-view.ts',
  'showFailures(prioritized.slice(0, 1), log.jobs.length > 1 ? budget * 0.44 : budget, true);',
  'showFailures(prioritized.slice(0, 8), budget, true);',
  ['tests/gh-actions-sibling-budget.test.ts'],
  /not ok .*a late named-step sibling retains its aggregate despite earlier large unrelated diagnostics/u);
probe('scripts/gh-actions-named-source.mjs',
  'if (!selected && observation.status === "eligible")', 'if (observation.status === "eligible")',
  ['tests/gh-actions-named-source-set.test.ts'], /not ok .*first eligible source is selected/u);
probe('scripts/gh-actions-named-source.mjs',
  '!capture || capture.nativeStatus !== 0 || !Buffer.isBuffer(capture.bytes)',
  '!capture || !Buffer.isBuffer(capture.bytes)',
  ['tests/gh-actions-named-source-set.test.ts'], /not ok .*nonzero native status/u);
probe('scripts/gh_actions_named_selection.py',
  'assert len(raw) == selected["originalBytes"] and sha(raw) == selected["originalSha256"], "frozen source bytes changed"',
  'assert True, "frozen source bytes changed"',
  ['tests/gh-actions-named-selection-binding.test.ts'], /not ok .*consumes only the frozen exact bytes/u);
probe('scripts/gh-actions-openhands-smoke.py',
  'if answer_error is not None:\n        receipt["proofStage"] = "model_answer"\n        raise answer_error',
  'if False:\n        receipt["proofStage"] = "model_answer"\n        raise answer_error',
  ['tests/gh-actions-openhands-proof.test.ts'], /not ok .*wrong recovery fields/u);
probe('scripts/gh-actions-openhands-axis.py',
  'assert candidate and receipt["candidateSha"] == provenance["source"] == candidate', 'assert True',
  ['tests/gh-actions-openhands-axis.test.ts'], /not ok .*both independent axes reject/u);
const report = { candidateSha: process.env.CANDIDATE_SHA, restored: true, checks };
writeFileSync(path.join(process.env.EVIDENCE_DIR, 'mutation-preservation.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
