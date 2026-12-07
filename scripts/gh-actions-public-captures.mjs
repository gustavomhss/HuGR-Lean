/** Public corpus only. Complete native logs and RawStore records stay in CAPTURE_DIR,
 * never in the artifact directory. Artifacts contain bounded views and receipts. */
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { RawStore } from '../dist/raw/index.js';
import { verifyGhActionsRenderedEvidence } from './gh-actions-render-proof.mjs';
import { verifyGhActionsNamedEvidence } from './gh-actions-named-proof.mjs';
import { verifyGhActionsScriptEvidence } from './gh-actions-script-proof.mjs';
import { capturePublicBaseline, collectPublicSamples } from './gh-actions-public-resilience.mjs';

const capture = path.resolve(process.env.CAPTURE_DIR ?? '.gh-actions-captures');
const evidence = path.resolve(process.env.EVIDENCE_DIR ?? '.gh-actions-evidence');
assert.notEqual(capture, evidence);
mkdirSync(capture, { recursive: true, mode: 0o700 });
mkdirSync(evidence, { recursive: true });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = (name, value) => writeFileSync(path.join(evidence, name), JSON.stringify(value, null, 2) + '\n');
const native = args => spawnSync('gh', args, { encoding: null, maxBuffer: 64 * 1024 * 1024, timeout: 240_000 });
const version = execFileSync('gh', ['--version'], { encoding: 'utf8' }).split('\n')[0];
assert.match(version, /2\.79\.0/);
let tokenize;
if (process.env.TOKENIZER_ROOT) {
  const require = createRequire(path.join(process.env.TOKENIZER_ROOT, 'package.json'));
  tokenize = require('@dqbd/tiktoken').get_encoding('o200k_base');
}
const metric = text => ({ bytes: Buffer.byteLength(text), tokens: tokenize ? tokenize.encode(text, [], []).length : null });
const profilePath = new URL('../dist/profiles/gh-actions.js', import.meta.url);
const profile = existsSync(profilePath) ? await import(profilePath.href) : undefined;
const namedExpectation = JSON.parse(readFileSync(new URL('../fixtures/gh-actions/jq-mixed-step-expectation.json', import.meta.url)));
const scipyExpectation = JSON.parse(readFileSync(new URL('../fixtures/gh-actions/scipy-fresh-step-expectation.json', import.meta.url)));
const scriptExpectation = JSON.parse(readFileSync(new URL('../fixtures/gh-actions/jq-mixed-script-expectation.json', import.meta.url)));
const samples = [
  ['scipy-fresh', 'scipy/scipy', '47558883126', '--log', null],
  ['lean-large', 'gustavomhss/HuGR-Lean', '47533390872', '--log', 'b8d5e477b2cd42b5135556f1a6d52e2646f0aed47348cc0c052ac8bbd4b56803'],
  ['lean-large-attempt1', 'gustavomhss/HuGR-Lean', '47533390872', '--log', 'b8d5e477b2cd42b5135556f1a6d52e2646f0aed47348cc0c052ac8bbd4b56803'],
  ['cli-pass', 'cli/cli', '47521766050', '--log', 'ca23653c3f335a4c44c4ef7ab528771c3d418dbc72f9f8f32a0e8698c15e1063'],
  ['cli-mixed', 'cli/cli', '47482515888', '--log', 'f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e'],
  ['cli-failed-only', 'cli/cli', '47482515888', '--log-failed', '23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6'],
  ['jq-holdout', 'jqlang/jq', '47538711099', '--log', null],
  ['jq-mixed', 'jqlang/jq', '46908238911', '--log', null],
];
const report = { candidateSha: process.env.CANDIDATE_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  nativeVersion: version, platform: process.platform, arch: process.arch, node: process.version,
  tokenizer: tokenize ? '@dqbd/tiktoken@1.0.22 o200k_base' : null,
  scope: 'native public captures, pure view and exact RawStore round trip; installed terminal measured separately',
  featureAvailable: !!profile, samples: [] };
try {
  await collectPublicSamples(samples, report, async ([name, repository, runId, flag, expectedHash], attempt) => {
    const args = ['run', 'view', runId, '-R', repository, flag];
    if (name.endsWith('-attempt1') || name === 'jq-mixed' || name === 'scipy-fresh') args.push('--attempt', '1');
    const captureStartedAt = new Date().toISOString();
    const started = performance.now();
    const result = await capturePublicBaseline(native, args, repository, runId, attempt.nativeAttempts);
    const fetchMs = performance.now() - started;
    assert.equal(result.error, undefined, name + ': native spawn failed');
    assert.equal(result.status, 0, name + ': ' + result.stderr.toString());
    attempt.stage = 'native-utf8';
    const bytes = result.stdout, text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    assert.deepEqual(Buffer.from(text), bytes);
    writeFileSync(path.join(capture, name + '.log'), bytes, { mode: 0o600 });
    // Readability sessions receive the actual first 16 KiB and the same task prompt.
    writeFileSync(path.join(evidence, name + '.native-first-screen.txt'), bytes.subarray(0, 16 * 1024));
    attempt.stage = 'source-metadata';
    const metadata = native(['api', `repos/${repository}/actions/runs/${runId}`]);
    assert.equal(metadata.status, 0);
    const run = JSON.parse(metadata.stdout);
    const item = { name, repository, runId, flag, args, nativeExecutions: attempt.nativeAttempts.length, nativeStatus: result.status,
      baselineNativeAttempts: attempt.nativeAttempts,
      runHeadSha: run.head_sha, runAttempt: run.run_attempt, workflowPath: run.path,
      originalSha256: sha(bytes), expectedHash, pinnedHashMatches: expectedHash === null ? null : sha(bytes) === expectedHash,
      original: metric(text), fetchMs, captureStartedAt, nativeStderrBytes: result.stderr.length };
    report.samples.push(item);
    attempt.stage = 'archive-inventory';
    const archive = spawnSync('python3', [new URL('./gh-actions-archive-proof.py', import.meta.url).pathname,
      '--run-id', runId, '--output', path.join(evidence, name + '.archive-inventory.json')], { encoding: 'utf8' });
    assert.equal(archive.status, 0, archive.stderr);
    attempt.stage = 'source-provenance';
    if (name === 'scipy-fresh') {
      assert.equal(run.head_sha, 'b10959c5dc32c5f3f00d248a43cea2cb47dd71c8');
      assert.equal(run.run_attempt, 1);
      const jobsResult = native(['api', `repos/${repository}/actions/runs/${runId}/attempts/1/jobs?per_page=100`]);
      assert.equal(jobsResult.status, 0);
      const jobs = JSON.parse(jobsResult.stdout);
      assert.equal(jobs.total_count, 3);
      const relevantJobs = [];
      for (const [id, label, conclusion] of [
        [145795345104, scipyExpectation.failedJobs[0], 'failure'],
        [145795345118, scipyExpectation.siblingJobs[0], 'success']]) {
        const job = jobs.jobs.find(job => job.id === id);
        assert.equal(job?.name, label);
        assert.equal(job.conclusion, conclusion);
        const step = job.steps.find(step => step.name === scipyExpectation.step);
        assert.equal(step?.number, 6);
        assert.equal(step.conclusion, conclusion);
        relevantJobs.push({ id, label, conclusion, completedAt: job.completed_at,
          step: { name: step.name, number: step.number, conclusion: step.conclusion } });
      }
      const completedAt = jobs.jobs.map(job => job.completed_at).sort().at(-1);
      item.sourceMetadata = { totalJobs: jobs.total_count, relevantJobs, completedAt,
        captureAgeAfterCompletionMs: Date.parse(captureStartedAt) - Date.parse(completedAt),
        scope: 'separate API provenance; never used to rewrite native labels or product conclusions',
        siblingMeaning: 'JAX step aggregate; no claim that the torch-specific failing case passed on JAX' };
    }
    if (name === 'jq-mixed') {
      assert.equal(run.head_sha, '824d180c66e7ed77d90a57979529fc59ca42ef66');
      assert.equal(run.run_attempt, 1);
      const jobsResult = native(['api', `repos/${repository}/actions/runs/${runId}/attempts/1/jobs?per_page=100`]);
      assert.equal(jobsResult.status, 0);
      const jobs = JSON.parse(jobsResult.stdout);
      assert.equal(jobs.total_count, 25);
      const relevantJobs = [];
      for (const [label, id, conclusion] of [
        ['macos (arm64)', 143556238235, 'success'], ['windows (arm64)', 143556238688, 'failure'],
        ['windows (i386)', 143556238785, 'failure'], ['linux (amd64)', 143556238914, 'success'],
        ['windows (amd64)', 143556239075, 'failure'], ['macos (amd64)', 143556239163, 'success']]) {
        const job = jobs.jobs.find(job => job.id === id);
        assert.equal(job?.name, label);
        assert.equal(job.conclusion, conclusion);
        const step = job.steps.find(step => step.name === namedExpectation.step);
        assert.equal(step?.conclusion, conclusion);
        relevantJobs.push({ label, id, conclusion, step: { name: step.name, number: step.number, conclusion: step.conclusion } });
      }
      item.sourceMetadata = { totalJobs: jobs.total_count, relevantJobs,
        conclusionCounts: jobs.jobs.reduce((counts, job) => ({ ...counts, [job.conclusion]: (counts[job.conclusion] ?? 0) + 1 }), {}),
        scope: 'separate API provenance; never used to rewrite native labels or product conclusions' };
    }
    attempt.stage = 'render-and-recovery';
    if (profile) {
      const times = [], beforeRss = process.memoryUsage().rss;
      let view;
      for (let attempt = 0; attempt < 3; attempt++) {
        const start = performance.now();
        view = profile.createGhActionsView(text, { logFailed: flag === '--log-failed', maxViewBytes: 12 * 1024 });
        times.push(performance.now() - start);
      }
      assert.ok(view, name + ': complete public matrix was not recognized');
      assert.ok(Buffer.byteLength(view.text) <= 16 * 1024);
      writeFileSync(path.join(evidence, name + '.lean-first-screen.txt'), view.text);
      const rendered = verifyGhActionsRenderedEvidence(text, view.text);
      if (name === 'jq-mixed' || name === 'scipy-fresh') {
        // Only native tab-separated labels qualify this branch. API metadata
        // cannot repair or rename UNKNOWN STEP in the actual command output.
        const nativeHasTest = /^[^\t\r\n]+\tTest\t/mu.test(text);
        const expectation = name === 'scipy-fresh' ? scipyExpectation : namedExpectation;
        try {
          item.namedStepQualification = nativeHasTest
            ? { status: 'passed', ...verifyGhActionsNamedEvidence(text, view.text, expectation) }
            : { status: 'pending-native-label', expectedStep: expectation.step,
              reason: 'native gh did not emit Test; metadata names are not substituted' };
          if (name === 'jq-mixed' && !nativeHasTest) {
            item.scriptComparisonQualification = { status: 'passed',
              ...verifyGhActionsScriptEvidence(text, view.text, scriptExpectation) };
          }
        } catch (error) {
          const field = name === 'jq-mixed' && !nativeHasTest ? 'scriptComparisonQualification' : 'namedStepQualification';
          item[field] = { status: 'failed', reason: String(error.message).slice(0, 4096) };
          throw error;
        }
      }
      const lines = text.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
      for (const excerpt of view.excerpts) {
        const original = lines.slice(excerpt.lineStart - 1, excerpt.lineEnd).join('');
        assert.equal(text.slice(...excerpt.span), original, name + ': excerpt range differs');
      }
      const directory = path.join(capture, 'raw-' + name);
      const raw = new RawStore({ directory });
      const saveStart = performance.now(), id = await raw.put(text), recalled = await raw.get(id);
      const saveAndReadbackMs = performance.now() - saveStart;
      assert.equal(recalled, text);
      assert.deepEqual(Buffer.from(recalled), bytes);
      assert.equal(statSync(directory).mode & 0o777, 0o700);
      assert.equal(statSync(path.join(directory, id + '.json')).mode & 0o777, 0o600);
      Object.assign(item, { view: metric(view.text), viewSha256: sha(view.text), recoveredSha256: sha(Buffer.from(recalled)),
        sourceRows: view.sourceLines, observedBlocks: view.jobs,
        stepLabels: [...new Set(profile.parseGhActionsLog(text).rows.map(row => row.step))],
        byteExact: true, sourceRangesVerified: view.excerpts.length, viewLatencyMs: times,
        renderedRowsVerified: rendered.renderedRows, renderedExcerptsVerified: rendered.renderedExcerpts,
        saveAndReadbackMs, rssDeltaBytes: process.memoryUsage().rss - beforeRss,
        peakRssKiB: process.resourceUsage().maxRSS, rawDirectoryMode: '0700', rawFileMode: '0600' });
    }
    console.log(JSON.stringify(item));
  }, () => json('public-measurements.json', report));
} finally {
  tokenize?.free();
  json('public-measurements.json', report);
}
