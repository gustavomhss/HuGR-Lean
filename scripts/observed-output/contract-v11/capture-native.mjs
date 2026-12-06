// Fresh Protocol 11 native construction. Frozen system strings and reducer are read-only inputs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NativeClient, json } from './capture-transport.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const options = Object.fromEntries(process.argv.slice(2).map(value => {
  const cut = value.indexOf('='); assert.ok(cut > 2, 'Use --name=value');
  return [value.slice(2, cut), value.slice(cut + 1)];
}));
for (const key of ['binary', 'out', 'origin-bootstrap', 'archive-bootstrap']) assert.ok(options[key], `Missing ${key}`);
for (const key of ['origin-bootstrap', 'archive-bootstrap']) assert.match(options[key], /^127\.0\.0\.1:\d+$/);
assert.notEqual(options['origin-bootstrap'], options['archive-bootstrap']);
const output = resolve(options.out); mkdirSync(output, { recursive: true });
assert.equal(readdirSync(output).length, 0, 'Never overwrite an existing native capture');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const contractFile = join(root, 'scripts/observed-output/contract-v11/contract.json');
const contract = JSON.parse(readFileSync(contractFile, 'utf8'));
for (const variant of ['current', 'explicit']) {
  const bytes = readFileSync(join(root, 'scripts/observed-output/contract-v11', contract[variant].file));
  assert.equal(bytes.length, contract[variant].bytes); assert.equal(hash(bytes), contract[variant].sha256);
}
const pins = JSON.parse(readFileSync(join(root, 'fixtures/observed-output/kafka/environment.json'), 'utf8'));
const binary = resolve(options.binary); assert.equal(hash(readFileSync(binary)), pins.producer.binarySha256);
const config = { clusters: {
  'north-origin': { brokers: [options['origin-bootstrap']] },
  'south-archive': { brokers: [options['archive-bootstrap']] },
}, endpoints: {
  origin: { cluster: 'north-origin', read_only: false, destinations: ['south-archive'] },
  archive: { cluster: 'south-archive', read_only: false, destinations: ['north-origin'] },
} };
const configFile = join(output, 'kafka-mcp.json'); writeFileSync(configFile, json(config));
const prefix = 'l99-p11-native';
const topic = suffix => `${prefix}-${suffix}`;
const clients = [];
let failure;
const capture = { schema: 'contract-v11-native-capture-1', startedAt: new Date().toISOString(),
  scope: 'Independent new native corpus; no model calls; no contract or reducer tuning',
  contractSHA256: hash(readFileSync(contractFile)), contractVariants: { current: contract.current.sha256, explicit: contract.explicit.sha256 },
  producer: { ...pins.producer, executable: binary, actualSHA256: hash(readFileSync(binary)) },
  node: process.version, platform: process.platform, scripts: Object.fromEntries(
    ['capture-native.mjs', 'capture-transport.mjs'].map(file => [file, hash(readFileSync(new URL(file, import.meta.url)))])),
  setupOnlyKnowledge: 'Broker cluster IDs, setup inventories and first-hop setup receipts are not model-visible evidence. Oracle derivation is restricted to each case request and native returned text.',
};
writeFileSync(join(output, 'capture-start.json'), json(capture));
const makeItem = (source, destinationTopic, destinationCluster) => ({ source_topic: source.topic,
  source_partition: source.partition, source_offset: source.offset,
  destination_topic: topic(destinationTopic), ...(destinationCluster ? { destination_cluster: destinationCluster } : {}) });
const address = (row, sourceTopic) => ({ topic: topic(sourceTopic), partition: row.result.written_partition,
  offset: row.result.written_offset });
const produceItem = (suffix, partition, key, value) => ({ topic: topic(suffix), partition, key, value,
  headers: { purpose: 'contract-v11-native-study' } });
const payload = revision => JSON.stringify({ event: 'shipment-68', revision, state: revision === 6 ? 'held' : 'released',
  region: 'APAC', amount: '347.25', currency: 'NZD', inspection: null,
  detail: 'Controlled native evidence. Equal business fields do not collapse different Kafka occurrences or turn preserved historical headers into a current write receipt.',
  unicode: 'Tāmaki 🌏', labels: ['fresh-study', 'disposable'] });
try {
  assert.equal(process.platform, 'linux');
  const origin = new NativeClient(binary, configFile, 'origin', output); clients.push(origin);
  const archive = new NativeClient(binary, configFile, 'archive', output); clients.push(archive);
  capture.serverInfo = { origin: (await origin.initialize()).serverInfo, archive: (await archive.initialize()).serverInfo };
  const create = (client, label, names) => client.call(label, 'create_topic', { confirm: true,
    items: names.map(name => ({ topic: topic(name), partitions: 3, replication_factor: 1,
      configs: { 'retention.ms': '3600000' } })) });
  await create(origin, 'setup-origin-topics', ['source', 'versions-out', 'fanout-local', 'equal-out', 'preview-out']);
  await create(archive, 'setup-archive-topics', ['stage', 'fanout-remote', 'equal-mirror']);
  const revisions = [4, 4, 7, 4, 6, 4, 7, 4];
  const seeds = revisions.map(revision => produceItem('source', 2, 'shipment-68', payload(revision)));
  seeds.push(...[0, 1, 2].map(() => produceItem('source', 1, 'shipment-68', payload(4))));
  await origin.call('setup-origin-seeds', 'produce_message', { confirm: true, items: seeds });
  // Nonmonotonic source order breaks any index=source-offset shortcut. Native receipts determine stage addresses.
  const firstHop = await origin.call('setup-first-hop', 'copy_message', { confirm: true,
    items: [5, 2, 6, 0, 7, 3, 1, 4].map(offset => makeItem({ topic: topic('source'), partition: 2, offset },
      'stage', 'south-archive')) });
  const staged = firstHop.results.map(row => address(row, 'stage'));
  // Prior destination writes make current destination offsets distinct from the source offsets where the key routes.
  await origin.call('setup-destination-padding', 'produce_message', { confirm: true,
    items: [0, 1, 2].flatMap(partition => [0, 1, 2].map(() => produceItem('versions-out', partition, 'padding', 'padding'))) });
  await archive.call('case-1-versions', 'copy_message', { confirm: true,
    items: [3, 6, 1, 7, 4, 0, 5, 2].map(index => makeItem(staged[index], 'versions-out', 'north-origin')) });
  // Both native failures are retained at their actual indices; successful local and cross-cluster writes remain.
  await archive.call('case-2-partial-fanout', 'copy_message', { confirm: true, items: [
    makeItem(staged[1], 'missing-north', 'north-origin'),
    makeItem(staged[1], 'fanout-remote'),
    makeItem(staged[1], 'fanout-local', 'north-origin'),
    makeItem(staged[1], 'missing-south'),
  ] }, 2);
  // One source address is reused twice, but three source occurrences with equal payloads remain distinct.
  const source = (partition, offset) => ({ topic: topic('source'), partition, offset });
  await origin.call('case-3-unrelated-equal', 'copy_message', { confirm: true, items: [
    makeItem(source(2, 5), 'equal-out'),
    makeItem(source(1, 2), 'equal-mirror', 'south-archive'),
    makeItem(source(2, 0), 'equal-mirror', 'south-archive'),
    makeItem(source(2, 5), 'equal-mirror', 'south-archive'),
    makeItem(source(1, 2), 'equal-out'),
  ] });
  // Preview a previously copied source with historical headers and an explicitly cross-cluster destination.
  await archive.call('case-4-no-gain', 'copy_message', { confirm: false,
    items: [makeItem(staged[7], 'preview-out', 'north-origin')] });
  await origin.request('ping', {}, 'origin-live-after-cases');
  await archive.request('ping', {}, 'archive-live-after-cases');
} catch (error) { failure = String(error.stack ?? error); }
finally {
  capture.processes = [];
  for (const client of clients) capture.processes.push(await client.close());
  capture.failure = failure ?? null; capture.endedAt = new Date().toISOString();
  capture.cleanupProved = capture.processes.length === 2 && capture.processes.every(value =>
    value.streamClosed && value.exit.code === 0 && value.exit.signal === null && value.forcedSignals.length === 0);
  writeFileSync(join(output, 'capture.json'), json(capture));
}
if (failure || !capture.cleanupProved) { console.error(failure ?? 'Native producer cleanup did not qualify'); process.exitCode = 1; }
else console.log(json({ output, nativeCases: 4, producerProcesses: capture.processes.length, cleanupProved: true }));
