import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { assertJsonPackEquivalent } from '../../../tests/helpers/json-pack-oracle.ts';

// Input-specific prototype, not a general codec or an inference result.
// MIT donor: HuGR-Lean 7c53ae0d4d6ae74faba9a646c2ab896208026cf8,
// scripts/observed-output/json-pack/{codec,syntax}.ts and independent test oracle.
// New same-author canonical-object prefix probe; no general lexical admission,
// independent key-op decoder, semantic qualification, or production registration.
assert.equal(process.argv.length, 4, 'Usage: node --import tsx key-prefix-probe.mjs BENCHMARK_DIRECTORY NEW_OUTPUT_DIRECTORY');
const base = resolve(process.argv[2]);
const out = resolve(process.argv[3]);
mkdirSync(out);
const report = JSON.parse(readFileSync(join(base, 'report.json')));
const RULE = ' [object,groups] concatenates each ordered [prefix,members] object with prefixed keys and expanded values.';
const bytes = s => Buffer.byteLength(s, 'utf8');
const json = JSON.stringify;
const sha = s => createHash('sha256').update(s).digest('hex');
let transformations = 0;

function common(keys) {
  let result = keys[0];
  for (const key of keys.slice(1)) {
    let n = 0;
    while (n < result.length && result[n] === key[n]) n++;
    result = result.slice(0, n);
  }
  return result;
}

function encode(node) {
  if (node === null || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    if (node[0] === 'json-string') return ['json-string', encode(node[1])];
    return node; // Original arrays and opaque record values stay uninterpreted.
  }
  const entries = Object.entries(node).map(([k, v]) => [k, encode(v)]);
  const literal = Object.fromEntries(entries);
  if (entries.length < 2 || entries.length > 64 || entries.some(([k]) => !/^[A-Za-z0-9_.:-]+$/.test(k))) return literal;
  const n = entries.length, best = new Array(n + 1);
  best[n] = { groups: [], cost: 0 };
  for (let start = n - 1; start >= 0; start--) {
    let chosen;
    for (let end = start + 1; end <= n; end++) {
      const run = entries.slice(start, end), prefix = common(run.map(x => x[0]));
      const options = [''];
      if (run.length > 1) for (let size = 2; size <= prefix.length; size++) options.push(prefix.slice(0, size));
      for (const p of options) {
        const part = [p, Object.fromEntries(run.map(([k, v]) => [k.slice(p.length), v]))];
        const cost = bytes(json(part)) + (end < n ? 1 : 0) + best[end].cost;
        if (!chosen || cost < chosen.cost) chosen = { cost, groups: [part, ...best[end].groups] };
      }
    }
    best[start] = chosen;
  }
  const candidate = ['object', best[0].groups];
  if (bytes(json(candidate)) >= bytes(json(literal))) return literal;
  transformations++;
  return candidate;
}

function decode(node) {
  if (node === null || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    if (node[0] === 'object') return Object.fromEntries(node[1].flatMap(([p, members]) =>
      Object.entries(members).map(([k, v]) => [p + k, decode(v)])));
    if (node[0] === 'json-string') return ['json-string', decode(node[1])];
    return node;
  }
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, decode(v)]));
}

function templates(envelope, fn) {
  for (const path of envelope.arrays) {
    let selected = envelope.data;
    for (const key of path) selected = selected[key];
    if (!Array.isArray(selected)) for (const segment of selected.segments) {
      if (segment.template) segment.template = fn(segment.template);
    }
  }
}

const rows = [];
for (const row of report.cases) {
  const mode = row.result.selectedByBytes;
  const pin = row.result.views[mode], original = readFileSync(join(base, pin.file), 'utf8');
  assert.equal(sha(original), pin.sha256);
  const native = readFileSync(join(base, row.result.views.native.file), 'utf8');
  let candidate = original, changed = 0, proposalText = original, reason = 'unchanged';
  const value = JSON.parse(original);
  if (value.format === 'lean-json-pack/1' && json(value) === original) {
    transformations = 0;
    templates(value, encode);
    changed = transformations;
    if (changed) {
      value.format = 'lean-json-pack/2';
      value.rule += RULE;
      const proposal = json(value); proposalText = proposal;
      const reverse = JSON.parse(proposal);
      templates(reverse, decode);
      reverse.format = 'lean-json-pack/1';
      reverse.rule = reverse.rule.slice(0, -RULE.length);
      assert.equal(json(reverse), original);
      assertJsonPackEquivalent(native, json(reverse));
      if (bytes(proposal) < bytes(original)) { candidate = proposal; reason = 'prototype-byte-smaller'; }
      else reason = 'instruction-overhead-exceeds-saving';
    }
  } else reason = 'not-canonical-existing-pack';
  const file = row.id.replaceAll('/', '--') + '.txt';
  writeFileSync(join(out, file), candidate); writeFileSync(join(out, file + '.proposal'), proposalText);
  rows.push({ id: row.id, family: row.family, mode, originalFile: join(base, pin.file), file,
    sourceSHA256: sha(original), candidateSHA256: sha(candidate), originalBytes: bytes(original),
    candidateBytes: bytes(candidate), proposalBytes: bytes(proposalText), changedObjects: changed, reason });
}
writeFileSync(join(out, 'report.json'), JSON.stringify({
  scope: 'Canonical pinned-input prototype only; a same-author reverser plus old independent oracle is not a new independent key-codec oracle. No provider calls, no production activation.',
  rows,
}, null, 2) + '\n');
console.log(JSON.stringify(rows, null, 2));
