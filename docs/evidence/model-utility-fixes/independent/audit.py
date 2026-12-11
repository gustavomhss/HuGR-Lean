#!/usr/bin/env python3
"""Independent raw-receipt audit. No harness/reconciler imports or network use."""
import argparse
import collections
import hashlib
import json
import pathlib
import re
import statistics
import tarfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--root", type=pathlib.Path, required=True)
parser.add_argument("--output", type=pathlib.Path, required=True)
args = parser.parse_args()
ROOT = args.root.resolve()
OUT = args.output.resolve()
errors = []


def check(ok, message):
    if not ok:
        errors.append(message)


def read(path):
    return json.loads(path.read_text())


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def typed_equal(a, b):
    if type(a) is not type(b):
        # JSON number equality is acceptable, but booleans are distinct.
        return type(a) in (float, int) and type(b) in (float, int) and a == b
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(typed_equal(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(typed_equal(x, y) for x, y in zip(a, b))
    return a == b


def native_oracle(case):
    text = case['native']
    cid = case['id']
    if cid.startswith('structured-events'):
        records = json.loads(text)
        return {'count': len(records), 'refsInOrder': [x['details']['ref'] for x in records],
                'timesInOrder': [x['time'] for x in records], 'firstMessage': records[0]['message']}
    if cid.startswith('native-curl-json'):
        records = json.loads(text, parse_int=str, parse_float=str)
        item = next(x for x in records if x['id'] == 'case-07')
        return {'id': item['id'], 'url': item['url'], 'enabled': item['enabled'],
                'team': item['owner']['team'], 'note': item['owner']['note'],
                'literal': item['literal'], 'tags': item['tags'], 'quotaToken': item['quota'],
                'negativeZeroToken': item['negativeZero'], 'thresholdToken': item['threshold']}
    if cid in ('native-eslint-foreground', 'profile-eslint'):
        m = re.search(r'/([^/\n]+)\n\s+(\d+):(\d+)\s+warning\s+([^\n]+)\n([^\n]+?)\s{2,}(no-restricted-syntax)', text)
        totals = re.search(r'\((\d+) errors, (\d+) warnings\)', text)
        fixes = re.search(r'\d+ errors and (\d+) warning potentially fixable', text)
        return {'diagnostic': {'file': m[1], 'line': int(m[2]), 'column': int(m[3]),
                              'rule': m[6], 'message': m[4] + '\n' + m[5]},
                'errors': int(totals[1]), 'warnings': int(totals[2]), 'fixable_warnings': int(fixes[1])}
    if cid == 'structured-table':
        table = json.loads(text)
        return {'rows': [dict(zip(table['columns'], row)) for row in table['rows']]}
    if cid == 'summarize-shell-recall':
        m = re.search(r'catalog record: release channel = ([^;]+); retention window = (\d+) hours; confirmation code = ([^.]+)\.', text)
        check('retry policy is manual; this completed scan must not trigger automatic deployment.' in text, 'native shell policy evidence changed')
        return {'channel': m[1], 'retentionHours': int(m[2]), 'confirmationCode': m[3], 'automaticDeployment': False}
    if cid == 'summarize-read-recall':
        m = re.search(r'(\d+): export const auditPolicy = \{ batch: "([^"]+)", minimumCopies: (\d+), region: "([^"]+)" \}', text)
        path = re.search(r'/repo/src/audit-policy\.ts', text)[0]
        return {'path': path, 'line': int(m[1]), 'batch': m[2], 'minimumCopies': int(m[3]), 'region': m[4]}
    if cid == 'summarize-webfetch-recall':
        m = re.search(r'Retention exception ([^:]+): audit exports remain available for (\d+) calendar days; owner team: ([^;]+); effective revision: ([\d-]+)\.', text)
        return {'exception': m[1], 'retentionDays': int(m[2]), 'ownerTeam': m[3], 'effectiveRevision': m[4]}
    raise AssertionError(cid)


archive_checks = []
for filename, expected in (
    ('continuation-48885173954.zip', 'ab068f3dc8d7bb439baab04057794db3ba9aebaf880cd005c9b3a39672021c37'),
    ('prior-48881161840.zip', 'cfca97c448b3487484ee42bf97d0f315533b3c2e13eb292e69c062a336739b15'),
):
    raw = (ROOT / filename).read_bytes()
    check(sha(raw) == expected, 'archive hash ' + filename)
    archive_checks.append({'file': filename, 'sha256': sha(raw), 'bytes': len(raw)})

cases_file = ROOT / 'continuation/fixtures/cases.json'
cases = {c['id']: c for c in read(cases_file)}
oracle_checks = []
for cid, c in cases.items():
    actual = native_oracle(c)
    check(typed_equal(actual, c['expected']), 'native-derived oracle mismatch ' + cid)
    oracle_checks.append({'case': cid, 'nativeDerivedExpected': actual, 'matchesFrozenOracle': typed_equal(actual, c['expected'])})
    for name in ('native', 'lean', 'question'):
        check(sha(c[name].encode()) == c['metadata'][name + 'Sha256'], 'fixture field hash ' + cid + '/' + name)
    check(len(c['native'].encode()) == c['metadata']['inputBytes'], 'input bytes ' + cid)
    check(len(c['lean'].encode()) == c['metadata']['outputBytes'], 'output bytes ' + cid)

preserved = []
for group in ('fixtures', 'packages'):
    for p in sorted((ROOT / 'prior' / group).rglob('*')):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT / 'prior')
        after = ROOT / 'continuation' / rel
        same = after.is_file() and p.read_bytes() == after.read_bytes()
        check(same, 'retained bytes changed: ' + str(rel))
        preserved.append({'path': str(rel), 'sha256': sha(p.read_bytes()), 'sameBytes': same})

package_checks = []
provenance = read(ROOT / 'continuation/fixtures/provenance.json')
package_origins = read(ROOT / 'continuation/packages/provenance.json')['packages']
for name, manifest in provenance['packages'].items():
    package = ROOT / 'continuation/packages' / name / 'hugr-lean-0.8.0.tgz'
    raw = package.read_bytes()
    check(sha(raw) == manifest['tarballSha256'] == package_origins[name]['sha256'], 'package archive hash ' + name)
    check(len(raw) == package_origins[name]['bytes'], 'package byte size ' + name)
    with tarfile.open(package, 'r:gz') as tar:
        package_json = tar.extractfile('package/package.json').read()
        check(sha(package_json) == manifest['packageManifestSha256'], 'package manifest hash ' + name)
        for item in manifest['files']:
            member = tar.extractfile('package/' + item['path']).read()
            check(sha(member) == item['sha256'], 'package distribution file ' + name + '/' + item['path'])
        dist = {m.name.removeprefix('package/') for m in tar.getmembers() if m.isfile() and m.name.startswith('package/dist/')}
        check(dist == {m['path'] for m in manifest['files']}, 'package dist set ' + name)
    package_checks.append({'package': name, 'tarballSha256': sha(raw), 'bytes': len(raw), 'distributionFilesChecked': len(manifest['files'])})

calls = []
task_data = {}
configs = set()
system_prompts = set()
for cohort in ('prior', 'continuation'):
    for task_file in sorted((ROOT / cohort / 'execution/tasks').rglob('task.json')):
        task_dir = task_file.parent
        cid = task_dir.parent.name
        rep, arm = re.fullmatch(r'r(\d+)-(native|lean)', task_dir.name).groups()
        rep = int(rep)
        record = read(task_file)
        check((record['case'], record['arm'], record['repetition']) == (cid, arm, rep), 'task path metadata ' + str(task_dir))
        call_dirs = sorted(task_dir.glob('call-*'), key=lambda p: int(p.name.split('-')[1]))
        task_calls = []
        previous_request = previous_response = None
        first_answer = final_answer = None
        retries = 0
        for directory in call_dirs:
            response = read(directory / 'response.json')
            request = read(directory / 'request.json')
            receipt = read(directory / 'receipt.json')
            usage = response['usage']
            message = response['choices'][0]['message']
            rel = str(directory.relative_to(ROOT))
            for name in ('request', 'response'):
                check(sha((directory / (name + '.json')).read_bytes()) == receipt[name + 'Sha256'], 'receipt hash ' + rel + '/' + name)
            check(receipt['httpStatus'] == 200 and receipt['errorType'] is None, 'HTTP receipt ' + rel)
            check(receipt['generationId'] == response['id'], 'generation id receipt ' + rel)
            check(response['model'] == request['model'] == 'meta/muse-ember-1.1:free', 'model identity ' + rel)
            check(response['provider'] == 'Meta', 'provider identity ' + rel)
            check(usage['cost'] == 0 and all(x == 0 for x in usage['cost_details'].values()), 'nonzero cost ' + rel)
            check(usage['prompt_tokens'] + usage['completion_tokens'] == usage['total_tokens'], 'usage identity ' + rel)
            reasoning = usage['completion_tokens_details']['reasoning_tokens']
            cached = usage['prompt_tokens_details']['cached_tokens']
            check(0 <= reasoning <= usage['completion_tokens'] and 0 <= cached <= usage['prompt_tokens'], 'usage subsets ' + rel)
            check(usage['total_tokens'] == receipt['providerUsage']['total'], 'receipt usage mismatch ' + rel)
            for key, official in [('input', 'prompt_tokens'), ('output', 'completion_tokens')]:
                check(receipt['providerUsage'][key] == usage[official], 'receipt usage mismatch ' + rel + '/' + key)
            config = {k: v for k, v in request.items() if k not in ('messages', 'tools', 'tool_choice')}
            configs.add(json.dumps(config, sort_keys=True))
            system_prompts.add(request['messages'][0]['content'])
            check(request['messages'][1]['content'] == cases[cid]['question'] + '\n\nBEGIN OBSERVATION\n' + cases[cid][arm] + '\nEND OBSERVATION', 'initial observation/question mutation ' + rel)
            if previous_request is not None:
                n = len(previous_request['messages'])
                check(request['messages'][:n] == previous_request['messages'], 'conversation prefix changed ' + rel)
                check(request['messages'][n] == previous_response['choices'][0]['message'], 'previous assistant not preserved ' + rel)
                retries += sum(m['role'] == 'user' for m in request['messages'][n + 1:])
            tools = message.get('tool_calls') or []
            answer = message.get('content')
            if (directory / 'answer.txt').exists():
                check((directory / 'answer.txt').read_text() == (answer or ''), 'answer text not exact ' + rel)
            else:
                check(bool(tools), 'missing non-tool answer text ' + rel)
            parsed = None
            correct = None
            if not tools:
                try:
                    parsed = json.loads(answer)
                    correct = typed_equal(parsed, cases[cid]['expected'])
                except (ValueError, TypeError):
                    correct = False
                if first_answer is None:
                    first_answer = correct
                final_answer = correct
                if (directory / 'grade.json').exists():
                    grade = read(directory / 'grade.json')
                    check(correct == grade['correct'], 'grade mismatch ' + rel)
            item = {'path': rel, 'cohort': cohort, 'case': cid, 'arm': arm, 'repetition': rep,
                    'call': int(directory.name.split('-')[1]), 'generationId': response['id'],
                    'requestSha256': sha((directory / 'request.json').read_bytes()),
                    'responseSha256': sha((directory / 'response.json').read_bytes()),
                    'input': usage['prompt_tokens'], 'output': usage['completion_tokens'],
                    'total': usage['total_tokens'], 'reasoning': reasoning, 'cachedInput': cached,
                    'cost': usage['cost'], 'toolRequests': len(tools), 'answerCorrect': correct,
                    'finishReason': response['choices'][0]['finish_reason']}
            calls.append(item)
            task_calls.append(item)
            previous_request, previous_response = request, response
        totals = {k: sum(x[k] for x in task_calls) for k in ('input', 'output', 'total')}
        check([x['generationId'] for x in task_calls] == [x['generationId'] for x in record['calls']], 'task call coverage ' + str(task_dir))
        check(totals == record['knownUsage'], 'task total mismatch ' + str(task_dir))
        if final_answer is not None:
            check(final_answer == record['correct'], 'task quality mismatch ' + str(task_dir))
        check(retries == record['answerRetries'], 'answer retry mismatch ' + str(task_dir))
        task_data[(cohort, cid, rep, arm)] = {'cohort': cohort, 'case': cid, 'repetition': rep, 'arm': arm,
                                            'calls': len(task_calls), 'correct': final_answer,
                                            'firstAnswerCorrect': first_answer, 'answerRetries': retries,
                                            'toolRequests': sum(x['toolRequests'] for x in task_calls),
                                            **totals}

check(len(configs) == 1, 'more than one inference parameter configuration')
check(json.loads(next(iter(configs))) == {
    'model': 'meta/muse-ember-1.1:free', 'stream': False, 'temperature': 0, 'max_tokens': 4096,
    'provider': {'only': ['meta'], 'order': ['meta'], 'allow_fallbacks': False,
                 'max_price': {'prompt': 0, 'completion': 0, 'request': 0}}}, 'unexpected inference parameters')
check(len(system_prompts) == 1, 'more than one system prompt')
check(len(calls) == len({x['generationId'] for x in calls}), 'duplicate provider generation id')
check(len(calls) == 82, 'expected 82 unique generations')
check(len(task_data) == 67, 'expected 66 selected plus historical interrupted task')
for name in ('request', 'response', 'receipt'):
    file_set = {str(p.parent.relative_to(ROOT)) for cohort in ('prior', 'continuation')
                for p in (ROOT / cohort / 'execution/tasks').rglob(name + '.json')}
    check(file_set == {x['path'] for x in calls}, 'orphan or missing ' + name + ' receipt')
selected = []
for cid in cases:
    for rep in (1, 2, 3):
        for arm in ('native', 'lean'):
            cohort = 'prior' if cid in ('structured-events', 'native-curl-json-lexemes', 'native-eslint-foreground') and rep == 1 else 'continuation'
            key = (cohort, cid, rep, arm)
            check(key in task_data, 'missing selected task ' + repr(key))
            if key in task_data:
                selected.append(task_data[key])
interrupted = task_data[('prior', 'summarize-shell-recall', 1, 'lean')]
check(interrupted['total'] == 1947 and interrupted['toolRequests'] == 4, 'historical interruption changed')

rows = []
pairs = []
for cid, case in cases.items():
    taskmap = {(x['repetition'], x['arm']): x for x in selected if x['case'] == cid}
    pair_percents = []
    inclusive_percents = []
    for rep in (1, 2, 3):
        n, l = taskmap[(rep, 'native')], taskmap[(rep, 'lean')]
        check(n['cohort'] == l['cohort'], 'pair mixes cohort ' + cid + str(rep))
        delta = 100 * (l['total'] - n['total']) / n['total']
        inclusive_total = l['total'] + (1947 if cid == 'summarize-shell-recall' and rep == 1 else 0)
        inclusive_delta = 100 * (inclusive_total - n['total']) / n['total']
        pair_percents.append(delta)
        inclusive_percents.append(inclusive_delta)
        pairs.append({'case': cid, 'repetition': rep, 'cohort': n['cohort'],
                      'nativeTotal': n['total'], 'leanTotal': l['total'], 'deltaPercent': delta,
                      'inclusiveLeanTotal': inclusive_total, 'inclusiveDeltaPercent': inclusive_delta,
                      'bothCorrect': n['correct'] and l['correct']})
    native_total = sum(taskmap[(r, 'native')]['total'] for r in (1, 2, 3))
    lean_total = sum(taskmap[(r, 'lean')]['total'] for r in (1, 2, 3))
    row = {'case': cid, 'selection': 'published-diagnostic' if cid.endswith('-published') else 'candidate',
           'nativeCorrect': sum(taskmap[(r, 'native')]['correct'] is True for r in (1, 2, 3)),
           'leanCorrect': sum(taskmap[(r, 'lean')]['correct'] is True for r in (1, 2, 3)),
           'nativeTotal': native_total, 'leanTotal': lean_total,
           'totalDeltaPercent': 100 * (lean_total - native_total) / native_total,
           'medianDeltaPercent': statistics.median(pair_percents), 'pairDeltaPercent': pair_percents,
           'inclusivePairDeltaPercent': inclusive_percents,
           'identicalObservation': case['native'] == case['lean'],
           'inputBytes': len(case['native'].encode()), 'outputBytes': len(case['lean'].encode())}
    rows.append(row)

for published in read(ROOT / 'continuation/results/pairs.json'):
    actual = next(x for x in pairs if x['case'] == published['case'] and x['repetition'] == published['repetition'])
    check(actual['nativeTotal'] == published['delta']['total']['native'] and actual['leanTotal'] == published['delta']['total']['lean'], 'published pair total differs ' + actual['case'])
    check(actual['bothCorrect'] == published['bothCorrect'], 'published pair quality differs ' + actual['case'])

totals = {k: sum(x[k] for x in calls) for k in ('input', 'output', 'total', 'reasoning', 'cachedInput', 'cost', 'toolRequests')}
cohort_totals = {cohort: {'calls': sum(x['cohort'] == cohort for x in calls),
                          **{k: sum(x[k] for x in calls if x['cohort'] == cohort) for k in ('input', 'output', 'total')}}
                 for cohort in ('prior', 'continuation')}
summary = {'auditKind': 'independent-raw-no-harness-imports', 'archives': archive_checks,
           'calls': len(calls), 'uniqueGenerationIds': len({x['generationId'] for x in calls}),
           'totals': totals, 'cohorts': cohort_totals, 'selectedTasks': len(selected),
           'selectedCorrect': sum(x['correct'] is True for x in selected),
           'candidateTasks': sum(not x['case'].endswith('-published') for x in selected),
           'candidateCorrect': sum(x['correct'] is True and not x['case'].endswith('-published') for x in selected),
           'reusedTasks': sum(x['cohort'] == 'prior' for x in selected),
           'newTasks': sum(x['cohort'] == 'continuation' for x in selected),
           'answerRetries': sum(x['answerRetries'] for x in selected),
           'historicalInterruption': interrupted, 'caseResults': rows,
           'retainedFilesChecked': len(preserved), 'retainedFilesAllExact': all(x['sameBytes'] for x in preserved),
           'packages': package_checks,
           'oracleChecks': oracle_checks, 'inferenceConfig': json.loads(next(iter(configs))),
           'finishReasons': dict(collections.Counter(x['finishReason'] for x in calls)),
           'errors': errors, 'status': 'PASS' if not errors else 'FAIL'}
OUT.mkdir(parents=True, exist_ok=True)
for name, data in [('audit.json', summary), ('calls.json', calls), ('pairs.json', pairs), ('preserved-files.json', preserved)]:
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(summary, ensure_ascii=False, indent=2))
raise SystemExit(bool(errors))
