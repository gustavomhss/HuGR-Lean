import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const area = path.join(process.env.RUNNER_TEMP, 'gh-actions-package');
mkdirSync(area, { recursive: true });
const source = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(source, process.env.CANDIDATE_SHA);
const [pack] = JSON.parse(execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', area], { encoding: 'utf8' }));
const archive = path.join(area, pack.filename), bytes = readFileSync(archive);
assert.equal(pack.integrity, 'sha512-' + createHash('sha512').update(bytes).digest('base64'));
const consumer = path.join(area, 'consumer');
mkdirSync(consumer, { recursive: true });
execFileSync('npm', ['install', archive, '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false'], { cwd: consumer, stdio: 'inherit' });
const installed = path.join(consumer, 'node_modules/hugr-lean');
assert.deepEqual(readFileSync(path.join(installed, 'dist/cli/gh-actions.js')), readFileSync('dist/cli/gh-actions.js'));
writeFileSync(path.join(process.env.EVIDENCE_DIR, 'package-provenance.json'), JSON.stringify({ source,
  tree: execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim(),
  run: process.env.GITHUB_RUN_ID, runAttempt: process.env.GITHUB_RUN_ATTEMPT,
  filename: pack.filename, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), integrity: pack.integrity,
}, null, 2) + '\n');
appendFileSync(process.env.GITHUB_ENV, `INSTALLED_PACKAGE=${installed}\n`);
