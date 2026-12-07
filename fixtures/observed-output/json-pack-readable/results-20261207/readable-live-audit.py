#!/usr/bin/env python3
"""Read-only audit of the closed readable campaign; no inference or answer grading.

Run with --archive ZIP --sha256 SHA --out NEW.json. --fixture-control selects
one of the four already retained offline controls. No network or credentials.
"""
import argparse
import collections
import hashlib
import importlib.util
import json
import re
import stat
import subprocess
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path('/workspace/scratch/b688d3c3e08f/lean-readable-qualified')
HEAD = '2be297bd9a3f798b27a12ccae068671f21a13949'
TREE = '5f45868bd9374d72347d56933ce8899a41ebee85'
BASE = '54b317de6e4137e100a25add570a3b53f364dd00'
PLAN_SHA = '2c4aca6b42abdc23ddfefbf2bf70f574d2421f301a23fab33c542cc62a8de709'
CAMPAIGN = 'JSON-PACK-20261207-readable-defaultfull-1'
CONTROL_NAMES = ['normal', 'unknown-usage', 'duplicate-identity', 'invalid-final-json']
spec = importlib.util.spec_from_file_location('independent_readable_sse', Path(__file__).with_name('readable-live-sse.py'))
sse = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sse)
sha = lambda raw: hashlib.sha256(raw).hexdigest()

def require(condition, message):
    if not condition:
        raise ValueError(message)

def doc(raw):
    return sse.strict_json(raw.decode('utf-8', 'strict'))

def checked(raw, pin):
    require(len(raw) == pin['bytes'] and sha(raw) == pin['sha256'], 'Pin mismatch: ' + pin['file'])
    return raw

def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, check=True, stdout=subprocess.PIPE).stdout

def tree(ref):
    return dict(entry.split(b'\t', 1)[::-1] for entry in git('ls-tree', '-r', '-z', ref).split(b'\0') if entry)

def load_archive(file, expected_sha):
    require(re.fullmatch('[a-f0-9]{64}', expected_sha) is not None, 'Archive SHA required')
    raw = file.read_bytes()
    require(sha(raw) == expected_sha, 'Archive identity mismatch')
    with zipfile.ZipFile(file) as archive:
        entries = archive.infolist(); names = [entry.filename for entry in entries]
        require(len(names) == len(set(names)) and len(names) <= 2000, 'Archive path inventory')
        require(sum(entry.file_size for entry in entries) <= 1024 * 1024 * 1024, 'Archive expansion bound')
        for entry in entries:
            relative = PurePosixPath(entry.filename)
            require(not relative.is_absolute() and '\\' not in entry.filename and all(p not in ('.', '..') for p in relative.parts), 'Unsafe archive path')
            require(not entry.is_dir() and stat.S_IFMT(entry.external_attr >> 16) in (0, stat.S_IFREG), 'Archive file kind')
            require(entry.file_size <= sse.LIMIT, 'Archive member bound')
        files = {name: archive.read(name) for name in names}
    manifest = doc(files['evidence-manifest.json'])
    pins = {pin['file']: pin for pin in manifest['files']}
    require(len(pins) == len(manifest['files']) and set(pins) == set(files) - {'evidence-manifest.json'}, 'Manifest closure')
    for name, pin in pins.items():
        checked(files[name], pin)
    return files, {'file': str(file), 'bytes': len(raw), 'sha256': expected_sha, 'manifestEntries': len(pins), 'archiveFiles': len(files)}

def verify_sources_and_plan(files):
    identity = doc(files['candidate-identity.json'])
    require(identity['candidateSHA'] == identity['workflowSHA'] == HEAD and identity['candidateTree'] == TREE, 'CI source identity')
    require(git('rev-parse', 'HEAD').decode().strip() == HEAD and git('rev-parse', 'HEAD^{tree}').decode().strip() == TREE, 'Audit checkout identity')
    old, current = tree(BASE), tree(HEAD)
    require(len(old) == 4828 and all(current.get(name) == blob for name, blob in old.items()), 'Baseline changed')
    require(len(current) - len(old) == 10, 'Unexpected additions')
    raw = files['replay-plan/plan.json']; plan = doc(raw)
    require(sha(raw) == PLAN_SHA and plan['sourceCommit'] == HEAD and plan['sourceTree'] == TREE, 'Frozen plan identity')
    require(plan['campaignID'] == CAMPAIGN and plan['policy']['selection'] == 'defaultFull' and plan['policy']['scope'] == 'result-only', 'Campaign policy')
    require(plan['productionActivation'] is False and plan['policy']['plannedSlots'] == 32, 'Plan scope')
    require(plan['policy']['maximumDispatchAttempts'] == 32 and plan['policy']['maximumDispatchAttemptsPerSlot'] == 1, 'Dispatch budget')
    source_pins = {pin['file']: pin for pin in plan['sourceFiles']}
    require(len(source_pins) == len(plan['sourceFiles']) == 170, 'Source closure inventory')
    for name, pin in source_pins.items():
        require((ROOT / name).resolve().is_relative_to(ROOT.resolve()), 'Source path escapes checkout')
        require(checked((ROOT / name).read_bytes(), pin) == checked(git('show', HEAD + ':' + name), pin), 'Uncommitted source')
    checked(files['replay-plan/' + plan['benchmark']['file']], plan['benchmark'])
    slots = plan['slots']; require(len(slots) == 32, 'Slot count')
    require(len({(x['caseID'], x['representation'], x['contract'], x['trial']) for x in slots}) == 32, 'Slot coverage')
    require(collections.Counter(x['condition'] for x in slots) == {'native-current': 8, 'pack-current': 8, 'native-explicit': 8, 'pack-explicit': 8}, 'Condition coverage')
    for ordinal, slot in enumerate(slots, 1):
        require(slot['ordinal'] == ordinal, 'Slot ordinal')
        checked(files['replay-plan/' + slot['request']['file']], slot['request'])
    return plan, identity

def audit_observation(files, prefix, plan, mode):
    result_name = prefix + 'result.json'
    if result_name not in files:
        return {'integrityPass': None, 'status': 'INCOMPLETE_EVIDENCE', 'campaignComplete': False,
                'plannedSlots': 32, 'dispatchAttempts': None, 'completeUsage': None,
                'evidenceGaps': ['No terminal result; missing evidence cannot establish zero dispatches or zero usage.']}
    result = doc(files[result_name]); slots = plan['slots']; rows = result['rows']
    require(result['campaignID'] == CAMPAIGN and result['sourceCommit'] == HEAD and result['planSHA256'] == PLAN_SHA, 'Result identity')
    require(result['mode'] == mode and result['productionActivation'] is False, 'Result mode/scope')
    require(files[prefix + 'plan.json'] == files['replay-plan/plan.json'], 'Retained plan copy')
    require(len(rows) == 32 and doc(files[prefix + 'slot-ledger.json'])['rows'] == rows, 'Retained row coverage/ledger')
    gateway, derived, seen_ids, gaps = result['gateway'], [], set(), []
    require(gateway.get('mode') == mode and len(gateway.get('slots', [])) == 32, 'Gateway inventory')
    encountered_unattempted = stopped = False
    for slot, row, record in zip(slots, rows, gateway['slots']):
        require(all(row[k] == slot[k] for k in ['ordinal', 'id', 'caseID', 'condition', 'contract', 'representation', 'trial', 'expectedInputTokens']), 'Row/plan identity')
        require(record['slotID'] == slot['id'] and record['ordinal'] == slot['ordinal'], 'Gateway slot identity')
        require(record['dispatchAttempts'] in (0, 1) and record['forwardedRequests'] in (0, 1) and record['forwardedRequests'] <= record['dispatchAttempts'], 'More than one attempt/slot')
        if not row['attempted']:
            encountered_unattempted = True
            require(not record['dispatchAttempts'] and not record['forwardedRequests'] and row['usageKnown'] is False and all(v is None for v in row['usage'].values()), 'Unattempted row has dispatch or usage')
            derived.append({'ordinal': slot['ordinal'], 'slotID': slot['id'], 'attempted': False, 'qualified': False, 'usageKnown': False, 'usageBoundToGateway': False, 'usage': sse.empty_usage(), 'responseID': None})
            continue
        require(not encountered_unattempted and not stopped, 'Dispatch after STOP or a skipped position')
        require(row['gateway'] == record, 'Row/final gateway receipt differs')
        directory = prefix + f"gateway/{slot['ordinal']:02}-{slot['id']}/"
        if record['dispatchAttempts']:
            request = files[directory + 'request-body.bin']
            require(request == files['replay-plan/' + slot['request']['file']], 'Dispatched body differs from frozen plan')
            require(len(request) == record['request']['bytes'] and sha(request) == record['request']['sha256'] == row['requestSHA256'] == slot['request']['sha256'], 'Request SHA/length binding')
        response = record.get('response') or {}; primary_name = directory + 'response-body.bin'
        artifacts = row.get('artifacts') or {}; bound = primary_name in files
        raw = files.get(primary_name, files.get(prefix + artifacts.get('sse', ''), b''))
        if bound:
            require(len(raw) == response['bytes'] and sha(raw) == response['sha256'], 'Primary upstream capture mismatch')
        else:
            gaps.append('Primary capture unavailable for slot ' + str(slot['ordinal']))
        reading = sse.analyze(raw)
        require(row['usageBoundToGateway'] is bound, 'Gateway accounting binding flag')
        if artifacts:
            require(files[prefix + artifacts['sse']] == raw, 'Retained SSE differs from analyzed primary capture')
            analysis = doc(files[prefix + artifacts['analysis']])
            for key in ['qualified', 'responseID', 'responseModel', 'responseProvider', 'finishReason', 'usageKnown', 'usage']:
                require(analysis[key] == reading[key], 'Independent SSE/analysis disagreement: ' + key)
            answer = files[prefix + artifacts['text']]
            require(sha(answer) == reading['answerSHA256'] and len(answer) == reading['answerBytes'], 'Answer byte binding')
            require(sha(sse.js_utf8(analysis['text'])) == reading['answerSHA256'], 'Analysis text byte binding')
            mirror = files[prefix + artifacts['mirror']] if 'mirror' in artifacts else raw
            require(sha(mirror) == row['localMirrorSHA256'], 'Mirror byte binding')
        else:
            mirror = b''; gaps.append('No retained parser receipt for slot ' + str(slot['ordinal']))
        for key in ['responseID', 'responseModel', 'responseProvider', 'finishReason', 'usageKnown', 'usage']:
            require(row.get(key) == reading[key], 'Independent SSE/row disagreement: ' + key)
        transport = (bound and all(record.get(key) is True for key in ['closed', 'requestBodyComplete', 'upstreamComplete', 'upstreamTransportClosed']) and
                     record['dispatchAttempts'] == record['forwardedRequests'] == 1 and record['rejectedRequests'] == 0 and not record['violations'] and
                     response.get('statusCode') == 200 and re.match(r'^text/event-stream(?:;|$)', response.get('contentType', ''), re.I) is not None and
                     response.get('complete') is True and response.get('rawByteExact') is True and response.get('credentialRedacted') is False and
                     len(mirror) == response['bytes'] and sha(mirror) == response['sha256'])
        duplicate = reading['responseID'] is not None and reading['responseID'] in seen_ids
        if reading['responseID'] is not None:
            seen_ids.add(reading['responseID'])
        qualified = bool(reading['qualified'] and transport and not duplicate and reading['usage']['inputTokens'] == slot['expectedInputTokens'])
        require(row['qualified'] is qualified, 'Independent slot qualification disagrees')
        stopped = not qualified
        derived.append({'ordinal': slot['ordinal'], 'slotID': slot['id'], 'condition': slot['condition'], 'representation': slot['representation'],
                        'attempted': True, **reading, 'qualified': qualified, 'usageBoundToGateway': bound,
                        'transportQualified': bool(transport), 'duplicateResponseID': duplicate,
                        'responseBytes': len(raw), 'responseSHA256': sha(raw), 'localMirrorSHA256': sha(mirror),
                        'requestSHA256': slot['request']['sha256'], 'httpStatus': response.get('statusCode'),
                        'startedAt': row.get('startedAt'), 'finishedAt': row.get('finishedAt')})
    counts = {key: sum(record[key] for record in gateway['slots']) for key in ['dispatchAttempts', 'forwardedRequests', 'rejectedRequests']}
    require(counts == gateway['totals'] and all(result['totals'][k] == v for k, v in counts.items()), 'Global dispatch totals')
    require(counts['dispatchAttempts'] <= 32, 'Global dispatch cap')
    journal = [doc(line) for line in files[prefix + 'gateway/gateway-events.ndjson'].splitlines() if line]
    require([event['sequence'] for event in journal] == list(range(len(journal))), 'Gateway journal sequence')
    intents = [event for event in journal if event['kind'] == 'dispatch_intent']
    require(len(intents) == counts['dispatchAttempts'] and len({event['slotID'] for event in intents}) == len(intents), 'Journal dispatch cardinality')
    require({event['slotID'] for event in intents} == {r['slotID'] for r in gateway['slots'] if r['dispatchAttempts']}, 'Journal/slot dispatch binding')
    request_paths = [name for name in files if name.startswith(prefix + 'gateway/') and name.endswith('/request-body.bin')]
    require(len(request_paths) == counts['dispatchAttempts'], 'Unexpected retained dispatch capture')
    known, conflicts = {}, set()
    for row in derived:
        if row['usageKnown'] and row['usageBoundToGateway'] and row['responseID']:
            if row['responseID'] in known and known[row['responseID']] != row['usage']:
                conflicts.add(row['responseID'])
            known.setdefault(row['responseID'], row['usage'])
    for response_id in conflicts:
        known.pop(response_id)
    subtotal = {key: sum(usage[key] for usage in known.values()) for key in ['inputTokens', 'outputTokens', 'totalTokens', 'reportedCost']}
    require(result['totals']['knownUniqueProviderUsage'] == subtotal and result['totals']['knownUniqueProviderReceipts'] == len(known), 'Known unique subtotal')
    require(set(result['totals']['conflictingResponseIDs']) == conflicts, 'Conflicting identity accounting')
    require(result['totals']['qualifiedSlots'] == sum(row['qualified'] for row in derived), 'Qualified slot total')
    require(result['totals']['knownUsageWithoutStableResponseID'] == sum(row['usageKnown'] and not row['responseID'] for row in derived), 'Unidentified usage count')
    require(result['totals']['knownUsageWithoutGatewayBinding'] == sum(row['usageKnown'] and not row['usageBoundToGateway'] for row in derived), 'Unbound usage count')
    complete = bool(not gaps and result['sourceIdentityPreserved'] and gateway['closed'] and not gateway['stopped'] and
                    not gateway.get('storageFailed') and not gateway.get('violations') and all(row['qualified'] for row in derived))
    require(result['summary']['complete'] is complete and result['summary']['stopped'] is (not complete), 'Reported campaign completeness')
    require(result['totals']['completeProviderTokens'] == (subtotal['totalTokens'] if complete else None), 'Complete usage must remain null when incomplete')
    contracts = {}
    for contract in ['current', 'explicit']:
        arms = {}
        for representation in ['native', 'pack']:
            arm = [row for row, slot in zip(derived, slots) if slot['contract'] == contract and slot['representation'] == representation]
            require(len(arm) == 8, 'Fresh denominator coverage')
            arms[representation] = {'slots': 8, 'complete': complete, **{key: sum(row['usage'][key] for row in arm) if complete else None for key in ['inputTokens', 'outputTokens', 'totalTokens']}}
            require(arms[representation] == result['summary']['contracts'][contract][representation], 'Fresh Native/Pack totals')
        reduction = 100 * (arms['native']['totalTokens'] - arms['pack']['totalTokens']) / arms['native']['totalTokens'] if complete else None
        recorded = result['summary']['contracts'][contract]
        require(recorded['observedCompleteReductionPercent'] == reduction, 'Reduction uses wrong denominator')
        require(all(recorded[key] is None for key in ['semanticAcceptance', 'completeMinimumAchieved', 'completeTargetAchieved']), 'Accounting promoted semantic acceptance')
        contracts[contract] = {**arms, 'reportedCompleteReductionPercent': reduction, 'semanticAcceptance': None}
    terminal = doc(files[prefix + 'terminal.json'])
    require(all(terminal[key] == value for key, value in result['summary'].items()) and terminal['totals'] == result['totals'], 'Terminal/result consistency')
    require(terminal['campaignID'] == CAMPAIGN and terminal['mode'] == mode and terminal['gatewayClosed'] == gateway['closed'], 'Terminal identity')
    return {'integrityPass': None if gaps else True, 'status': ('OBSERVED_INCOMPLETE_EVIDENCE' if gaps else 'PASS_COMPLETE' if complete else 'PASS_OBSERVED_STOP'),
            'campaignComplete': complete, 'plannedSlots': 32, 'rowsRetained': len(rows), 'attemptedRows': sum(r['attempted'] for r in rows),
            'unattemptedRows': sum(not r['attempted'] for r in rows), 'qualifiedRows': sum(r['qualified'] for r in derived), **counts,
            'knownUniqueReportedReceipts': len(known), 'knownUniqueReportedSubtotal': subtotal,
            'subtotalIsEmptySetNotProofOfZeroConsumption': len(known) == 0,
            'observedCompleteUsage': subtotal if complete else None, 'observedCompleteCost': subtotal['reportedCost'] if complete else None,
            'conflictingResponseIDs': sorted(conflicts), 'contracts': contracts, 'rows': derived,
            'accountingSource': 'synthetic loopback' if mode == 'fixture' else 'provider-reported captured SSE; independent billing unknown',
            'remoteRequestCount': None, 'independentBilling': None, 'semanticAcceptance': None,
            'stopReasonRecorded': result['summary']['stopReason'], 'startedAt': terminal['startedAt'], 'finishedAt': terminal['finishedAt'],
            'evidenceGaps': gaps, 'resultSHA256': sha(files[result_name])}

def audit_archive(file, expected_sha, fixture_control=None):
    files, archive = load_archive(file, expected_sha)
    plan, identity = verify_sources_and_plan(files)
    mode = 'fixture' if fixture_control else 'live'
    if mode == 'live':
        require(identity['liveRequested'] is True and identity['event'] == 'push' and identity['runAttempt'] == '1' and
                identity['ref'] == 'refs/heads/codex/lean-json-pack-readable-live-20261207', 'Live event scope')
    prefix = f'replay-qualification/{fixture_control}/' if fixture_control else 'replay-live/'
    result = audit_observation(files, prefix, plan, mode)
    if mode == 'fixture':
        result['status'] = 'FIXTURE_' + result['status']
    return {'schema': 'readable-independent-live-accounting-audit-1', 'archive': archive, 'sourceCommit': HEAD, 'sourceTree': TREE,
            'baselineFilesPreserved': 4828, 'sourceFilesVerified': 170, 'planSHA256': PLAN_SHA, 'runIDFromArtifact': identity['runID'],
            'mode': mode, 'productionActivation': False, **result, 'answerSemanticsAssessed': False,
            'newInferenceCallsByAuditor': 0, 'credentialsReadByAuditor': False,
            'auditorSources': [{'file': str(p), 'sha256': sha(p.read_bytes())} for p in [Path(__file__), Path(sse.__file__)]],
            'limitations': ['The audit reads pinned retained evidence, not provider-internal request counts or independent billing.',
                            'Answer text is hashed for byte binding only; no semantic quality is inferred.',
                            'An empty known-receipt subtotal never establishes zero usage or zero actual cost.']}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', required=True, type=Path)
    parser.add_argument('--sha256', required=True)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--fixture-control', choices=CONTROL_NAMES)
    args = parser.parse_args()
    report = audit_archive(args.archive, args.sha256, args.fixture_control)
    with args.out.open('x') as stream:
        json.dump(report, stream, indent=2); stream.write('\n')
    print(json.dumps({key: report.get(key) for key in ['status', 'integrityPass', 'campaignComplete', 'attemptedRows', 'dispatchAttempts', 'qualifiedRows', 'knownUniqueReportedReceipts', 'observedCompleteUsage']}))

if __name__ == '__main__':
    main()
