import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, mkdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
// @ts-expect-error Research-only native capture helper does not ship declarations.
import { NativeClient } from '../scripts/observed-output/contract-v11/capture-transport.mjs';
// @ts-expect-error Independent research oracle does not ship declarations.
import { deriveFacts, deriveCase, readNativeCase, inventory } from './contract-v11-capture-oracle.mjs';

type Data = Record<string, any>;
function fixture(): { request: Data; batch: Data } {
  const item = (destination_topic: string, destination_cluster?: string) => ({ source_topic: 'synthetic-stage',
    source_partition: 2, source_offset: 17, destination_topic, ...(destination_cluster ? { destination_cluster } : {}) });
  const request = { name: 'copy_message', arguments: { confirm: true,
    items: [item('synthetic-missing', 'origin'), item('synthetic-local'), item('synthetic-out', 'origin')] } };
  const success = (index: number, cluster: string, destination: string, offset: number) => ({ index, result: {
    source_cluster: 'archive', source_topic: 'synthetic-stage', source_partition: 2, source_offset: 17,
    destination_cluster: cluster, destination_topic: destination, written_partition: 1, written_offset: offset,
    applied: true, message: { partition: 2, offset: 17, truncated: false, key: 'synthetic-key',
      value: JSON.stringify({ revision: 8, state: 'held', inspection: null }),
      headers: { 'kafka-mcp-copied-from-cluster': 'origin', 'kafka-mcp-copied-from-topic': 'synthetic-source',
        'kafka-mcp-copied-from-partition': '1', 'kafka-mcp-copied-from-offset': '9' } },
    warnings: ['existing provenance was kept'], note: 'copied',
  } });
  return { request, batch: { atomic: false, applied: 2, succeeded: 2, failed: 1,
    results: [{ index: 0, error: 'synthetic missing topic' }, success(1, 'archive', 'synthetic-local', 3), success(2, 'origin', 'synthetic-out', 10)] } };
}

test('P11 oracle keeps request intentions, current receipts and historical provenance separate', () => {
  const { request, batch } = fixture(), facts = deriveFacts(request, batch);
  const failed = facts.rows[0], first = facts.rows[1];
  assert.deepEqual(failed.currentSource, { values: {}, absent: ['cluster', 'topic', 'partition', 'offset'] });
  assert.deepEqual(failed.currentDestination, { values: {}, absent: ['cluster', 'topic', 'partition', 'offset'] });
  assert.deepEqual(failed.requestedSource, { values: { topic: 'synthetic-stage', partition: 2, offset: 17 }, absent: ['cluster'] });
  assert.deepEqual(failed.requestedDestination, { values: { cluster: 'origin', topic: 'synthetic-missing' }, absent: ['partition', 'offset'] });
  assert.equal(first.currentSource.values.cluster, 'archive');
  assert.equal(first.historicalCopiedFrom.values.cluster, 'origin');
  assert.equal(first.historicalCopiedFrom.values.partition, '1');
  assert.equal(first.historicalCopiedFrom.values.offset, '9');
  assert.deepEqual(first.payloadFieldPresence.inspection, { present: true, value: null });
  assert.deepEqual(first.payloadFieldPresence.approval, { present: false });
  assert.deepEqual(facts.sourceOccurrenceGroups.map((value: Data) => value.indices), [[1, 2]]);
  assert.notDeepEqual(first.currentDestination, facts.rows[2].currentDestination);
});

test('P11 oracle rejects order/accounting/address corruption without replacing native evidence', () => {
  const original = fixture();
  for (const mutate of [
    (value: Data) => { value.batch.results[1].index = 2; },
    (value: Data) => { value.batch.succeeded = 3; },
    (value: Data) => { value.batch.applied = 1; },
    (value: Data) => { value.batch.results[1].result.source_offset = 19; },
    (value: Data) => { value.batch.results[1].result.message.partition = 0; },
    (value: Data) => { value.batch.results[0].result = {}; },
  ]) {
    const changed = structuredClone(original); mutate(changed);
    assert.throws(() => deriveFacts(changed.request, changed.batch));
  }
  const facts = deriveCase('case-2-partial-fanout', original.request, original.batch);
  assert.deepEqual(facts.oracleExpectedFacts.failedIndices, [0]);
  assert.deepEqual(facts.oracleExpectedFacts.successfulIndices, [1, 2]);
});

test('P11 equality groups source addresses without merging equal payloads across partitions', () => {
  const { request, batch } = fixture();
  request.arguments.items.shift(); batch.results.shift(); batch.failed = 0;
  for (const [index, row] of batch.results.entries()) row.index = index;
  request.arguments.items[1].source_partition = 1;
  batch.results[1].result.source_partition = 1; batch.results[1].result.message.partition = 1;
  const facts = deriveCase('case-3-unrelated-equal', request, batch).oracleExpectedFacts;
  assert.equal(facts.distinctSourceOccurrences, 2);
  assert.deepEqual(facts.equalPayloadGroups.map((value: Data) => value.indices), [[0, 1]]);
});

async function nativeFiles(directory: string) {
  const value = fixture(), id = 'case-2-partial-fanout', text = JSON.stringify(value.batch);
  const rpc = { jsonrpc: '2.0', id: 41, result: { content: [{ type: 'text', text }], structuredContent: value.batch } };
  await mkdir(path.join(directory, 'native'));
  const save = async (suffix: string, value: unknown) => writeFile(path.join(directory, 'native', `${id}.${suffix}`),
    typeof value === 'string' ? value : JSON.stringify(value));
  await save('request.json', value.request); await save('rpc.json', rpc); await save('txt', text);
  await save('send.jsonl', { jsonrpc: '2.0', id: 41, method: 'tools/call', params: value.request });
  return { id, rpc, text, save };
}

test('P11 original text is bound to actual response and sent request, including exact text bytes', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'p11-oracle-test-'));
  try {
    const { id, rpc, text, save } = await nativeFiles(directory);
    assert.equal(readNativeCase(directory, id).batch.failed, 1);
    await save('txt', text + '\n');
    assert.throws(() => readNativeCase(directory, id), /exact decoded native RPC text block/);
    await save('txt', text);
    rpc.id = 42; await save('rpc.json', rpc);
    assert.throws(() => readNativeCase(directory, id));
    rpc.id = 41; await save('rpc.json', rpc);
    rpc.result.structuredContent.applied = 0; await save('rpc.json', rpc);
    assert.throws(() => readNativeCase(directory, id));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('P11 file inventory binds every retained failure/log byte and never follows symlinks', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'p11-inventory-test-'));
  try {
    await writeFile(path.join(directory, 'manifest.json'), 'self-excluded');
    await writeFile(path.join(directory, 'failure.log'), 'failed first attempt\n');
    const before = inventory(directory); assert.equal(before.length, 1); assert.equal(before[0].file, 'failure.log');
    await writeFile(path.join(directory, 'failure.log'), 'failed first attempt\nmore evidence\n');
    assert.notEqual(inventory(directory)[0].sha256, before[0].sha256);
    await symlink('failure.log', path.join(directory, 'escape'));
    assert.throws(() => inventory(directory), /does not follow symlinks/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

async function syntheticProducer(directory: string, behavior: string) {
  const executable = path.join(directory, 'synthetic-producer.mjs');
  await writeFile(executable, `#!${process.execPath}\nimport {createInterface} from 'node:readline';\nconst input=createInterface({input:process.stdin});\n${behavior}\n`, { mode: 0o755 });
  return new NativeClient(executable, path.join(directory, 'unused.json'), 'synthetic', directory);
}

test('P11 stdio capture preserves native CRLF/spacing, partial chunks, error packets and unanswered requests', { skip: process.platform === "win32" ? "Requires POSIX executable shebang and native signal semantics" : false }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'p11-wire-test-'));
  let client: Data | undefined;
  try {
    client = await syntheticProducer(directory, `input.on('line', line => {
      const packet=JSON.parse(line); if(packet.method==='unanswered') return;
      const body=packet.method==='fail'? {error:{code:-32000,message:'native synthetic failure'}}:{result:{ok:true}};
      const wire='{ "jsonrpc" : "2.0", "id":'+packet.id+', '+JSON.stringify(body).slice(1,-1)+' }\\r\\n';
      process.stdout.write(wire.slice(0,7)); setTimeout(()=>process.stdout.write(wire.slice(7)),3);
    });`);
    assert.ok(client);
    assert.deepEqual(await client.request('ping', {}, 'success'), { ok: true });
    const raw = await readFile(path.join(directory, 'success.rpc.json'));
    assert.ok(raw.toString().startsWith('{ "jsonrpc" : "2.0"'));
    assert.ok(raw.toString().endsWith('\r\n'));
    await assert.rejects(client.request('fail', {}, 'failure'), /JSON-RPC error/);
    assert.equal(JSON.parse(await readFile(path.join(directory, 'failure.rpc.json'), 'utf8')).error.message, 'native synthetic failure');
    await assert.rejects(client.request('unanswered', {}, 'unanswered', 25), /Timeout/);
    assert.equal(JSON.parse(await readFile(path.join(directory, 'unanswered.send.jsonl'), 'utf8')).method, 'unanswered');
    const receipt = await client.close(); client = undefined;
    assert.equal(receipt.exit.code, 0); assert.deepEqual(receipt.forcedSignals, []); assert.equal(receipt.streamClosed, true);
    assert.deepEqual(await readFile(path.join(directory, 'producer-synthetic.stdout.jsonl')),
      Buffer.concat([raw, await readFile(path.join(directory, 'failure.rpc.json'))]));
  } finally { if (client) await client.close(); await rm(directory, { recursive: true, force: true }); }
});

test('P11 producer cleanup records forced termination and does not relabel it graceful', { skip: process.platform === "win32" ? "Requires POSIX executable shebang and native signal semantics" : false }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'p11-forced-test-'));
  let client: Data | undefined;
  try {
    client = await syntheticProducer(directory, `input.on('line', line=>{const p=JSON.parse(line);process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:p.id,result:{ready:true}})+'\\n')});setInterval(()=>{},1000);`);
    assert.ok(client);
    await client.request('ping', {}, 'ready');
    const receipt = await client.close(); client = undefined;
    assert.deepEqual(receipt.forcedSignals, ['SIGTERM']);
    assert.equal(receipt.exit.signal, 'SIGTERM'); assert.equal(receipt.exit.code, null);
    assert.equal(receipt.streamClosed, true);
  } finally { if (client) await client.close(); await rm(directory, { recursive: true, force: true }); }
});
