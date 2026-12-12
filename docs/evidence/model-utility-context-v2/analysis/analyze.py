#!/usr/bin/env python3
"""Derive paired case/basket metrics after sealed quality review; no provider calls."""
import hashlib
import json
from pathlib import Path
from statistics import median
import sys

evidence, previous, output = map(Path, sys.argv[1:4])
read = lambda path: json.loads(path.read_bytes())
summary = read(evidence / 'collection/summary.json')
tasks = read(evidence / 'collection/tasks.json')
pairs = read(evidence / 'collection/pairs.json')
quality = read(evidence / 'review/quality.json')
observations = read(evidence / 'independent/observation-tokens.json')
old_tasks = read(previous / 'collection/tasks.json')
assert quality['sealedBeforeUnblinding'] is True
assert summary['completeAccounting'] is True and summary['integrity'] == 'PASS'
assert len(tasks) == 54 and len(pairs) == 27
key = lambda row: (row['case'], row['arm'], row['repetition'])
graded = {key(row): row for row in quality['rows']}
assert len(graded) == 54 and set(graded) == {key(row) for row in tasks}
obs = {row['case']: row for row in observations['cases']}
ids = list(obs)
assert len(ids) == 9
original_ids = list(dict.fromkeys(row['case'] for row in old_tasks))
assert len(original_ids) == 5 and set(original_ids).issubset(ids)
keys = ('input', 'output', 'total', 'reasoning', 'cachedInput', 'cost')


def usage(rows):
    return {name: sum(row['knownUsage'].get(name) or 0 for row in rows) for name in keys}


def metrics(selected):
    rows = [row for row in tasks if row['case'] in selected]
    native = usage([row for row in rows if row['arm'] == 'native'])
    lean = usage([row for row in rows if row['arm'] == 'lean'])
    completed = all(row['status'] == 'answered' for row in rows)
    correct = sum(graded[key(row)]['bothReviewersPass'] for row in rows)
    return {
        'tasks': len(rows), 'correctFirstFinals': correct, 'allTasksCompleted': completed,
        'qualityPass': correct == len(rows) and completed,
        'nativeUsage': native, 'leanUsage': lean,
        'savedTokens': native['total'] - lean['total'],
        'reductionPercent': 100 * (native['total'] - lean['total']) / native['total'],
        'recalls': {arm: sum(row['recalls'] for row in rows if row['arm'] == arm) for arm in ('native', 'lean')},
        'calls': {arm: sum(len(row['calls']) for row in rows if row['arm'] == arm) for arm in ('native', 'lean')},
    }


cases = []
for cid in ids:
    row = {'case': cid, 'basket': 'original-five' if cid in original_ids else 'supplemental-four', **metrics([cid])}
    matched = [pair for pair in pairs if pair['case'] == cid]
    assert len(matched) == 3 and all(pair['completeAccounting'] for pair in matched)
    reductions = [100 * pair['savingFraction'] for pair in matched]
    row.update(medianPairedReductionPercent=median(reductions), pairedReductionPercents=reductions,
               allPairsSave=all(value > 0 for value in reductions), observation=obs[cid])
    row['economicOutcome'] = ('quality_or_completion_negative' if not row['qualityPass'] else
                              'lower_total_cost' if row['savedTokens'] > 0 else 'higher_or_equal_total_cost')
    row['fullTargetPass'] = row['qualityPass'] and row['savedTokens'] > 0 and obs[cid]['meets70Percent'] and not obs[cid]['identity']
    if cid in original_ids:
        old_native = usage([task for task in old_tasks if task['case'] == cid and task['arm'] == 'native'])
        old_lean = usage([task for task in old_tasks if task['case'] == cid and task['arm'] == 'lean'])
        row['previousContextualRound'] = {
            'nativeTotal': old_native['total'], 'leanTotal': old_lean['total'],
            'reductionPercent': 100 * (old_native['total'] - old_lean['total']) / old_native['total'],
            'comparisonLimit': 'Different collection times; primary comparison is each round native versus Lean, not a simultaneous old/new product trial.',
        }
    cases.append(row)

baskets = {name: metrics(selected) for name, selected in (
    ('original-five', original_ids), ('supplemental-four', [cid for cid in ids if cid not in original_ids]), ('all-nine', ids))}
assert sum(row['nativeUsage']['total'] + row['leanUsage']['total'] for row in cases) == summary['knownUsage']['total']
for name in keys:
    actual = baskets['all-nine']['nativeUsage'][name] + baskets['all-nine']['leanUsage'][name]
    assert actual == (summary['knownUsage'].get(name) or 0), name
result = {
    'schema': 'hugr-lean/model-utility-context-v2-analysis/1',
    'candidateSource': summary['source'], 'summarySha256': hashlib.sha256((evidence / 'collection/summary.json').read_bytes()).hexdigest(),
    'qualitySha256': hashlib.sha256((evidence / 'review/quality.json').read_bytes()).hexdigest(),
    'accounting': summary, 'cases': cases, 'baskets': baskets,
    'knownCampaignUsage': {'historicalTokens': 620379, 'newTokens': summary['knownUsage']['total'],
                          'totalTokens': 620379 + summary['knownUsage']['total'],
                          'historicalBlocked1947CountedOnce': True},
    'generalApproval': False,
    'interpretation': 'Paired costs include every known generation and recovery. Initial observation reduction and complete-task savings are separate gates; all controls and negative cases remain visible. This bounded replay does not qualify all native routes or the npm release.',
}
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps({'baskets': baskets, 'knownUsage': summary['knownUsage'], 'quality': quality['allFirstFinalsPass']}))
