#!/usr/bin/env python3
"""Offline P13 descriptive accounting; original reports and semantic grades stay separate."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path

CAMPAIGN = 'P13-20261206-contract-replication-1'
EXECUTION = '42484dabc7c7411603714bc763e97bf464e21bbf'
QUALIFIED = '37e636076609d6274d9b4edcfa7e4b56fd7197af'
REPORT_SHA = 'ef9aedac1c3dfc1ad96b294712f17458927c7612dde5e6d9980e410cbde71d39'
MANIFEST_SHA = '69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5'
CONDITIONS = ('native-current', 'lean-current', 'native-explicit', 'lean-explicit')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode()


def main():
    parser = argparse.ArgumentParser()
    for name in ('run', 'bundle', 'out'):
        parser.add_argument('--' + name, required=True)
    args = parser.parse_args()
    run, bundle, out = [Path(value).absolute() for value in (args.run, args.bundle, args.out)]
    assert not out.exists() and not out.is_relative_to(run) and not out.is_relative_to(bundle)
    original_report = (run / 'report.json').read_bytes()
    manifest_bytes = (run / 'manifest.json').read_bytes()
    assert sha(original_report) == REPORT_SHA and sha(manifest_bytes) == MANIFEST_SHA
    assert manifest_bytes == (bundle / 'manifest.json').read_bytes()
    report, manifest = json.loads(original_report), json.loads(manifest_bytes)
    assert report['campaignID'] == CAMPAIGN and report['campaignProtocol'] == 13 and report['protocol'] == 11
    assert report['sourceIdentity']['executionFreezeCommit'] == EXECUTION
    assert report['sourceIdentity']['qualificationSourceCommit'] == QUALIFIED
    assert report['qualificationComplete'] is True and report['failure'] is None
    assert report['failures'] == report['signals'] == []
    assert len(manifest['workflows']) == 32 and len(manifest['cases']) == 4
    gateway = json.loads((run / 'gateway-final.json').read_bytes())
    assert gateway == report['gateway'] and gateway['mode'] == 'live'
    assert gateway['closed'] and not gateway['stopped'] and not gateway['storageFailed']
    assert gateway['violations'] == []
    slots, identities = [], set()
    for ordinal, (workflow, lease) in enumerate(zip(manifest['workflows'], gateway['slots']), 1):
        wid = workflow['id']
        raw = (run / wid / 'result.json').read_bytes()
        row = json.loads(raw)
        assert row['id'] == lease['slotID'] == wid and lease['ordinal'] == ordinal
        assert row['attempted'] and row['observationComplete'] and row['finalAnswerValid']
        assert row['structuralSuccess'] and not row['observationProblems']
        assert row['observedModelCalls'] == 1 and row['nativeRetries'] == 0 and len(row['attempts']) == 1
        attempt = row['attempts'][0]
        identity = (attempt['traceId'], attempt['spanId'])
        assert identity not in identities
        identities.add(identity)
        usage = attempt['usage']
        assert usage['inputTokens'] + usage['outputTokens'] == usage['primaryTokens'] == row['usage']['primaryTokens']
        assert attempt['responseModel'] == 'nvidia/nemotron-3-ultra-550b-a55b:free'
        assert attempt['responseProvider'] == 'Nvidia' and attempt['reportedCost'] == 0
        assert lease['dispatchAttempts'] == lease['forwardedRequests'] == 1 and lease['rejectedRequests'] == 0
        assert lease['upstreamComplete'] and lease['response']['statusCode'] == 200
        answer = row['answer'].encode()
        assert answer
        slots.append({
            'ordinal': ordinal, 'workflowID': wid, 'caseID': workflow['case'],
            'condition': workflow['condition'], 'trial': workflow['trial'],
            'resultFile': 'live/' + wid + '/result.json', 'resultSHA256': sha(raw),
            'attempted': True, 'observationQualified': True, 'structurallySuccessful': True,
            'finalAnswerStructurallyValid': True, 'answerBytes': len(answer), 'answerSHA256': sha(answer),
            'observedSDKCalls': 1, 'nativeRetries': 0, 'traceID': identity[0], 'spanID': identity[1],
            'responseID': attempt['responseID'], 'responseModel': attempt['responseModel'],
            'responseProvider': attempt['responseProvider'], 'reportedCost': attempt['reportedCost'],
            'inputTokens': usage['inputTokens'], 'outputTokens': usage['outputTokens'],
            'primaryTokens': usage['primaryTokens'],
            'gatewayDispatchAttempts': 1, 'gatewayForwardedRequests': 1,
            'gatewayRequestSHA256': lease['request']['sha256'],
            'gatewayResponseSHA256': lease['response']['sha256'],
            'remoteInternalRequestCount': None, 'independentBilledCost': None,
            'elapsedMillisecondsIncludingObservationAndCleanup': row['elapsedMilliseconds'],
            'semanticJudgments': 'Separate independently sealed grading; not inferred from structural validity.'})
    assert len(slots) == len(identities) == 32

    def totals(selected):
        return {'slots': len(selected), **{k: sum(row[k] for row in selected)
            for k in ('inputTokens', 'outputTokens', 'primaryTokens', 'reportedCost')}}

    condition = {c: totals([row for row in slots if row['condition'] == c]) for c in CONDITIONS}
    for c, value in condition.items():
        assert value['slots'] == 8
        for key, original in (('inputTokens', 'inputTotals'), ('outputTokens', 'outputTotals'), ('primaryTokens', 'primaryTotals')):
            assert value[key] == report[original][c]
    full = totals(slots)
    assert full['primaryTokens'] == report['primaryTokens'] == report['knownPhysicalSubtotal']
    assert full['inputTokens'] == report['knownInputTokenSubtotal']
    assert full['outputTokens'] == report['knownOutputTokenSubtotal']
    comparisons = {}
    for contract in ('current', 'explicit'):
        native, lean = condition['native-' + contract], condition['lean-' + contract]
        savings = native['primaryTokens'] - lean['primaryTokens']
        reduction = savings / native['primaryTokens']
        assert abs(reduction - report['reductionLeanVsNative'][contract]) < 1e-12
        comparisons[contract] = {'nativePrimaryTokens': native['primaryTokens'], 'leanPrimaryTokens': lean['primaryTokens'],
            'tokensSaved': savings, 'fractionalReduction': reduction,
            'completeTokenReductionAtLeast20Percent': reduction >= 0.20,
            'semanticDecision': None, 'singletonIncluded': True}
    by_case = []
    for case in manifest['cases']:
        for contract in ('current', 'explicit'):
            native = totals([r for r in slots if r['caseID'] == case['id'] and r['condition'] == 'native-' + contract])
            lean = totals([r for r in slots if r['caseID'] == case['id'] and r['condition'] == 'lean-' + contract])
            assert native['slots'] == lean['slots'] == 2
            by_case.append({'caseID': case['id'], 'contract': contract, 'native': native, 'lean': lean,
                'tokensSaved': native['primaryTokens'] - lean['primaryTokens'],
                'fractionalReduction': 1 - lean['primaryTokens'] / native['primaryTokens']})
    ledger = {'schema': 'contract-p13-terminal-slot-ledger-1', 'campaignID': CAMPAIGN,
        'executionCommit': EXECUTION, 'originalReportSHA256': REPORT_SHA, 'plannedSlots': 32, 'slots': slots}
    ledger_bytes = encoded(ledger)
    accounting = {'schema': 'contract-p13-terminal-accounting-1', 'campaignID': CAMPAIGN,
        'recordedAt': datetime.now(timezone.utc).isoformat(), 'executionCommit': EXECUTION,
        'qualificationCommit': QUALIFIED, 'manifestSHA256': MANIFEST_SHA, 'originalReportSHA256': REPORT_SHA,
        'slotLedgerSHA256': sha(ledger_bytes), 'completeSDKObservationForAllPlannedSlots': True,
        'plannedSlots': 32, 'nativeWorkflowsAttempted': 32, 'recordedFinalAnswers': 32,
        'qualifiedObservations': 32, 'observedSDKCalls': 32, 'nativeRetries': 0,
        'uniqueSDKAttemptIdentities': len(identities), 'completeSDKUsage': full,
        'transport': {'gatewayDispatchAttempts': 32, 'gatewayForwardedRequests': 32,
            'gatewayRejectedRequests': 0, 'completeHTTP200Responses': 32, 'gatewayViolationCount': 0,
            'providerInternalRequestCount': None, 'independentBilledCost': None,
            'gatewayUsageUnknownFlag': gateway['usageUnknown']},
        'reportedCostMeaning': '32 SDK/provider-metadata observations report zero cost; this is not an independent billing receipt.',
        'condition': condition, 'withinContractComparisons': comparisons, 'byCaseWithinContract': by_case,
        'trialTotals': {str(t): {c: totals([r for r in slots if r['condition'] == c and r['trial'] == t]) for c in CONDITIONS} for t in (1, 2)},
        'contractTokenDifference': report['contractTokenDifference'],
        'semanticQualityAndPromotionDecision': None,
        'qualificationControlsExcluded': True,
        'priorCampaigns': {'P11': 'terminal STOP; usage unknown, unchanged', 'P12': 'terminal STOP; usage unknown, unchanged', 'combinedP11P12P13Usage': None},
        'limitations': ['Four previously inspected controlled cases, not a holdout or production sample.',
            'Repeated trials and criteria are dependent;32 positions do not constitute32 independent cases.',
            'Complete SDK token observation includes input systems, delivered evidence and full final answers; inclusive token details are not added twice.',
            'Gateway counts describe local outbound transport. Internal provider work and independent billing remain unobserved.',
            'Token reduction alone does not establish preservation or semantic correctness.']}
    out.mkdir()
    (out / 'terminal-report.json').write_bytes(original_report)
    (out / 'terminal-report.sha256').write_text(REPORT_SHA + '\n')
    (out / 'slot-ledger.json').write_bytes(ledger_bytes)
    (out / 'accounting.json').write_bytes(encoded(accounting))
    print(json.dumps({'out': str(out), 'slots': len(slots), 'totals': full, 'comparisons': comparisons,
        'files': [{'file': f.name, 'bytes': f.stat().st_size, 'sha256': sha(f.read_bytes())} for f in sorted(out.iterdir())]}, indent=2))


if __name__ == '__main__':
    main()
