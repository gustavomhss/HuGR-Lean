// Run the pinned, unmodified third-party binary as a baseline; no code is copied.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const args = ['failures', '--runs', '47482515888'];
const started = performance.now();
const result = spawnSync(process.env.GH_BENCH_BIN, args, { env: { ...process.env, GH_REPO: 'cli/cli', NO_COLOR: '1' },
  encoding: null, timeout: 180_000, maxBuffer: 4 * 1024 * 1024 });
const report = { candidateSha: process.env.CANDIDATE_SHA, version: 'gh-bench v0.1.14',
  binarySha256: '921a32433f9de15c09d08e378c41bdc45da305cf4494808ca9022b246087da21',
  repository: 'cli/cli', runId: '47482515888', args, elapsedMs: performance.now() - started,
  status: result.status, signal: result.signal, error: result.error?.message ?? null,
  bytes: result.stdout?.length ?? 0, stderr: result.stderr?.toString('utf8').slice(0, 2000) ?? '' };
if (result.status === 0) {
  const output = result.stdout.toString('utf8');
  const require = createRequire(path.join(process.env.TOKENIZER_ROOT, 'package.json'));
  const tokenizer = require('@dqbd/tiktoken').get_encoding('o200k_base');
  report.tokens = tokenizer.encode(output, [], []).length;
  tokenizer.free();
  report.sha256 = createHash('sha256').update(result.stdout).digest('hex');
  writeFileSync(path.join(process.env.EVIDENCE_DIR, 'cli-mixed.gh-bench-first-screen.txt'), result.stdout.subarray(0, 16 * 1024));
}
writeFileSync(path.join(process.env.EVIDENCE_DIR, 'gh-bench-measurements.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
