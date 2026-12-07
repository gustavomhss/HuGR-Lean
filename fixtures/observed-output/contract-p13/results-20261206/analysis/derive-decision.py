#!/usr/bin/env python3
"""Apply the prospectively recorded P13 use gate to sealed results, offline."""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys

root = Path(sys.argv[1]).resolve()
assert not (root / 'decision.json').exists()


def read(name):
    return json.loads((root / name).read_bytes())


def sha(name):
    return hashlib.sha256((root / name).read_bytes()).hexdigest()


def save(name, value):
    with (root / name).open('x') as f:
        f.write(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


accounting = read('accounting.json')
reconciled = read('grading/reconciliation.json')
mapping = read('grading-packet/private/mapping.json')
packet = read('grading-packet/reviewer/packet.json')
verification = read('verification/terminal-offline.json')
audit = read('verification/house-terminal-audit.json')
assert reconciled['status'] == 'reconciled'
assert reconciled['packetSHA256'] == sha('grading-packet/reviewer/packet.json')
assert reconciled['mappingSHA256'] == sha('grading-packet/private/mapping.json')
assert reconciled['terminalReportSHA256'] == sha('terminal-report.json')
assert reconciled['resolutionsSHA256'] == sha('grading/resolutions.json')
assert accounting['originalReportSHA256'] == audit['reportSHA256'] == sha('terminal-report.json')
assert verification['evidenceVerified'] and verification['qualificationComplete']
assert audit['decision'] == 'raw evidence and complete accounting verified'
assert audit['totals']['primaryTokens'] == accounting['completeSDKUsage']['primaryTokens']
assert len(reconciled['items']) == len(mapping['items']) == len(packet['items']) == 32
meta = {item['review_id']: item for item in mapping['items']}
conditions = ('native-current', 'lean-current', 'native-explicit', 'lean-explicit')
reviews = {}
for label, directory in (('House', 'house'), ('Lamport', 'lamport')):
    seal = read('grading/' + directory + '/seal.json')
    assert sha('grading/' + directory + '/seal.json') == reconciled['independentSealSHA256'][label]
    assert sha('grading/' + directory + '/judgments.json') == seal['judgments_sha256'] == reconciled['independentJudgmentSHA256'][label]
    review = read('grading/' + directory + '/judgments.json')
    assert review['status'] == 'complete' and len(review['items']) == 32
    reviews[label] = review


def gates(stats):
    result = {}
    for contract in ('current', 'explicit'):
        native, lean = stats['native-' + contract], stats['lean-' + contract]
        checks = {
            'preservationAndFrozenEvidenceVerified': True,
            'allPlannedObservationsQualified': True,
            'everyLeanCriticalCriterionCorrectInBothTrials': lean['criticalCorrect'] == lean['criticalPlanned'] == 50,
            'leanWholeAnswersNoWorseThanComparableNative': lean['wholeCorrect'] >= native['wholeCorrect'],
            'completeTokenReductionAtLeast20Percent': accounting['withinContractComparisons'][contract]['fractionalReduction'] >= 0.20}
        result[contract] = {'checks': checks, 'allChecksPass': all(checks.values()),
            'decision': 'qualified for bounded proposed use' if all(checks.values()) else 'HOLD',
            'nativeCriticalCorrect': native['criticalCorrect'], 'leanCriticalCorrect': lean['criticalCorrect'],
            'criticalPlannedEach': 50, 'nativeWholeAnswersCorrect': native['wholeCorrect'],
            'leanWholeAnswersCorrect': lean['wholeCorrect'], 'finalAnswersEach': 8,
            'completeTokenReduction': accounting['withinContractComparisons'][contract]['fractionalReduction'],
            'blockingChecks': [k for k,v in checks.items() if not v]}
    return result


stats = {}
for c in conditions:
    values = [i for i in reconciled['items'] if i['condition'] == c]
    assert len(values) == 8 and all(i['answerAvailable'] and i['observationQualified'] for i in values)
    stats[c] = {'plannedAnswers': 8, 'availableAnswers': 8, 'qualifiedObservations': 8,
        'criticalCorrect': sum(k['correct'] is True for i in values for k in i['critical']),
        'criticalPlanned': sum(len(i['critical']) for i in values),
        'answersWithAllCriticalCorrect': sum(all(k['correct'] for k in i['critical']) for i in values),
        'wholeCorrect': sum(i['wholeAnswerCorrect'] is True for i in values),
        'qualifiedTaskCredits': sum(i['qualifiedTaskCompletionCredit'] is True for i in values),
        'publicContractCompliantByReviewer': reconciled['condition'][c]['contractCompliantByReviewer']}
    assert stats[c]['criticalCorrect'] == reconciled['condition'][c]['criticalCorrectInAvailableAnswers']
    assert stats[c]['wholeCorrect'] == reconciled['condition'][c]['wholeAnswersCorrectInAvailableAnswers']
    assert stats[c]['qualifiedTaskCredits'] == stats[c]['wholeCorrect']
review_sensitivity = {}
for label, review in reviews.items():
    own = {}
    for c in conditions:
        values = [i for i in review['items'] if meta[i['review_id']]['condition'] == c]
        own[c] = {'criticalCorrect': sum(k['correct'] is True for i in values for k in i['critical_items']),
            'criticalPlanned': sum(len(i['critical_items']) for i in values),
            'wholeCorrect': sum(i['whole_answer_correct'] is True for i in values),
            'contractCompliant': sum(i['contract_compliance']['satisfied'] is True for i in values)}
    review_sensitivity[label] = {'condition': own, 'useGates': gates(own)}
adjudicated_gates = gates(stats)
assert all(v['decision'] == 'HOLD' for v in adjudicated_gates.values())
assert all(v['decision'] == 'HOLD' for r in review_sensitivity.values() for v in r['useGates'].values())
grouping_alternative = json.loads(json.dumps(stats))
assert meta['R09']['condition'] == 'lean-current'
grouping_alternative['lean-current']['criticalCorrect'] += 1
grouping_alternative['lean-current']['answersWithAllCriticalCorrect'] += 1
alternative_gates = gates(grouping_alternative)
assert alternative_gates['current']['decision'] == 'HOLD'
sensitivity = {'schema': 'contract-p13-semantic-decision-sensitivity-1',
    'originalIndependentJudgmentsUnchanged': True, 'originalReviewerResults': review_sensitivity,
    'adjudicatedCondition': stats, 'adjudicatedUseGates': adjudicated_gates,
    'alternativeCreditingR09GroupingWithOtherAdjudicationsFixed': {
        'reason': 'House treats the two correctly labeled revision7/released fragments as their semantic union. This alternative credits that disputed common criterion without erasing the whole-answer failures both reviewers recorded.',
        'useGates': alternative_gates},
    'dispositionStableAcrossTheseReportedReadings': True,
    'limitation': 'This is a transparent sensitivity check for the actual independent reviews and the specified grouping dispute, not an exhaustive proof over every conceivable interpretation.'}
save('grading/sensitivity.json', sensitivity)
failures = [{'reviewID': i['review_id'], 'workflowID': i['workflow_id'], 'condition': i['condition'],
    'trial': i['trial'], 'failedCriteria': [k for k in i['critical'] if k['correct'] is not True]}
    for i in reconciled['items'] if not all(k['correct'] for k in i['critical'])]
critical_total = sum(s['criticalCorrect'] for s in stats.values())
whole_total = sum(s['wholeCorrect'] for s in stats.values())
all_critical_answers = sum(s['answersWithAllCriticalCorrect'] for s in stats.values())
decision = {'schema': 'contract-p13-terminal-decision-1', 'campaignID': accounting['campaignID'],
    'recordedAt': datetime.now(timezone.utc).isoformat(), 'executionCommit': accounting['executionCommit'],
    'executionDisposition': 'COMPLETED', 'useDisposition': 'HOLD',
    'reason': 'Both Lean conditions save at least20% complete tokens, but neither passes all common critical criteria in both repetitions and both have fewer wholly correct answers than their comparable Native baseline.',
    'observationComplete': True, 'originalExecutionReportUnmodified': True,
    'originalReportSHA256': sha('terminal-report.json'), 'reconciliationSHA256': sha('grading/reconciliation.json'),
    'resolutionsSHA256': sha('grading/resolutions.json'), 'sensitivitySHA256': sha('grading/sensitivity.json'),
    'accountingSHA256': sha('accounting.json'), 'independentRawAuditSHA256': sha('verification/house-terminal-audit.json'),
    'condition': stats, 'useGates': adjudicated_gates, 'criticalFailures': failures,
    'aggregateDescriptiveCounts': {'answers': 32, 'criticalCorrect': critical_total, 'criticalPlanned': 200,
        'answersWithAllCriticalCorrect': all_critical_answers, 'wholeAnswersCorrect': whole_total,
        'qualifiedTaskCredits': whole_total, 'allCriticalCorrectButNotWholeCorrect': all_critical_answers - whole_total},
    'independentAgreementBeforeAdjudication': reconciled['agreementBeforeReconciliation'],
    'booleanDisagreementsAdjudicated': len(reconciled['disagreements']),
    'contractDiagnosticsNotCollapsedAcrossReviewers': True,
    'descriptiveContractEffects': {
        representation: {'criticalCorrectChange': stats[representation+'-explicit']['criticalCorrect'] - stats[representation+'-current']['criticalCorrect'],
            'criticalDenominatorEach': 50, 'wholeAnswerCorrectChange': stats[representation+'-explicit']['wholeCorrect'] - stats[representation+'-current']['wholeCorrect'],
            'answerDenominatorEach': 8, 'completeTokenChange': accounting['contractTokenDifference'][representation]}
        for representation in ('native','lean')},
    'interaction': {'wholeAnswerCorrectCountDifferenceOfDifferences': (stats['lean-explicit']['wholeCorrect']-stats['lean-current']['wholeCorrect'])-(stats['native-explicit']['wholeCorrect']-stats['native-current']['wholeCorrect']),
        'criticalCorrectCountDifferenceOfDifferences': (stats['lean-explicit']['criticalCorrect']-stats['lean-current']['criticalCorrect'])-(stats['native-explicit']['criticalCorrect']-stats['native-current']['criticalCorrect']),
        'completeTokenDifferenceOfDifferences': accounting['contractTokenDifference']['interaction'], 'interpretation': 'Descriptive only; no population-level interaction estimate or controlled-randomness inference.'},
    'reportedReadingsAllRemainHOLD': True, 'defaultKafkaActivation': False,
    'productionSourceUnchanged': True, 'npmReleaseOrTag': False,
    'priorCampaigns': accounting['priorCampaigns'],
    'campaignContinuation': {'operatorRetry': False, 'answerRepair': False, 'replacement': False, 'resume': False, 'newModelCampaignIncluded': False},
    'limits': ['Four previously inspected controlled cases, not a holdout or production sample.',
        'Semantic hints in payloads and dependent criteria/repetitions limit generalization.',
        'Administrative blinding only; representations/contracts can reveal treatment.',
        'Task credit, public-contract compliance, semantic correctness and observation qualification remain distinct.',
        'Reported monetary cost zero does not establish independent billing; provider-internal request count remains unknown.']}
save('decision.json', decision)
print(json.dumps({'disposition': decision['useDisposition'], 'condition': stats, 'useGates': adjudicated_gates,
    'aggregate': decision['aggregateDescriptiveCounts'], 'decisionSHA256': sha('decision.json'),
    'sensitivitySHA256': sha('grading/sensitivity.json')}, indent=2))
