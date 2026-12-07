#!/usr/bin/env python3
"""Read retained offline evidence; never run tests, inference or credential lookup."""
import collections
import hashlib
import json
import re
import stat
import subprocess
import tempfile
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path('/workspace/scratch/b688d3c3e08f/lean-readable-qualified')
HEAD = '2be297bd9a3f798b27a12ccae068671f21a13949'
TREE = '5f45868bd9374d72347d56933ce8899a41ebee85'
BASE = '54b317de6e4137e100a25add570a3b53f364dd00'
CAMPAIGN = 'JSON-PACK-20261207-readable-defaultfull-1'
ARCHIVE = Path('/tmp/lean-json-pack-readable-qualified-ci.zip')
ARCHIVE_SHA = '97cd2d2d835488fcf8f52289afe2170fff56fa860a935c93333f432bd7791228'
RECEIPT = Path('/tmp/json-pack-readable-ci-independent-receipt.json')
sha = lambda raw: hashlib.sha256(raw).hexdigest()

def object_unique(items):
    out = {}
    for key, value in items:
        assert key not in out, ('duplicate JSON key', key)
        out[key] = value
    return out

def decode(raw):
    return json.loads(raw, object_pairs_hook=object_unique)

def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, check=True, stdout=subprocess.PIPE).stdout

def tree(ref):
    return {name.decode(): meta.decode() for meta, name in
            [entry.split(b'\t', 1) for entry in git('ls-tree', '-r', '-z', ref).split(b'\0') if entry]}

def check(raw, pin):
    assert len(raw) == pin['bytes'] and sha(raw) == pin['sha256'], pin['file']
    return raw

def tap_counts(raw):
    text = raw.decode()
    result = {key: int(re.findall(r'^# ' + key + r' (\d+)$', text, re.M)[-1])
              for key in ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']}
    return result

raw = ARCHIVE.read_bytes()
assert len(raw) == 839202 and sha(raw) == ARCHIVE_SHA
with zipfile.ZipFile(ARCHIVE) as archive:
    items = archive.infolist()
    names = [item.filename for item in items]
    assert len(names) == len(set(names)) == 607
    for item in items:
        relative = PurePosixPath(item.filename)
        assert not relative.is_absolute() and all(p not in ('..', '.') for p in relative.parts)
        assert '\\' not in item.filename and not item.is_dir()
        assert stat.S_IFMT(item.external_attr >> 16) in (0, stat.S_IFREG)
        assert relative.parts[0] not in ('tokenizer', 'venv', 'replay-live')
        assert item.file_size <= 16 * 1024 * 1024
    data = {name: archive.read(name) for name in names}

manifest = decode(data['evidence-manifest.json'])
pins = {pin['file']: pin for pin in manifest['files']}
assert len(pins) == len(manifest['files']) == 606
assert set(pins) == set(data) - {'evidence-manifest.json'}
for name, pin in pins.items():
    check(data[name], pin)
extracted = Path(tempfile.mkdtemp(prefix='json-pack-readable-ci-audit-', dir='/tmp'))
for name, content in data.items():
    destination = extracted / name
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(content)

identity = decode(data['candidate-identity.json'])
assert git('rev-parse', 'HEAD').decode().strip() == HEAD == identity['candidateSHA'] == identity['workflowSHA']
assert git('rev-parse', 'HEAD^{tree}').decode().strip() == TREE == identity['candidateTree']
assert identity['runID'] == '47845550269' and identity['runAttempt'] == '1'
assert identity['ref'] == 'refs/heads/codex/lean-json-pack-readable-20261207'
assert identity['campaignID'] == CAMPAIGN and identity['selection'] == 'defaultFull'
assert all(identity[key] is False for key in ['liveRequested', 'newProducerExecution', 'newNativeHostExecution', 'installedIntegrationProof', 'productionActivation'])
original, candidate = tree(BASE), tree(HEAD)
assert len(original) == 4828 and all(candidate.get(name) == blob for name, blob in original.items())
additions = sorted(set(candidate) - set(original))
assert additions == identity['addedPaths'] and len(additions) == 10
assert git('diff', '--name-only') == b'' and git('diff', '--cached', '--name-only') == b''

plan_raw = data['replay-plan/plan.json']
plan, benchmark, tokens = map(decode, [plan_raw, data['benchmark/report.json'], data['tokens.json']])
plan_sha = sha(plan_raw)
assert plan_sha == '2c4aca6b42abdc23ddfefbf2bf70f574d2421f301a23fab33c542cc62a8de709'
assert plan['sourceCommit'] == HEAD and plan['sourceTree'] == TREE and plan['campaignID'] == CAMPAIGN
assert plan['policy']['selection'] == 'defaultFull' and plan['productionActivation'] is False
assert plan['semanticAcceptance'] is plan['completeMinimumAchieved'] is plan['completeTargetAchieved'] is None
assert check(data['replay-plan/' + plan['benchmark']['file']], plan['benchmark']) == data['benchmark/report.json']
all_sources = {pin['file']: pin for pin in plan['sourceFiles']}
assert len(all_sources) == len(plan['sourceFiles']) == 170
for name, pin in all_sources.items():
    file = ROOT / name
    assert file.resolve().is_relative_to(ROOT.resolve())
    assert check(git('show', HEAD + ':' + name), pin) == check(file.read_bytes(), pin)
for pin in benchmark['sourceFiles']:
    assert pin == all_sources[pin['file']]
for pin in plan['historicalInputs'].values():
    check((ROOT / pin['file']).read_bytes(), pin)

prior_path = Path('/tmp/json-pack-readable-independent-review.json')
prior_raw = prior_path.read_bytes()
assert sha(prior_raw) == 'b2c73908dba1c793b6a2a8bce8f95674fa6711b020030f2432aa82a5522e9149'
prior = decode(prior_raw)
pairs = {(p['caseID'], p['contract']): p for p in prior['independentBodyPairs']}
assert len(pairs) == 8 and len(plan['slots']) == 32
slots = plan['slots']; request_bodies = {}
for ordinal, slot in enumerate(slots, 1):
    assert slot['ordinal'] == ordinal and slot['trial'] in (1, 2)
    pair = pairs[slot['caseID'], slot['contract']]
    expected_sha = pair[slot['representation'] + 'RequestSHA256']
    expected_count = pair[slot['representation'] + 'InputTokens']
    body = check(data['replay-plan/' + slot['request']['file']], slot['request'])
    assert sha(body) == expected_sha and slot['expectedInputTokens'] == expected_count
    assert slot['historicalNativeRequestSHA256'] == pair['nativeRequestSHA256']
    request_bodies[slot['id']] = body
conditions = collections.Counter(slot['condition'] for slot in slots)
assert conditions == {'native-current': 8, 'pack-current': 8, 'native-explicit': 8, 'pack-explicit': 8}
assert len({(s['caseID'], s['contract'], s['representation'], s['trial']) for s in slots}) == 32
input_totals = {condition: sum(s['expectedInputTokens'] for s in slots if s['condition'] == condition) for condition in conditions}
assert input_totals == {'native-current': 25106, 'pack-current': 11684, 'native-explicit': 25986, 'pack-explicit': 12564}

calibration = tokens['calibration']
assert calibration == plan['calibration']
assert calibration['slots'] == calibration['exactMatches'] == 32 and calibration['mismatches'] == 0
assert tokens['historicalCurrentReproduced'] == plan['historicalCurrentReproduced'] == 16
ledger = decode((ROOT / plan['historicalInputs']['slot-ledger.json']['file']).read_bytes())
historical = {slot['workflowID']: slot for slot in ledger['slots']}
assert len(calibration['rows']) == len({r['workflowID'] for r in calibration['rows']}) == 32
for row in calibration['rows']:
    old = historical[row['workflowID']]
    assert row['requestSHA256'] == old['gatewayRequestSHA256'] and row['exactMatch'] is True
    assert row['localInputTokens'] == row['recordedProviderInputTokens'] == old['inputTokens']
assert sum(row['localInputTokens'] for row in calibration['rows']) == calibration['localInputTokens'] == calibration['recordedProviderInputTokens'] == 86928
assert tokens['tokenizer'] == decode((ROOT / 'scripts/observed-output/named-fields/tokenizer.json').read_bytes())
for contract in ['current', 'explicit']:
    selected = tokens['contracts'][contract]['result-only']['defaultFull']
    assert selected['candidateLocalInputTokens'] == input_totals['pack-' + contract]
    assert selected['historicalNativeInputTokens'] == input_totals['native-' + contract]
    assert selected['newProviderInputTokens'] is selected['newProviderOutputTokens'] is selected['newSemanticAcceptance'] is None

old_qualification = ROOT / 'fixtures/observed-output/json-pack/results-20261207/qualification-ci.zip'
assert sha(old_qualification.read_bytes()) == prior['archiveSHA256']
view_count = 0
with zipfile.ZipFile(old_qualification) as old_zip:
    old_benchmark = decode(old_zip.read('benchmark/report.json'))
    assert [c['id'] for c in benchmark['cases']] == [c['id'] for c in old_benchmark['cases']]
    for case in benchmark['cases']:
        for part in ['result', 'call']:
            if case[part] is None:
                continue
            for pin in case[part]['views'].values():
                name = 'benchmark/' + pin['file']
                assert check(data[name], pin) == old_zip.read(name)
                view_count += 1
assert len(benchmark['cases']) == 12 and view_count == 168
pack_statuses = collections.Counter(c['result']['views'][f'pack-{mask}']['status'] for c in benchmark['cases'] for mask in range(8))
assert pack_statuses == {'reduced': 68, 'passthrough': 28}

tests = tap_counts(data['focused-tests.tap'])
assert tests == {'tests': 140, 'pass': 140, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}
assert not re.search(rb'^\s*not ok\b', data['focused-tests.tap'], re.M)
mutation = decode(data['mutations/report.json'])
assert mutation['pass'] is mutation['sourceUnchanged'] is True and mutation['externalModelCalls'] == 0
failures = []
for run in mutation['runs']:
    stdout = data[f"mutations/{run['id']}.stdout.tap"]
    stderr = data[f"mutations/{run['id']}.stderr.txt"]
    assert sha(stdout) == run['stdoutSHA256'] and sha(stderr) == run['stderrSHA256']
    counts = tap_counts(stdout)
    assert counts['pass'] == run['testsPassed'] and counts['fail'] == run['testsFailed'] and run['signal'] is None
    if run['expectedFailure']:
        assert run['exitCode'] == 1 and counts['fail'] > 0
        failures.append(counts['fail'])
    else:
        assert run['exitCode'] == 0 and counts['pass'] == 27 and counts['fail'] == 0
        assert run['testedSourceSHA256'] == mutation['sourceSHA256']
for file, digest in mutation['sourceSHA256'].items():
    assert digest == all_sources[file]['sha256']
assert failures == [15, 4, 1, 16, 3]

qualification = decode(data['replay-qualification/qualification.json'])
assert qualification['campaignID'] == CAMPAIGN and qualification['planSHA256'] == plan_sha and qualification['sourceCommit'] == HEAD
assert qualification['pass'] is True and qualification['externalModelCalls'] == 0 and qualification['credentialsRead'] is False
loopbacks = []
for control in qualification['controls']:
    mode = control['mode']; prefix = 'replay-qualification/' + mode + '/'
    result_raw = data[prefix + 'result.json']; result = decode(result_raw)
    fixture = decode(data['replay-qualification/' + mode + '-fixture-receipt.json'])
    assert sha(result_raw) == control['resultSHA256'] and data[prefix + 'plan.json'] == plan_raw
    assert result['campaignID'] == CAMPAIGN and result['sourceCommit'] == HEAD and result['planSHA256'] == plan_sha
    assert result['mode'] == 'fixture' and result['newInferenceCalls'] == 0 and result['productionActivation'] is False
    assert result['accounting'] == 'Synthetic loopback SSE counters; no provider or inference'
    assert decode(data[prefix + 'slot-ledger.json'])['rows'] == result['rows']
    assert len(result['rows']) == 32 and fixture['failures'] == []
    stop = mode in ('unknown-usage', 'duplicate-identity'); attempts = 2 if stop else 32
    assert control['requests'] == len(fixture['requests']) == attempts
    assert result['summary']['complete'] is (not stop) and result['summary']['stopped'] is stop
    assert result['gateway']['closed'] is True and result['sourceIdentityPreserved'] is True
    assert result['gateway']['totals'] == {'dispatchAttempts': attempts, 'forwardedRequests': attempts, 'rejectedRequests': 0}
    for key, value in result['gateway']['totals'].items():
        assert result['totals'][key] == value
    for index, (slot, row) in enumerate(zip(slots, result['rows'])):
        assert all(row[k] == slot[k] for k in ['id', 'ordinal', 'caseID', 'condition', 'contract', 'representation', 'trial', 'expectedInputTokens'])
        if index >= attempts:
            assert row['attempted'] is row['usageKnown'] is False and all(v is None for v in row['usage'].values())
            continue
        assert row['attempted'] is True and row['usageBoundToGateway'] is True
        gateway = prefix + 'gateway/' + f"{slot['ordinal']:02}-{slot['id']}/"
        request = data[gateway + 'request-body.bin']; response = data[gateway + 'response-body.bin']
        assert request == request_bodies[slot['id']]
        assert sha(request) == row['requestSHA256'] == row['gateway']['request']['sha256']
        assert sha(response) == row['responseSHA256'] == row['localMirrorSHA256'] == row['gateway']['response']['sha256']
        assert response == data[prefix + row['artifacts']['sse']]
        assert fixture['requests'][index] == {'ordinal': slot['ordinal'], 'slotID': slot['id'], 'requestSHA256': sha(request)}
        events = [line[6:] for line in response.decode().splitlines() if line.startswith('data: ')]
        assert len(events) == 3 and events[-1] == '[DONE]'
        first, terminal = map(decode, events[:2])
        assert first['id'] == terminal['id'] == row['responseID']
        assert terminal['choices'][0]['finish_reason'] == 'stop'
        if mode == 'unknown-usage' and index == 1:
            assert 'usage' not in terminal and row['usageKnown'] is False
        else:
            assert terminal['usage']['prompt_tokens'] == slot['expectedInputTokens']
            assert terminal['usage']['completion_tokens'] == 7 and terminal['usage']['cost'] == 0
            assert terminal['usage']['total_tokens'] == slot['expectedInputTokens'] + 7
            assert row['usage']['inputTokens'] == slot['expectedInputTokens'] and row['usage']['outputTokens'] == 7
            assert row['usage']['totalTokens'] == slot['expectedInputTokens'] + 7 and row['usageKnown'] is True
    if stop:
        assert result['totals']['completeProviderTokens'] is None
    else:
        assert result['totals']['completeProviderTokens'] == sum(input_totals.values()) + 32 * 7 == 75564
    if mode == 'duplicate-identity':
        assert result['rows'][0]['responseID'] == result['rows'][1]['responseID']
        assert result['totals']['knownUniqueProviderReceipts'] == 0 and len(result['totals']['conflictingResponseIDs']) == 1
    invalid = sum(row['attempted'] and row['finalAnswerStructurallyValid'] is False for row in result['rows'])
    assert invalid == control['structureInvalidRows'] == (1 if mode == 'invalid-final-json' else 0)
    loopbacks.append({'mode': mode, 'requests': attempts, 'rowsRetained': 32, 'complete': not stop, 'knownRows': control['knownRows'], 'structurallyInvalidRows': invalid, 'resultSHA256': sha(result_raw)})
assert len(loopbacks) == 4

receipt = {
    'schema': 'readable-ci-independent-audit-1', 'pass': None, 'status': 'static-and-artifact-checks-pass-pending-zero-dispatch-preflight',
    'archive': {'file': str(ARCHIVE), 'bytes': len(raw), 'sha256': ARCHIVE_SHA},
    'runIDFromArtifact': identity['runID'], 'jobIDProvidedByLead': '146720265457', 'artifactIDProvidedByLead': '16070978286',
    'head': HEAD, 'tree': TREE, 'base': BASE, 'baselineFilesPreserved': 4828, 'addedFiles': additions,
    'manifest': {'entriesChecked': 606, 'archiveFiles': 607, 'extraFilesExceptManifest': [], 'allSizeAndDigestsMatch': True},
    'sourceFilesCheckedAgainstCommitAndWorkspace': 170, 'benchmarkSourceFilesChecked': len(benchmark['sourceFiles']),
    'planSHA256': plan_sha, 'requestBodiesChecked': 32, 'requestPairsDerivedInPriorIndependentReview': 8,
    'priorIndependentDerivationReceipt': {'file': str(prior_path), 'sha256': sha(prior_raw)},
    'inputTotals': input_totals, 'historicalCalibration': {'matches': 32, 'mismatches': 0, 'tokens': 86928, 'predecessorInputsReproduced': 16},
    'viewsIdenticalToImmutableQualification': 168, 'packViews': {'transformed': 68, 'unchanged': 28},
    'focusedTestsFromRetainedTAP': tests, 'mutationBaselineAndRestoredPassed': 27, 'mutationFailuresFromRetainedTAP': failures,
    'loopbacksFromRetainedRequestsAndSSE': loopbacks, 'extractedDirectory': str(extracted),
    'preflight': None, 'testsReexecuted': False, 'loopbacksReexecuted': False, 'newInferenceCalls': 0, 'credentialsRead': False,
    'productionActivation': False, 'semanticAcceptance': None, 'completeWorkflowSavingsAcceptance': None,
    'limitations': ['Audit of the local artifact supplied by the lead; no separate GitHub API lookup of job/artifact service metadata.',
                    'Counters in loopbacks are synthetic and are not provider usage or semantic proof.',
                    'No live output or judgment was read. No tests, mutations, tokenizer workload or model campaign was rerun.'],
    'auditSource': {'file': __file__, 'sha256': sha(Path(__file__).read_bytes())},
}
RECEIPT.write_text(json.dumps(receipt, indent=2) + '\n')
print(json.dumps({'receipt': str(RECEIPT), 'extractedDirectory': str(extracted), 'manifestEntries': 606, 'sourcePins': 170,
                  'baselineFiles': 4828, 'requestBodies': 32, 'tests': tests, 'loopbacks': loopbacks, 'planSHA256': plan_sha}, indent=2))
