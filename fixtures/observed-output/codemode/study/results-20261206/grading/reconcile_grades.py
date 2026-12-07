"""Reproduce the sealed judgment reconciliation; never calls a model."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent
sha = lambda data: hashlib.sha256(data).hexdigest()
read = lambda file: json.loads((ROOT / file).read_text())
packet_bytes = (ROOT / 'packets/reviewer/packet.json').read_bytes()
assert sha(packet_bytes) == 'ada96765fb5826c4b9362378de6131d677fd2021d466a73974b1ad6b6ccd6335'
packet = json.loads(packet_bytes)
items = {x['review_id']: x for x in packet['items']}
mapping = {x['review_id']: x for x in read('packets/private/mapping.json')['items']}
expected = {
    'house': '29ca82979a96acaaae34fdc78e41ac45ae4a74fdcb2ef8de9cfb905c22dfa1a4',
    'lamport': '5384faa03c96525e84da94ce6fd6282353eeb44d312a4620c75b5d9d6ef9019d',
}
reviews = {}
for reviewer, digest in expected.items():
    data = (ROOT / 'sealed' / (reviewer + '.json')).read_bytes()
    assert sha(data) == digest
    review = json.loads(data)
    assert review['packet_sha256'] == sha(packet_bytes)
    reviews[reviewer] = {x['review_id']: x for x in review['items']}
    assert set(reviews[reviewer]) == set(items)

resolutions = []
resolved = []
condition = {name: {
    'plannedFinalSlots': 8, 'availableRawFinalAnswers': 0, 'unobservedFinalSlots': 0,
    'observationQualifiedFinalAnswers': 0, 'unqualifiedButRecordedFinalAnswers': 0,
    'criticalCorrectInAvailableAnswers': 0, 'criticalCriteriaInAvailableAnswers': 0,
    'criticalCorrectInQualifiedFinals': 0, 'criticalCriteriaInQualifiedFinals': 0,
    'wholeAnswersCorrectInAvailableAnswers': 0, 'qualifiedSuccessfulTaskCredits': 0,
    'fullMatrixCorrectness': None,
} for name in ['native', 'lean', 'codemode']}
agreement = {'availableAnswers': 0, 'criticalCriteria': 0,
             'criticalCorrectnessAgreements': 0, 'wholeAnswerAgreements': 0}
for rid, item in items.items():
    h, l = reviews['house'][rid], reviews['lamport'][rid]
    assert h['whole_answer_correct'] == l['whole_answer_correct']
    meta = mapping[rid]
    available = isinstance(item['final_answer']['raw_text'], str) and bool(item['final_answer']['raw_text'])
    qualified = item['final_structural_availability']['observationComplete'] is True
    criteria = []
    for a, b in zip(h['critical_items'], l['critical_items']):
        assert a['criterion_id'] == b['criterion_id'] and a['criterion'] == b['criterion']
        assert a['answered'] == b['answered']
        if a['correct'] != b['correct']:
            assert rid in ['R11', 'R18'] and a['criterion_id'] == 'K03'
            assert a['correct'] is False and b['correct'] is True
            resolutions.append({
                'review_id': rid, 'workflow_id': meta['workflow_id'], 'criterion_id': 'K03',
                'criterion': a['criterion'], 'house': False, 'lamport': True,
                'resolved_correct': False, 'adjudicator': 'root',
                'rationale': 'The frozen criterion expressly requires the earlier partition header string "0". '
                             'The answer places numeric 0 inside provenance_headers.earlier_source.partition '
                             'and does not identify the required header string. The numeric coordinate is '
                             'right; the explicitly requested header type is omitted. Apply this exact '
                             'criterion symmetrically to native and Lean without changing either original judgment.',
                'sensitivity': 'Accepting a normalized numeric coordinate would add one correct criterion '
                               'to this condition. It changes no whole-answer verdict or task-completion credit.',
            })
        criteria.append({'criterion_id': a['criterion_id'], 'answered': a['answered'],
                         'correct': a['correct'], 'criterion': a['criterion']})
        if available:
            agreement['criticalCriteria'] += 1
            agreement['criticalCorrectnessAgreements'] += a['correct'] == b['correct']
    correct = sum(x['correct'] is True for x in criteria)
    if available:
        assert all(isinstance(x['correct'], bool) for x in criteria)
        agreement['availableAnswers'] += 1
        agreement['wholeAnswerAgreements'] += 1
    else:
        assert h['whole_answer_correct'] is None and all(x['correct'] is None for x in criteria)
    task_credit = bool(available and qualified and meta['workflow_observation_complete'] is True
                       and meta['strategy_success'] is True and h['whole_answer_correct'] is True
                       and all(x['correct'] is True for x in criteria))
    result = {'review_id': rid, 'workflow_id': meta['workflow_id'], 'case_id': meta['case_id'],
              'condition': meta['condition'], 'trial': meta['trial'], 'answerAvailable': available,
              'observationQualified': qualified, 'strategySuccess': meta['strategy_success'],
              'critical': criteria, 'wholeAnswerCorrect': h['whole_answer_correct'],
              'qualifiedTaskCompletionCredit': task_credit if available else None,
              'unsupportedExtraAssertionsByReviewer': {
                  'house': h['unsupported_extra_assertions'], 'lamport': l['unsupported_extra_assertions']},
              'unresolvedLimitationsByReviewer': {
                  'house': h['unresolved_limitations'], 'lamport': l['unresolved_limitations']}}
    resolved.append(result)
    stats = condition[meta['condition']]
    stats['availableRawFinalAnswers'] += available
    stats['unobservedFinalSlots'] += not available
    stats['observationQualifiedFinalAnswers'] += available and qualified
    stats['unqualifiedButRecordedFinalAnswers'] += available and not qualified
    if available:
        stats['criticalCorrectInAvailableAnswers'] += correct
        stats['criticalCriteriaInAvailableAnswers'] += len(criteria)
        stats['wholeAnswersCorrectInAvailableAnswers'] += h['whole_answer_correct'] is True
        stats['qualifiedSuccessfulTaskCredits'] += task_credit
        if qualified:
            stats['criticalCorrectInQualifiedFinals'] += correct
            stats['criticalCriteriaInQualifiedFinals'] += len(criteria)
assert len(resolutions) == 2 and agreement == {
    'availableAnswers': 12, 'criticalCriteria': 48,
    'criticalCorrectnessAgreements': 46, 'wholeAnswerAgreements': 12}
assert {k: v['criticalCorrectInAvailableAnswers'] for k, v in condition.items()} == {
    'native': 12, 'lean': 11, 'codemode': 1}
output = {
    'scope': 'Post-seal semantic reconciliation of available text; incomplete matrix remains unqualified',
    'packetSHA256': sha(packet_bytes), 'independentJudgmentSHA256': expected,
    'originalJudgmentsUnchanged': True, 'agreementBeforeReconciliation': agreement,
    'resolutions': resolutions, 'condition': condition, 'items': resolved,
    'sensitivityIfHeaderCoordinateNormalizationAccepted': {
        'nativeCriticalCorrect': 13, 'leanCriticalCorrect': 12, 'codeModeCriticalCorrect': 1,
        'observedCriteriaPerCondition': 16, 'wholeAnswerVerdictsChange': False,
        'taskCreditsChange': False, 'holdDecisionChanges': False},
    'interpretation': 'Observed-answer diagnostics only. Twelve missing final slots retain null judgments. '
                      'The unqualified recorded final is content-graded but cannot earn successful-workflow '
                      'credit. Failed generation also cannot earn credit through guessed facts. '
                      'All full comparison totals/ratios stay unknown; the Code Mode prompt defect prevents '
                      'an inference about the official executor or a properly specified competitor.',
    'decision': 'HOLD', 'observedLeanCriticalGatePassed': False,
}
target = ROOT / 'reconciled.json'
with target.open('x') as f:
    json.dump(output, f, indent=2, ensure_ascii=False)
    f.write('\n')
print(json.dumps({'agreement': agreement, 'condition': condition,
                  'resolutions': len(resolutions), 'reconciledSHA256': sha(target.read_bytes())}, indent=2))
