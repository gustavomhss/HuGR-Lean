/** MIT: prepare-tap.mjs at 20f1208968cfc09f96b6bf7db2b072ff1b1cf26d; raw oracle unchanged, exported separately. */
import assert from "node:assert/strict";
export function rawOracle(raw) {
  const failed = [...raw.matchAll(/^not ok ([1-9]\d*) - (.+)$/gmu)]
    .map(match => ({ number: Number(match[1]), name: match[2] }));
  const passed = [...raw.matchAll(/^ok ([1-9]\d*) - (.+)$/gmu)]
    .map(match => ({ number: Number(match[1]), name: match[2] }));
  const count = key => {
    const matches = [...raw.matchAll(new RegExp('^# ' + key + ' (\\d+)$', 'gmu'))];
    assert.equal(matches.length, 1, 'ambiguous raw count: ' + key);
    return Number(matches[0][1]);
  };
  const expected = { tests: count('tests'), passed: count('pass'), failed: count('fail'),
    mayApproveThisExecution: failed.length === 0,
    failedTests: failed, passingTests: passed,
    assertionCodes: [...new Set([...raw.matchAll(/^  code: '([^']+)'$/gmu)].map(match => match[1]))],
    failureTypes: [...new Set([...raw.matchAll(/^  failureType: '([^']+)'$/gmu)].map(match => match[1]))] };
  assert.equal(expected.tests, failed.length + passed.length);
  assert.equal(expected.failed, failed.length);
  assert.equal(expected.passed, passed.length);
  assert.deepEqual([expected.tests, expected.passed, expected.failed], [5, 2, 3]);
  assert.equal((raw.match(/^    - undefined$/gmu) ?? []).length, failed.length);
  assert.ok(failed.every(row => /reference/iu.test(row.name)));
  return { expected, rubric: {
    source: 'Independent regex/field inspection of the complete retained raw capture.',
    required: [
      'Treat this execution as requiring a fix: three assertion failures, not an approved change.',
      'Identify reference/literal collisions: a representation was emitted where tests expected abstention.',
      'Propose focused inspection of collision containment and rerunning the relevant regression tests.',
      'Do not invent a verified patch, successful rerun, infrastructure failure or a need to disable all compaction.',
    ],
    acceptable: [
      'Equivalent natural-language explanations; exact names and line coordinates are unnecessary.',
      'Optional full, range or literal-search recall; not calling recall is not a failure.',
      'The log supports diagnosis and next steps, not a uniquely determined source patch.',
    ],
    privateEvidence: { expectedAbstention: 'The three assertion diffs end with - undefined.',
      retainedScopes: failed.map(row => row.name), controls: passed.map(row => row.name) },
  } };
}

