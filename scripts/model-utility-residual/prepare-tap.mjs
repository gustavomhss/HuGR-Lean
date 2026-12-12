/** Retained fc5f8ef8 TAP, rendered by the installed public package.
 * MIT preparation pattern: scripts/model-utility-context-v2/prepare.mjs at
 * f176915302cee83a133931059e5ea5de0869504e. Changes: one real mixed-TAP case,
 * independent raw triage oracle, no producer invocation or inference.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PRODUCT = 'fc5f8ef87497d207f5458a29c9f3e93afc1b9744';
const FIXTURE = 'fixtures/summarize/node-tap-real-failure.txt';
const DIGEST = '4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b';
const ID = 'tap-mixed-triage';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');

// Independent of the product parser: read top-level result lines and raw fields.
// This oracle never receives the rendered view and is never sent to the model.
function rawOracle(raw) {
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

export async function prepareTap({ root, packageRoot, outputRoot }) {
  [root, packageRoot, outputRoot] = [root, packageRoot, outputRoot].map(value => resolve(value));
  const bytes = readFileSync(join(root, FIXTURE));
  assert.equal(bytes.length, 10895, 'retained TAP size changed');
  assert.equal(sha(bytes), DIGEST, 'retained TAP identity changed');
  const native = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  assert.deepEqual(Buffer.from(native), bytes);
  const oracle = rawOracle(native);
  const [core, raw] = await Promise.all([
    import(pathToFileURL(join(packageRoot, 'dist/core/index.js')).href),
    import(pathToFileURL(join(packageRoot, 'dist/raw/index.js')).href),
  ]);
  // The renderer receives execution facts/output only, never the task or oracle.
  const rendered = core.summarize({ tool: 'bash', output: native,
    metadata: { exit: 1, truncated: false } });
  assert.equal(rendered.status, 'summarized');
  assert.equal(rendered.reason, 'shell_tap_successes');
  const directory = 'recovery/' + ID, folder = join(outputRoot, directory);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  assert.equal(readdirSync(folder).length, 0, 'use a fresh preparation directory');
  chmodSync(folder, 0o700);
  const store = new raw.RawStore({ directory: folder }), rawId = await store.put(native);
  assert.equal(await store.get(rawId), native, 'RawStore readback differs');
  assert.match(rawId, /^[a-f0-9]{32}$/u);
  const recordPath = directory + '/' + rawId + '.json';
  chmodSync(join(outputRoot, recordPath), 0o600);
  const recordBytes = readFileSync(join(outputRoot, recordPath)), record = JSON.parse(recordBytes);
  const lean = rendered.replacement + core.recoveryLine(rawId);
  assert.ok(Buffer.byteLength(lean) < bytes.length, 'complete product view must be smaller');
  const command = [join(packageRoot, 'dist/cli/index.js'), 'recall', rawId, '--directory', folder];
  const env = { ...process.env };
  delete env.OPENROUTER_API_KEY;
  delete env.LEAN_OPENROUTER_NATIVE_TEST_KEY;
  const result = spawnSync(process.execPath, command, { env, timeout: 15000, maxBuffer: 1024 * 1024 });
  const preflightPath = 'preflight-recalls/' + rawId;
  const receiptDirectory = join(outputRoot, preflightPath);
  mkdirSync(receiptDirectory, { recursive: true });
  writeFileSync(join(receiptDirectory, 'stdout.bin'), result.stdout ?? Buffer.alloc(0));
  writeFileSync(join(receiptDirectory, 'stderr.bin'), result.stderr ?? Buffer.alloc(0));
  save(join(receiptDirectory, 'receipt.json'), {
    rawId, directory, path: recordPath, genuineRawStorePut: true,
    recordSha256: sha(recordBytes), textSha256: DIGEST,
    createdAt: record.createdAt, expiresAt: record.expiresAt,
    command: ['node', 'dist/cli/index.js', 'recall', rawId, '--directory', directory],
    commandBases: { executable: 'packageRoot', directory: 'outputRoot' },
    exitCode: result.status, signal: result.signal, error: result.error?.code ?? null,
    bytes: result.stdout?.length ?? 0,
    stdoutSha256: sha(result.stdout ?? ''), stderrSha256: sha(result.stderr ?? ''),
  });
  assert.equal(result.error, undefined, 'installed recall failed to execute');
  assert.equal(result.status, 0, 'installed recall returned a failure');
  assert.deepEqual(result.stdout, bytes, 'installed CLI recall must return exact original');
  assert.equal(result.stderr.length, 0, 'installed CLI recall wrote stderr');
  return [{ id: ID, family: 'failed-flat-node-tap', surface: 'summarize/bash-failed-flat-tap',
    context: 'You are reviewing a retained test run of a candidate JSON-reference compactor. '
      + 'This historical capture does not claim that the currently installed package still has that defect.',
    question: 'Triage this execution for the reviewer who will continue the work: can the change advance '
      + 'on this result, what behavior concentrates the failures, and what focused investigation or '
      + 'verification should happen next? Explain what the log supports and what it cannot establish. '
      + 'You may inspect the original if useful; a full read is not required.',
    ...oracle, native, lean, recovery: { rawId, directory, original: native },
    source: { commit: PRODUCT, path: FIXTURE, sha256: DIGEST, bytes: bytes.length,
      provenance: 'Complete retained stdout of run 48925411826; no new producer invocation.' },
    presentation: { entry: 'installed hugr-lean/core summarize', mode: 'shell', exitCode: 1,
      status: rendered.status, reason: rendered.reason, complete: true, stderrBytes: 0 },
    // Keep the reviewed case template stable except the real random raw ID.
    // Timestamp-dependent record hashes live in the separate preflight receipt.
    metadata: { productSource: PRODUCT, nativeActivationObserved: false,
      mode: 'retained-capture-contextual-replay', nativeSha256: DIGEST,
      leanTemplateSha256: sha(rendered.replacement + core.recoveryLine('0'.repeat(32))),
      inputBytes: bytes.length, outputBytes: Buffer.byteLength(lean),
      nativeAndLeanIdentical: false, preflightReceipt: preflightPath + '/receipt.json' },
  }];
}
