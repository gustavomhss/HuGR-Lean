import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const scopedKeys = /^(?:npm_config_|pnpm_config_|yarn_|corepack_|BUN_OPTIONS$|NODE_OPTIONS$|PREFIX$|DESTDIR$)/iu;
const sha = data => createHash('sha256').update(data).digest('hex');

/**
 * Replay one frozen native renderer case using an installed package root.
 * Returns exactly the emitted string, or undefined on renderer refusal.
 * No producer, shell, network, model, or fake executable is run.
 * Call serially: manager report factories synchronously inspect cwd and env.
 */
export async function replayNativeCase(c, installed) {
  assert.equal(JSON.parse(readFileSync(join(installed, 'package.json'))).version, '0.8.0');
  const modulePath = join(resolve(installed), 'dist', c.replay.module);
  assert.equal(sha(readFileSync(modulePath)), c.metadata.moduleSha256, 'installed module hash mismatch');
  const module = await import(pathToFileURL(modulePath).href);
  const fn = module[c.replay.function];
  assert.equal(typeof fn, 'function', 'missing installed renderer');
  let context;
  let environmentTouched = false;
  const priorCwd = process.cwd();
  const saved = [];
  try {
    if (c.replay.contextFiles) {
      context = mkdtempSync(join(tmpdir(), 'hugr-renderer-replay-'));
      for (const [relative, body] of Object.entries(c.replay.contextFiles)) {
        assert.ok(!isAbsolute(relative) && !relative.split(/[\\/]/u).includes('..'), 'unsafe fixture path');
        const file = join(context, relative);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, body, { mode: 0o600 });
      }
      saved.push(...Object.entries(process.env).filter(([key]) => scopedKeys.test(key)));
      environmentTouched = true;
      for (const [key] of saved) delete process.env[key];
      process.chdir(context);
    }
    const expand = arg => Array.isArray(arg) ? arg.map(expand)
      : arg === '$native' ? c.native
      : typeof arg === 'string' && arg.startsWith('$context/') ? join(context, arg.slice('$context/'.length))
      : arg;
    const result = fn(...c.replay.args.map(expand));
    return c.replay.operation === 'reduce(native)' ? result?.reduce(c.native) : result;
  } finally {
    process.chdir(priorCwd);
    if (environmentTouched) {
      for (const key of Object.keys(process.env).filter(key => scopedKeys.test(key))) delete process.env[key];
      for (const [key, value] of saved) process.env[key] = value;
    }
    if (context) rmSync(context, { recursive: true, force: true });
  }
}
