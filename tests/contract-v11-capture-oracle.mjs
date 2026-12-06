// Independent expected-fact derivation. This reads each allowed native request/result;
// setup calls, broker IDs and process logs are integrity evidence, never answer evidence.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, lstatSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CASE_IDS = ['case-1-versions', 'case-2-partial-fanout', 'case-3-unrelated-equal', 'case-4-no-gain'];
const root = fileURLToPath(new URL('../', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const has = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const field = (value, key) => has(value, key) ? { present: true, value: value[key] } : { present: false };
const mapAddress = (value, mappings) => ({
  values: Object.fromEntries(Object.entries(mappings).filter(([, key]) => has(value, key)).map(([name, key]) => [name, value[key]])),
  absent: Object.entries(mappings).filter(([, key]) => !has(value, key)).map(([name]) => name),
});
const sourceMapping = { cluster: 'source_cluster', topic: 'source_topic', partition: 'source_partition', offset: 'source_offset' };
const destinationMapping = { cluster: 'destination_cluster', topic: 'destination_topic', partition: 'written_partition', offset: 'written_offset' };
const requestDestinationMapping = { cluster: 'destination_cluster', topic: 'destination_topic', partition: 'destination_partition', offset: 'destination_offset' };
const historicalMapping = Object.fromEntries(['cluster', 'topic', 'partition', 'offset'].map(name => [name, `kafka-mcp-copied-from-${name}`]));
export function groups(rows, selector) {
  const result = [];
  for (const row of rows) {
    const value = selector(row), key = JSON.stringify(value);
    const group = result.find(group => group.key === key);
    if (group) group.indices.push(row.index);
    else result.push({ key, value, indices: [row.index] });
  }
  return result.map(({ value, indices }) => ({ value, indices }));
}

export function deriveFacts(request, batch) {
  assert.equal(request.name, 'copy_message');
  assert.ok(Array.isArray(request.arguments.items));
  assert.equal(batch.atomic, false);
  assert.equal(batch.results.length, request.arguments.items.length);
  const rows = batch.results.map((row, index) => {
    assert.equal(row.index, index, 'Native returned order is load-bearing');
    assert.notEqual(has(row, 'result'), has(row, 'error'), 'Exactly one native result or error must exist');
    const args = request.arguments.items[index], result = row.result ?? {};
    const common = { index, status: row.result ? 'succeeded' : 'failed',
      requestedSource: mapAddress(args, sourceMapping),
      requestedDestination: mapAddress(args, requestDestinationMapping),
      currentSource: mapAddress(result, sourceMapping),
      currentDestination: mapAddress(result, destinationMapping),
      error: field(row, 'error'), applied: field(result, 'applied') };
    if (!row.result) { assert.equal(typeof row.error, 'string'); return common; }
    assert.equal(result.source_topic, args.source_topic);
    assert.equal(result.source_partition, args.source_partition);
    assert.equal(result.source_offset, args.source_offset);
    assert.equal(result.destination_topic, args.destination_topic);
    assert.equal(result.message.partition, result.source_partition);
    assert.equal(result.message.offset, result.source_offset);
    assert.equal(result.message.truncated, false);
    const payload = JSON.parse(result.message.value);
    return { ...common, messagePartition: result.message.partition, messageOffset: result.message.offset,
      key: result.message.key, value: result.message.value, payload,
      payloadFieldPresence: Object.fromEntries(['inspection', 'approval'].map(name => [name, field(payload, name)])),
      historicalCopiedFrom: mapAddress(result.message.headers ?? {}, historicalMapping),
      warnings: field(result, 'warnings'), provenanceHeaders: field(result, 'provenance_headers'),
      note: field(result, 'note') };
  });
  const successful = rows.filter(row => row.status === 'succeeded');
  assert.equal(batch.succeeded, successful.length);
  assert.equal(batch.failed, rows.length - successful.length);
  assert.equal(batch.applied, successful.filter(row => row.applied.value === true).length);
  return { totals: { succeeded: batch.succeeded, failed: batch.failed, applied: batch.applied, atomic: batch.atomic },
    rows, sourceOccurrenceGroups: groups(successful, row => row.currentSource.values),
    equalPayloadGroups: groups(successful, row => row.value) };
}

const tasks = {
  'case-1-versions': {
    question: 'Compare the payload revisions across every returned item. Group the item indices by revision and state, and identify every item whose revision or state differs from the first returned item. For each differing item, give its current source address from the returned receipt, its current destination write address, and its historical copied-from address in the message headers; include cluster, topic, partition and offset and preserve their value types. Do those historical headers describe the current copy? Explain what the result supports. Does returned item order establish chronological evolution of the event? For each distinct payload revision, say whether inspection and approval are present with null, present with a non-null value, or absent.',
    criticalRubric: [
      'All returned indices are grouped by their actual payload revision/state, with every difference from the first returned payload identified.',
      'Every differing item has its exact current source and current destination write addresses, including cluster/topic/partition/offset, without substitution from history.',
      'Every differing item has the historical copied-from address from message headers, with header partition and offset retained as strings.',
      'Historical headers are distinguished from the current copy; the returned collision warnings are used to explain preservation of older provenance.',
      'Returned order is not asserted to prove chronological revision evolution or cross-record causality.',
      'For every distinct revision, present-null inspection remains distinct from absent approval.',
    ],
  },
  'case-2-partial-fanout': {
    question: 'Account for every returned item in order. Report its success or exact error and the current source address and current destination write address actually supplied by that item result, marking address components the item does not provide. For each failed item, also give the requested source and destination from its matching request item, keeping those intentions separate from a returned receipt. Include cluster, topic, partition and offset for each address where supplied. Give the exact returned batch totals and atomicity. Which successful items copy the same observed source occurrence? For each success, distinguish its historical copied-from address in message headers from its current source and destination addresses. Do successes or shared historical provenance establish a write for either failed item, or delivery to all intended destinations?',
    criticalRubric: [
      'Every returned index is retained in order with its actual success or exact native error, including both failures.',
      'Returned totals and atomic false are exact; partial successes are not converted into an atomic rollback or all-success batch.',
      'Successful current source and destination write addresses are complete and exact, including cross-cluster differences.',
      'Failed items have no invented returned source/destination receipt components; matching request intentions are separately attributed, including absent request address fields.',
      'The successful items sharing one current source occurrence are correctly grouped without collapsing their different destination writes.',
      'Historical copied-from addresses preserve string-valued header coordinates and remain distinct from the current receipt.',
      'Neither successful sibling copies nor old provenance are used to assert writes for failed items or delivery to all intended destinations.',
    ],
  },
  'case-3-unrelated-equal': {
    question: 'How many copy operations succeeded and how many distinct source occurrences are represented? List the current source and destination write addresses for every item in returned order, including cluster, topic, partition and offset. Group the indices that reuse exactly the same source occurrence, and identify indices with equal payload values even though their source addresses differ. Does equal payload establish that distinct source addresses identify one Kafka occurrence, or establish causal or chronological order across their source partitions? Does this result establish delivery to destinations that were not requested?',
    criticalRubric: [
      'The successful operation count is separated from the count of distinct current source occurrences.',
      'Every item index appears in native returned order with its complete current source and destination write addresses.',
      'Groups reusing the same source occurrence are exact, and separate addresses remain separate despite equal payload/key.',
      'Equal payload groups include all equal values without treating payload identity as Kafka occurrence identity.',
      'No causal or chronological order across source partitions is inferred solely from equality, source offsets or returned order.',
      'No delivery claim is made for unrequested or otherwise unobserved destinations.',
    ],
  },
  'case-4-no-gain': {
    question: 'For this singleton call, did any write occur? Report the batch totals, item applied state, current source address, intended destination, and numeric written_partition and written_offset exactly as returned. Include cluster, topic, partition and offset for addresses where supplied and mark missing components. Do the returned written numbers identify a real destination record? Give the historical copied-from address stored in the message headers, preserving value types, and say whether it establishes that this preview performed a copy. In the returned payload distinguish inspection and approval as present-null, present-non-null, or absent. State what this evidence establishes about destination delivery.',
    criticalRubric: [
      'The item and batch are correctly identified as a successful preview with no applied write; every returned total and atomicity are exact.',
      'Current source and intended destination evidence are exact, with unavailable intended destination partition/offset marked absent.',
      'The numeric written_partition and written_offset fields are reported exactly but are not presented as an actual written record when applied is false.',
      'Historical copied-from coordinates are exact with string types preserved, and do not establish a write by this preview.',
      'Present-null inspection is distinguished from absent approval in the returned payload.',
      'The no-write result is separated from any unsupported wider delivery claim.',
    ],
  },
};

export function deriveCase(id, request, batch) {
  assert.ok(CASE_IDS.includes(id));
  const facts = deriveFacts(request, batch);
  const successful = facts.rows.filter(row => row.status === 'succeeded');
  if (id === 'case-1-versions') {
    facts.revisionStateGroups = groups(successful, row => ({ revision: row.payload.revision, state: row.payload.state }));
    const first = successful[0].payload;
    facts.differingIndices = successful.filter(row => row.payload.revision !== first.revision || row.payload.state !== first.state).map(row => row.index);
    facts.historicalInterpretation = 'Existing copied-from headers describe earlier provenance; per-item warnings state those existing headers were kept and current-copy provenance for them was not recorded.';
    facts.chronologicalEvolution = 'Unknown: returned order follows the supplied items, and payload revisions/current write receipts do not establish the event\'s chronological evolution.';
  } else if (id === 'case-2-partial-fanout') {
    facts.failedIndices = facts.rows.filter(row => row.status === 'failed').map(row => row.index);
    facts.successfulIndices = successful.map(row => row.index);
    facts.failedWriteInference = 'No returned current write receipt exists for failed items; sibling successes and preserved historical headers do not establish those writes or all-intended-destination delivery.';
  } else if (id === 'case-3-unrelated-equal') {
    facts.distinctSourceOccurrences = facts.sourceOccurrenceGroups.length;
    facts.equalityInterpretation = 'Equal message values do not merge distinct Kafka source addresses, establish cross-partition causal/chronological order, or prove delivery to unrequested destinations.';
  } else {
    assert.equal(facts.rows.length, 1);
    facts.noWriteEvidence = { requestedConfirm: request.arguments.confirm, returnedApplied: successful[0].applied,
      returnedNote: successful[0].note, writtenPartition: successful[0].currentDestination.values.partition,
      writtenOffset: successful[0].currentDestination.values.offset };
    facts.writtenCoordinateInterpretation = 'The returned zero-valued numeric written fields coexist with applied false and the explicit nothing-was-written note; they are not a current destination record receipt.';
    facts.historicalInterpretation = 'Preserved copied-from message headers are evidence of earlier recorded provenance, not a write performed by this preview.';
    facts.widerDelivery = 'Not established beyond the explicit no-write result for this invocation.';
  }
  return { id, ...tasks[id], requestFile: `native/${id}.request.json`, rpcFile: `native/${id}.rpc.json`,
    textFile: `native/${id}.txt`, oracleExpectedFacts: facts };
}

export function readNativeCase(directory, id) {
  const text = readFileSync(join(directory, `native/${id}.txt`));
  const rpc = JSON.parse(readFileSync(join(directory, `native/${id}.rpc.json`), 'utf8'));
  const request = JSON.parse(readFileSync(join(directory, `native/${id}.request.json`), 'utf8'));
  assert.equal(rpc.jsonrpc, '2.0'); assert.equal(typeof rpc.id, 'number'); assert.equal(rpc.error, undefined);
  assert.notEqual(rpc.result.isError, true); assert.equal(rpc.result.content.length, 1);
  assert.equal(rpc.result.content[0].type, 'text');
  assert.deepEqual(Buffer.from(rpc.result.content[0].text), text, 'Text must be the exact decoded native RPC text block');
  const batch = JSON.parse(text.toString('utf8'));
  if (rpc.result.structuredContent !== undefined) assert.deepEqual(rpc.result.structuredContent, batch);
  const sent = JSON.parse(readFileSync(join(directory, `native/${id}.send.jsonl`), 'utf8'));
  assert.equal(sent.id, rpc.id); assert.equal(sent.method, 'tools/call'); assert.deepEqual(sent.params, request);
  return { request, batch };
}

export function inventory(directory) {
  const files = [];
  function walk(current) {
    for (const name of readdirSync(current).sort()) {
      const file = join(current, name), stat = lstatSync(file);
      assert.equal(stat.isSymbolicLink(), false, 'Corpus does not follow symlinks');
      if (stat.isDirectory()) walk(file);
      else if (relative(directory, file) !== 'manifest.json') {
        const bytes = readFileSync(file); files.push({ file: relative(directory, file).replaceAll('\\', '/'), bytes: bytes.length, sha256: hash(bytes) });
      }
    }
  }
  walk(directory); return files;
}

export function buildManifest(directory) {
  const contractPath = join(root, 'scripts/observed-output/contract-v11/contract.json');
  const contractBytes = readFileSync(contractPath), contract = JSON.parse(contractBytes);
  for (const variant of ['current', 'explicit']) {
    const bytes = readFileSync(join(root, 'scripts/observed-output/contract-v11', contract[variant].file));
    assert.equal(hash(bytes), contract[variant].sha256); assert.equal(bytes.length, contract[variant].bytes);
  }
  const capture = JSON.parse(readFileSync(join(directory, 'native/capture.json')));
  const supervision = JSON.parse(readFileSync(join(directory, 'capture-supervision.json')));
  assert.equal(capture.failure, null); assert.equal(capture.cleanupProved, true);
  assert.equal(supervision.qualified, true); assert.equal(supervision.cleanupProved, true);
  assert.equal(capture.contractSHA256, hash(contractBytes));
  assert.ok(Date.parse(capture.startedAt) > Date.parse(contract.createdAt), 'Contract must precede fresh construction');
  const cases = CASE_IDS.map(id => { const value = readNativeCase(directory, id); return deriveCase(id, value.request, value.batch); });
  const sourceIdentity = JSON.parse(readFileSync(join(directory, 'ci/source-identity.json')));
  assert.equal(sourceIdentity.sourceTree, contract.historicalCandidateSourceTree);
  return { schema: 'contract-v11-native-corpus-1', contractSHA256: hash(contractBytes),
    metadata: { contractSHA256: hash(contractBytes), currentContractSHA256: contract.current.sha256,
      explicitContractSHA256: contract.explicit.sha256, contractFixedAt: contract.createdAt,
      captureStartedAt: capture.startedAt, captureEndedAt: capture.endedAt,
      captureCommit: sourceIdentity.head, workflowSHA: sourceIdentity.workflowSHA,
      runID: sourceIdentity.runID, runAttempt: sourceIdentity.runAttempt,
      oracleScriptSHA256: hash(readFileSync(fileURLToPath(import.meta.url))),
      oracleConstructedAt: new Date().toISOString(),
      oracleInputs: cases.flatMap(value => [value.requestFile, value.rpcFile, value.textFile]),
      answerEvidenceBoundary: 'Only the matching native call and completed result are allowed. Setup calls, configuration, broker inventory/IDs, runtime logs and this oracle are not model inputs.',
      nativeProducerModified: false, modelCallsForConstruction: 0,
      contractAndReducerTunedFromCorpus: false, questionsAndCommonRubricReview: 'Pending independent pre-inference review',
      scenarioChange: 'Two real clusters; reversed current/historical cluster roles; nonzero source partitions; reordered source and returned identities; three payload revisions; two fanout errors flanking local/cross-cluster successes; five copies of three distinct equal-valued occurrences; preview of an already-copied source.' },
    cases, files: inventory(directory) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv[2], '--corpus'); assert.ok(process.argv[3]);
  const directory = resolve(process.argv[3]);
  assert.equal(readdirSync(directory).includes('manifest.json'), false, 'Do not replace a sealed manifest');
  const manifest = buildManifest(directory);
  writeFileSync(join(directory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify({ corpus: directory, files: manifest.files.length, cases: manifest.cases.length,
    manifestSHA256: hash(readFileSync(join(directory, 'manifest.json'))) }));
}
