import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createGhActionsView } from '../dist/profiles/gh-actions.js';
import { verifyGhActionsRenderedEvidence } from '../scripts/gh-actions-render-proof.mjs';

const evidence = path.join(process.env.RUNNER_TEMP, 'matrix-label-evidence');
const capture = path.join(process.env.RUNNER_TEMP, 'matrix-label-private');
mkdirSync(evidence, { recursive: true });
mkdirSync(capture, { recursive: true, mode: 0o700 });
const sha = value => createHash('sha256').update(value).digest('hex');
const json = (name, value) => writeFileSync(path.join(evidence, name), JSON.stringify(value, null, 2) + '\n');
const native = args => spawnSync('gh', args, { encoding: null, maxBuffer: 64 * 1024 * 1024, timeout: 240_000 });
const version = execFileSync('gh', ['--version'], { encoding: 'utf8' }).split('\n')[0];
assert.match(version, /2\.79\.0/);
const report = { probeSha: process.env.GITHUB_SHA, productBase: '1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6',
  scope: 'Discovery only; unchanged product; no installed or harness qualification', version,
  rawUploaded: false, samples: [] };
try {
  for (const [name, repository, runId, attempt] of [
    ['vite-matrix', 'vitejs/vite', '47810029436', '1'],
    ['jq-fresh', 'jqlang/jq', '47721922703', '1'],
    ['vitest-fresh', 'vitest-dev/vitest', '47787152490', '1'],
    ['rollup-fresh', 'rollup/rollup', '47754620087', '1'],
  ]) {
    const args = ['run', 'view', runId, '--repo', repository, '--log', '--attempt', attempt];
    const captureStartedAt = new Date().toISOString();
    const result = native(args);
    if (result.error || result.status !== 0) {
      report.samples.push({ name, repository, runId, args, captureStartedAt,
        nativeExecutions: 1, status: 'capture_failed_or_exceeded_bound', nativeStatus: result.status });
      continue;
    }
    const bytes = result.stdout;
    writeFileSync(path.join(capture, name + '.log'), bytes, { mode: 0o600 });
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    assert.deepEqual(Buffer.from(text), bytes);
    const labels = new Map(), jobs = new Map();
    for (const row of text.split('\n')) {
      const fields = row.split('\t');
      if (fields.length < 3) continue;
      labels.set(fields[1], (labels.get(fields[1]) ?? 0) + 1);
      const pair = fields[0] + '\t' + fields[1];
      jobs.set(pair, (jobs.get(pair) ?? 0) + 1);
    }
    const metadata = native(['api', 'repos/' + repository + '/actions/runs/' + runId]);
    assert.equal(metadata.status, 0);
    const run = JSON.parse(metadata.stdout);
    const sample = { name, repository, runId, args, captureStartedAt, nativeExecutions: 1, nativeStatus: 0,
      runHead: run.head_sha, attempt: run.run_attempt, workflow: run.path, originalBytes: bytes.length,
      originalSHA256: sha(bytes), stderrBytes: result.stderr.length, labels: Object.fromEntries(labels),
      jobsAndNativeSteps: Object.fromEntries(jobs),
      nativeNamedSteps: [...labels.keys()].filter(label => label !== 'UNKNOWN STEP') };
    report.samples.push(sample);
    const inventory = spawnSync('python3', ['scripts/gh-actions-archive-proof.py', '--run-id', runId,
      '--output', path.join(evidence, name + '.archive-inventory.json')], { encoding: 'utf8' });
    assert.equal(inventory.status, 0);
    if (bytes.length <= 16 * 1024 * 1024) {
      const view = createGhActionsView(text, { maxViewBytes: 12 * 1024 });
      sample.viewRecognized = !!view;
      if (view) {
        assert.ok(Buffer.byteLength(view.text) <= 16 * 1024);
        sample.viewBytes = Buffer.byteLength(view.text);
        sample.viewSHA256 = sha(view.text);
        sample.renderedEvidence = verifyGhActionsRenderedEvidence(text, view.text);
        writeFileSync(path.join(evidence, name + '.pure-view.txt'), view.text);
      }
    } else sample.viewUnqualifiedReason = 'over 16 MiB product admission bound';
  }
} finally {
  json('native-label-discovery.json', report);
}
