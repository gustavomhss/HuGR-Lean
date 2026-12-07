import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { filterAutomatic } from '../src/core/automatic.js';
import { reduceAutomaticKafkaCopy } from '../src/profiles/auto-kafka-copy.js';
import { assertCopyEquivalent } from './helpers/kafka-copy-oracle.js';
// @ts-expect-error Independent research oracle does not ship declarations.
import { CASE_IDS, deriveCase, readNativeCase, inventory } from './contract-v11-capture-oracle.mjs';

type Data = Record<string, any>;
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, 'fixtures/observed-output/contract-v11/corpus');
const read = (file: string) => readFileSync(path.join(DIRECTORY, file));
const json = (file: string): Data => JSON.parse(read(file).toString('utf8'));
const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
const reducers = [{ id: 'auto-kafka-copy', reduce: reduceAutomaticKafkaCopy }];

function view(id: string) {
  const { request } = readNativeCase(DIRECTORY, id);
  const original = read(`native/${id}.txt`).toString('utf8');
  const result = filterAutomatic({ source: 'mcp', tool: request.name, args: request.arguments,
    status: 'success', completeness: 'complete', metadata: {}, output: original }, { reducers });
  return { result, original, displayed: result.status === 'reduced' ? result.replacement : original };
}

test('P11 native corpus has one successful exact-source Linux capture with two actual clusters and proved cleanup', () => {
  const identity = json('ci/source-identity.json'), artifact = json('ci/artifact.json'), ci = json('ci/ci-run.json');
  assert.equal(ci.id, 47705392574); assert.equal(ci.run_attempt, 1); assert.equal(ci.conclusion, 'success');
  assert.equal(ci.head_sha, 'e98af7997b1394f6ef3ed6ecdcc2771f6d657a59');
  assert.equal(identity.head, ci.head_sha); assert.equal(identity.workflowSHA, ci.head_sha);
  assert.equal(artifact.workflow_run.head_sha, ci.head_sha);
  assert.equal(identity.sourceTree, '78ee9ba04ac329c27ca20937eb1373f949d84be1');
  for (const entry of identity.files) {
    const bytes = readFileSync(path.join(ROOT, entry.file));
    assert.equal(bytes.length, entry.bytes); assert.equal(hash(bytes), entry.sha256);
  }
  const capture = json('native/capture.json'), supervision = json('capture-supervision.json');
  const frozen = JSON.parse(readFileSync(path.join(ROOT, 'scripts/observed-output/contract-v11/contract.json'), 'utf8'));
  assert.ok(Date.parse(capture.startedAt) > Date.parse(frozen.createdAt));
  assert.equal(capture.platform, 'linux'); assert.equal(capture.failure, null); assert.equal(capture.cleanupProved, true);
  assert.equal(capture.producer.actualSHA256, 'cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332');
  assert.equal(capture.processes.length, 2);
  for (const producer of capture.processes) {
    assert.equal(producer.exit.code, 0); assert.equal(producer.exit.signal, null);
    assert.equal(producer.streamClosed, true); assert.equal(producer.unparsedTailBytes, 0);
    assert.deepEqual(producer.forcedSignals, []); assert(producer.calls.every((call: Data) => call.producerAliveAfterResult));
  }
  assert.equal(supervision.qualified, true); assert.equal(supervision.cleanupProved, true);
  assert.equal(new Set(supervision.brokers.map((value: Data) => value.clusterID)).size, 2);
  assert.equal(new Set(supervision.brokers.map((value: Data) => value.port)).size, 2);
  for (const broker of supervision.brokers) {
    assert.equal(broker.cleanup.groupGone, true); assert.equal(broker.cleanup.qualified, true);
    assert.deepEqual(broker.cleanup.signals, ['SIGTERM']);
  }
});

test('P11 complete native archive and direct case copies remain byte-for-byte bound to service digest', () => {
  const index = json('ci/index.json'), artifact = json('ci/artifact.json');
  const archive = read('ci/artifact.zip'); assert.equal(archive.length, index.bytes);
  assert.equal(hash(archive), index.sha256); assert.equal(artifact.digest, `sha256:${index.sha256}`);
  assert.equal(index.files.length, 90);
  const report = JSON.parse(execFileSync('python3', ['-c', `
import hashlib,json,pathlib,sys,zipfile
root=pathlib.Path(sys.argv[1]); index=json.loads((root/'ci/index.json').read_text())
with zipfile.ZipFile(root/'ci/artifact.zip') as archive:
    assert sorted(archive.namelist()) == sorted(item['file'] for item in index['files'])
    for item in index['files']:
        data=archive.read(item['file'])
        assert len(data)==item['bytes'] and hashlib.sha256(data).hexdigest()==item['sha256']
    for file in (root/'native').iterdir():
        assert file.read_bytes()==archive.read('corpus/native/'+file.name)
    for file in ['capture-supervision.json','runtime-identity.json']:
        assert (root/file).read_bytes()==archive.read('corpus/'+file)
    assert (root/'ci/source-identity.json').read_bytes()==archive.read('source-identity.json')
print(json.dumps({'verifiedFiles':len(index['files'])}))
`, DIRECTORY], { encoding: 'utf8' }));
  assert.equal(report.verifiedFiles, 90);
});

test('P11 fresh native relationships are derived from returned evidence and retain nonzero typed identities', () => {
  const entries = Object.fromEntries(CASE_IDS.map((id: string) => {
    const { request, batch } = readNativeCase(DIRECTORY, id);
    return [id, deriveCase(id, request, batch).oracleExpectedFacts];
  }));
  const versions = entries['case-1-versions'];
  assert.deepEqual(versions.revisionStateGroups.map((group: Data) => [group.value, group.indices]), [
    [{ revision: 4, state: 'released' }, [0, 1, 4, 5, 6]],
    [{ revision: 7, state: 'released' }, [2, 7]],
    [{ revision: 6, state: 'held' }, [3]],
  ]);
  assert.deepEqual(versions.differingIndices, [2, 3, 7]);
  assert.deepEqual(versions.rows.map((row: Data) => row.currentSource.values.offset), [3, 6, 1, 7, 4, 0, 5, 2]);
  assert.deepEqual(versions.rows.map((row: Data) => row.currentDestination.values.offset), [3, 4, 5, 6, 7, 8, 9, 10]);
  assert(versions.rows.every((row: Data) => row.currentSource.values.cluster === 'south-archive' && row.currentSource.values.partition === 2));
  assert(versions.rows.every((row: Data) => row.historicalCopiedFrom.values.cluster === 'north-origin' && row.historicalCopiedFrom.values.partition === '2'));
  const partial = entries['case-2-partial-fanout'];
  assert.deepEqual(partial.failedIndices, [0, 3]); assert.deepEqual(partial.successfulIndices, [1, 2]);
  assert.deepEqual(partial.totals, { succeeded: 2, failed: 2, applied: 2, atomic: false });
  const equal = entries['case-3-unrelated-equal'];
  assert.equal(equal.distinctSourceOccurrences, 3); assert.equal(equal.totals.succeeded, 5);
  assert.deepEqual(equal.sourceOccurrenceGroups.map((group: Data) => group.indices), [[0, 3], [1, 4], [2]]);
  assert.deepEqual(equal.equalPayloadGroups.map((group: Data) => group.indices), [[0, 1, 2, 3, 4]]);
  const preview = entries['case-4-no-gain'];
  assert.deepEqual(preview.totals, { succeeded: 1, failed: 0, applied: 0, atomic: false });
  assert.equal(preview.noWriteEvidence.returnedApplied.value, false);
  assert.equal(preview.noWriteEvidence.writtenPartition, 0); assert.equal(preview.noWriteEvidence.writtenOffset, 0);
  assert.deepEqual(preview.rows[0].payloadFieldPresence, { inspection: { present: true, value: null }, approval: { present: false } });
});

test('P11 unchanged candidate reconstructs every changed native string and singleton stays byte-identical', () => {
  const preservation = json('qualification/preservation.json');
  assert.equal(hash(readFileSync(path.join(ROOT, 'src/profiles/auto-kafka-copy.ts'))), preservation.candidateReducerSHA256);
  assert.equal(hash(readFileSync(path.join(ROOT, 'tests/helpers/kafka-copy-oracle.ts'))), preservation.independentOracleSHA256);
  for (const id of CASE_IDS) {
    const { result, original, displayed } = view(id);
    if (id === 'case-4-no-gain') {
      assert.equal(result.status, 'passthrough'); assert.equal(displayed, original);
    } else {
      assert.equal(result.status, 'reduced');
      if (result.status === 'reduced') assert.equal(result.profile, 'auto-kafka-copy');
      assertCopyEquivalent(original, displayed);
      assert(Buffer.byteLength(displayed) < Buffer.byteLength(original));
      const wrongReference = displayed.replace(/=[0-9]+\b/, '=499'); assert.notEqual(wrongReference, displayed);
      assert.throws(() => assertCopyEquivalent(original, wrongReference), 'A damaged native reference must not pass preservation');
      const wrongIdentity = displayed.replace(/"source_partition":2/, '"source_partition":1'); assert.notEqual(wrongIdentity, displayed);
      assert.throws(() => assertCopyEquivalent(original, wrongIdentity), 'A corrupted occurrence identity must not pass preservation');
    }
  }
});

test('P11 sealed manifest covers all retained files and uses only allowed native inputs for expected facts', () => {
  const manifest = json('manifest.json');
  assert.equal(manifest.schema, 'contract-v11-native-corpus-1');
  assert.deepEqual(manifest.files, inventory(DIRECTORY));
  assert.equal(manifest.contractSHA256, hash(readFileSync(path.join(ROOT, 'scripts/observed-output/contract-v11/contract.json'))));
  assert.equal(manifest.metadata.contractSHA256, manifest.contractSHA256);
  assert.deepEqual(manifest.cases.map((value: Data) => value.id), CASE_IDS);
  for (const entry of manifest.cases) {
    const { request, batch } = readNativeCase(DIRECTORY, entry.id);
    assert.deepEqual(entry, deriveCase(entry.id, request, batch));
  }
  assert.deepEqual(manifest.metadata.oracleInputs, manifest.cases.flatMap((entry: Data) => [entry.requestFile, entry.rpcFile, entry.textFile]));
  const mutation = json('qualification/mutation-results.json');
  assert.equal(mutation.mutantExitCode, 1); assert.equal(mutation.restoredTestsExitCode, 0);
  assert.equal(mutation.beforeSHA256, mutation.restoredSHA256);
  assert.equal(mutation.restoredSHA256, hash(readFileSync(path.join(ROOT, mutation.file))));
});
