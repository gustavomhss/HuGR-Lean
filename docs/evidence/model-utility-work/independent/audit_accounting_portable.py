"""Offline independent audit: standard library only; never imports runner/recount."""
from pathlib import Path
import argparse
import collections
import gzip
import hashlib
import json
import math
import re
import zipfile

parser = argparse.ArgumentParser(description='Audit retained provider accounting without importing the executor.')
parser.add_argument('--source', required=True, type=Path, help='Measured source checkout')
parser.add_argument('--artifact', required=True, type=Path, help='Original artifact ZIP')
parser.add_argument('--contents', required=True, type=Path, help='Extracted artifact directory')
parser.add_argument('--output', required=True, type=Path, help='New output file path')
args = parser.parse_args()
SOURCE = args.source
ROOT = args.contents
OUT = args.output
EXPECTED = '011155d8934fd787c47076a00a454b95dfc911b8a16097f2a844369c483aea15'
ISSUES = []


def check(ok, label):
    if not ok:
        ISSUES.append(label)


def sha(value):
    return hashlib.sha256(value if isinstance(value, bytes) else value.encode()).hexdigest()


def unique(rows):
    result = {}
    for key, value in rows:
        if key in result:
            raise ValueError('duplicate key: ' + key)
        result[key] = value
    return result


def parse(value):
    return json.loads(value, object_pairs_hook=unique,
                      parse_constant=lambda x: (_ for _ in ()).throw(ValueError(x)))


def read(path):
    return parse(Path(path).read_bytes())


def wire(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def size(text):
    return {'chars': len(text), 'bytes': len(text.encode())}


def summed(rows):
    rows = list(rows)
    return {k: sum(r[k] for r in rows if r.get(k) is not None)
            for k in ('input', 'output', 'total', 'reasoning', 'cachedInput', 'cacheWrite', 'cost')}


def nested(rows):
    result = {}
    for row in rows:
        for key, value in row.items():
            result[key] = nested([result.get(key, {}), value]) if isinstance(value, dict) else result.get(key, 0) + value
    return result


def usage(data, label):
    raw = data.get('usage')
    if not isinstance(raw, dict):
        return None
    values = [raw.get(k) for k in ('prompt_tokens', 'completion_tokens', 'total_tokens')]
    check(all(type(v) is int and v >= 0 for v in values), label + ': usage types')
    if not all(type(v) is int and v >= 0 for v in values):
        return None
    check(values[0] + values[1] == values[2], label + ': input+output=total')
    reasoning = (raw.get('completion_tokens_details') or {}).get('reasoning_tokens')
    cached = (raw.get('prompt_tokens_details') or {}).get('cached_tokens')
    writes = (raw.get('prompt_tokens_details') or {}).get('cache_write_tokens')
    for name, value, bound in [('reasoning', reasoning, values[1]), ('cache', cached, values[0]), ('writes', writes, values[0])]:
        check(value is None or type(value) is int and 0 <= value <= bound, label + ': ' + name + ' subset')
    cost = raw.get('cost')
    if not (type(cost) in (int, float) and math.isfinite(cost) and cost >= 0):
        cost = None
    return dict(zip(('input', 'output', 'total'), values), reasoning=reasoning, cachedInput=cached, cacheWrite=writes, cost=cost)


def call_check(request_bytes, response_bytes, response, receipt, label):
    check(receipt.get('requestSha256') == sha(request_bytes), label + ': request hash')
    check(receipt.get('responseSha256') == sha(response_bytes), label + ': response hash')
    check(receipt.get('generationId') == response.get('id'), label + ': generation ID')
    result = usage(response, label)
    expected = None if result is None else {k: result[k] for k in ('input', 'output', 'total', 'reasoning', 'cachedInput', 'cost')}
    if expected is not None:
        expected['invalidSubcounts'] = []
    check(receipt.get('providerUsage') == expected, label + ': receipt/raw usage')
    return result


def message_stats(messages):
    roles, fields, kinds = {}, {}, collections.Counter()
    for message in messages:
        role = message['role']
        row = roles.setdefault(role, {'messages': 0, 'wireChars': 0, 'wireBytes': 0, 'contentChars': 0, 'contentBytes': 0})
        encoded = wire(message)
        row['messages'] += 1
        row['wireChars'] += len(encoded)
        row['wireBytes'] += len(encoded.encode())
        if isinstance(message.get('content'), str):
            row['contentChars'] += len(message['content'])
            row['contentBytes'] += len(message['content'].encode())
        if role == 'assistant':
            for key, value in message.items():
                field = fields.setdefault(key, {'occurrences': 0, 'nulls': 0, 'valueWireChars': 0, 'valueWireBytes': 0, 'stringChars': 0, 'stringBytes': 0})
                encoded = wire(value)
                field['occurrences'] += 1
                field['nulls'] += int(value is None)
                field['valueWireChars'] += len(encoded)
                field['valueWireBytes'] += len(encoded.encode())
                if isinstance(value, str):
                    field['stringChars'] += len(value)
                    field['stringBytes'] += len(value.encode())
            for detail in message.get('reasoning_details') or []:
                kinds[detail.get('type', '<missing>')] += 1
    return {'roles': roles, 'assistantFields': fields, 'reasoningDetailTypes': dict(kinds)}


archive_path = args.artifact
check(sha(archive_path.read_bytes()) == EXPECTED, 'ZIP SHA-256')
bindings = []
with zipfile.ZipFile(archive_path) as archive:
    members = [i for i in archive.infolist() if not i.is_dir()]
    check(len(members) == len({i.filename for i in members}), 'unique archive members')
    for info in members:
        data = archive.read(info)
        check((ROOT / info.filename).read_bytes() == data, 'extracted bytes: ' + info.filename)
        bindings.append({'path': info.filename, 'bytes': len(data), 'sha256': sha(data)})
check({str(p.relative_to(ROOT)) for p in ROOT.rglob('*') if p.is_file()} == {x['path'] for x in bindings}, 'exact extracted inventory')
history_area = SOURCE / 'docs/evidence/model-utility-context-v2'
ledger = read(history_area / 'independent/historical-ids.json')
historical_ids, historical_rows = [], []
for record in ledger['archives'] + [{'run': '48913354610', 'path': 'docs/evidence/model-utility-context-v2/raw/run-48913354610.zip'}]:
    path = SOURCE / record['path']
    digest = sha(path.read_bytes())
    if record.get('sha256'):
        check(digest == record['sha256'], 'historical ZIP ' + record['run'])
    rows = []
    with zipfile.ZipFile(path) as archive:
        names = sorted(n for n in archive.namelist() if re.search(r'/call-\d+/request\.json$', n))
        for ending in ('response', 'receipt'):
            check({n.replace('/request.json', '/' + ending + '.json') for n in names} == {n for n in archive.namelist() if re.search(r'/call-\d+/' + ending + r'\.json$', n)}, 'historical ' + ending + ' inventory ' + record['run'])
        for name in names:
            rb = archive.read(name)
            db = archive.read(name.replace('/request.json', '/response.json'))
            response = parse(db)
            receipt = parse(archive.read(name.replace('/request.json', '/receipt.json')))
            rows.append({'id': response.get('id'), 'usage': call_check(rb, db, response, receipt, record['run'] + ':' + name)})
    ids = [r['id'] for r in rows]
    if record.get('ids'):
        check(set(ids) == set(record['ids']), 'historical ledger IDs ' + record['run'])
    historical_ids.extend(ids)
    historical_rows.append({'run': record['run'], 'path': record['path'], 'sha256': digest, 'requests': len(rows),
                            'usage': summed(r['usage'] for r in rows if r['usage']), 'generationIds': sorted(ids),
                            'unknownUsageCalls': sum(r['usage'] is None for r in rows),
                            'unknownCostCalls': sum(r['usage'] is None or r['usage']['cost'] is None for r in rows)})
historical_total = summed(r['usage'] for r in historical_rows)
check(len(historical_ids) == len(set(historical_ids)) == 235 and historical_total['total'] == 1005554, 'historical 235 unique IDs / 1005554 raw tokens')
plan = read(ROOT / 'preflight/plan.json')
check((ROOT / 'preflight/plan.json').read_bytes() == (ROOT / 'collection/plan.json').read_bytes(), 'frozen plan exact')
check(plan['source'] == 'ef9ce87b873aaaa90c654058a7d6acea681fd675', 'expected exact source')
metadata = read(ROOT / 'preflight/provider-model.json')
catalog = gzip.decompress((ROOT / 'preflight/provider-models.json.gz').read_bytes())
check(sha(catalog) == metadata['catalogSha256'], 'catalog hash')
check([m for m in parse(catalog)['data'] if m['id'] == 'meta/muse-ember-1.1:free'] == [metadata['model']], 'captured Muse metadata')
check(metadata['model']['pricing']['prompt'] == metadata['model']['pricing']['completion'] == '0', 'zero captured prices')
config = {'model': 'meta/muse-ember-1.1:free', 'stream': False, 'temperature': 0, 'max_tokens': 8192,
          'provider': {'only': ['meta'], 'order': ['meta'], 'allow_fallbacks': False, 'max_price': {'prompt': 0, 'completion': 0, 'request': 0}}}
check(plan['config'] == config and plan['clientHTTPRetries'] == 0 and plan['maximumInFlight'] == 1, 'frozen request contract')
manifest = read(SOURCE / 'docs/evidence/noise-editor-pilot/task/manifest.json')
check(sha(plan['task']) == plan['taskSha256'] == manifest['files']['TASK.md']['sha256'], 'frozen task source hash')
tasks, calls_out, tools_out, new_ids, first_messages = [], [], [], [], {}
for slot in plan['schedule']:
    label = f"r{slot['repetition']}-{slot['arm']}"
    folder = ROOT / 'collection/tasks' / label
    retained_task = read(folder / 'task.json')
    call_dirs = sorted(folder.glob('call-*'), key=lambda p: int(p.name.split('-')[1]))
    check([p.name for p in call_dirs] == [f'call-{n}' for n in range(1, len(call_dirs)+1)], label + ': sequential calls')
    prior_messages, prior_response, prior_tools, rows, steps = None, None, [], [], []
    raw_sources = {v['raw']['id']: 'initial acceptance/' + k for k, v in plan['initial'][slot['arm']]['audit']['streams'].items()}
    raw_sources.update({identifier: 'initial acceptance' for identifier in plan['initial'][slot['arm']]['audit']['receiptIds']})
    for call_dir in call_dirs:
        label_call = label + '/' + call_dir.name
        rb, db = (call_dir / 'request.json').read_bytes(), (call_dir / 'response.json').read_bytes()
        request, response, receipt = parse(rb), parse(db), read(call_dir / 'receipt.json')
        current_usage = call_check(rb, db, response, receipt, label_call)
        new_ids.append(response['id'])
        check(wire(request).encode() == rb, label_call + ': wire serializer')
        check({k: request[k] for k in config} == config and request['tools'] == plan['tools'] and request['tool_choice'] == 'auto', label_call + ': frozen config/tools')
        check(response['model'] == config['model'] and response['provider'] == receipt['provider'] == 'Meta' and receipt['httpStatus'] == 200 and receipt['errorType'] is None, label_call + ': HTTP/model/provider')
        messages = request['messages']
        if prior_messages is None:
            check([m['role'] for m in messages] == ['system', 'user'], label + ': fresh context')
            check(messages[0]['content'] == plan['system'] and messages[1]['content'].startswith(plan['task'] + '\n\nInitial failed check:\n'), label + ': frozen initial task')
            if slot['arm'] in first_messages:
                check(messages == first_messages[slot['arm']], label + ': repeated initial context exact')
            else:
                first_messages[slot['arm']] = messages
        else:
            check(messages == prior_messages + [prior_response] + prior_tools, label_call + ': exact response/tool append, no coaching')
        check(sum(m['role'] == 'user' for m in messages) == sum(m['role'] == 'system' for m in messages) == 1, label_call + ': no extra instructions')
        choice = response['choices'][0]
        assistant = choice['message']
        emitted = assistant.get('tool_calls') or []
        tool_dirs = sorted(call_dir.glob('tool-*'), key=lambda p: int(p.name.split('-')[1]))
        check(len(emitted) == len(tool_dirs), label_call + ': every requested tool dispatched')
        prior_tools = []
        for requested, step_dir in zip(emitted, tool_dirs):
            tool_call = read(step_dir / 'call.json')
            check(tool_call == requested, str(step_dir) + ': exact tool call')
            name = tool_call['function']['name']
            params = parse(tool_call['function']['arguments'])
            result = (step_dir / 'model-result.txt').read_text()
            op = read(step_dir / 'operation.json') if (step_dir / 'operation.json').exists() else {}
            step = {'task': label, 'step': str(step_dir.relative_to(folder)), 'call': int(call_dir.name.split('-')[1]), 'id': tool_call['id'], 'name': name,
                    'args': {k: v for k, v in params.items() if k not in ('old', 'new')}, 'modelResult': size(result), 'modelResultSha256': sha(result),
                    'source': params.get('path') if name == 'read_file' else ('check/' + str(params.get('name')) if name == 'check' else name),
                    'operation': {k: op[k] for k in ('ok', 'kind', 'error', 'complete', 'truncated', 'partialFile', 'startLine', 'endLine', 'exitCode', 'infrastructure') if k in op},
                    'toolError': read(step_dir / 'tool-error.json') if (step_dir / 'tool-error.json').exists() else None}
            for key in ('old', 'new'):
                if key in params:
                    step[key] = size(params[key])
            if (step_dir / 'presentation.json').exists():
                presentation = read(step_dir / 'presentation.json')
                step['streams'] = {k: {'originalBytes': v['raw']['bytes'], 'viewBytes': v['view']['bytes'], 'changed': v['changed']} for k, v in presentation['streams'].items()}
                raw_sources.update({v['raw']['id']: str(step['source']) + '/' + k for k, v in presentation['streams'].items()})
                raw_sources.update({identifier: str(step['source']) for identifier in presentation['receiptIds']})
            if (step_dir / 'recall.json').exists():
                recall = read(step_dir / 'recall.json')
                raw = read(folder / 'raw' / (params['id'] + '.json'))
                check(recall['available'] and sha(raw['text']) == recall['raw']['sha256'] and sha(result) == recall['view']['sha256'] and result == recall['text'], str(step_dir) + ': exact available recall')
                step['source'] = raw_sources.get(params['id'], 'unmapped raw ' + params['id'])
                step['recallOriginalBytes'] = len(raw['text'].encode())
            if name == 'search':
                step['regexLikeLiteralQuery'] = any(x in params.get('query', '') for x in ('|', '\\(', '.*'))
                step['searchResultKeys'] = list(op)
                for key in ('matches', 'rows', 'items', 'results'):
                    if isinstance(op.get(key), list):
                        step['returnedRows'] = len(op[key])
            steps.append(step)
            prior_tools.append({'role': 'tool', 'tool_call_id': tool_call['id'], 'content': result})
        stats = message_stats(messages)
        row = {'task': label, 'arm': slot['arm'], 'repetition': slot['repetition'], 'call': int(call_dir.name.split('-')[1]),
               'generationId': response['id'], 'usage': current_usage, 'httpStatus': receipt['httpStatus'], 'finishReason': choice['finish_reason'],
               'nativeFinishReason': choice.get('native_finish_reason'), 'requestedTools': len(emitted), 'executedTools': len(tool_dirs),
               'requestSha256': sha(rb), 'responseSha256': sha(db), 'receiptSha256': sha((call_dir / 'receipt.json').read_bytes()),
               'request': {**size(rb.decode()), 'messageCount': len(messages), 'nonMessageWireBytes': len(rb)-sum(v['wireBytes'] for v in stats['roles'].values()), **stats},
               'responseAssistantFields': message_stats([assistant]), 'responseContent': size(assistant.get('content') or ''),
               'responseContentContainsPatchMarkers': any(x in (assistant.get('content') or '') for x in ('*** Begin Patch', 'diff --git', '@@')),
               'outputExceedsRequestedMax': current_usage['output'] > config['max_tokens'], 'priorKnownTaskTokens': sum(r['usage']['total'] for r in rows)}
        rows.append(row)
        prior_messages, prior_response = messages, assistant
    check(read(folder / 'conversation.json') == prior_messages + [prior_response] + prior_tools, label + ': final conversation exact')
    step_ids = {step['id']: step for step in steps}
    for row in rows:
        request = read(folder / f"call-{row['call']}" / 'request.json')
        for message in request['messages']:
            if message['role'] == 'tool':
                step = step_ids[message['tool_call_id']]
                step['timesInLaterRequests'] = step.get('timesInLaterRequests', 0) + 1
                step['requestWireBytesRepeated'] = step.get('requestWireBytesRepeated', 0) + len(wire(message).encode())
    for step in steps:
        step.setdefault('timesInLaterRequests', 0)
        step.setdefault('requestWireBytesRepeated', 0)
    totals = summed(r['usage'] for r in rows if r['usage'])
    verification = read(folder / 'final-evidence/verification.json')
    checks = {}
    for name, op in verification['checks'].items():
        rec_dir = folder / 'project-records' / Path(op['receiptPath']).parent.name
        process = read(rec_dir / 'receipt.json')
        for stream in ('stdout', 'stderr'):
            raw = (rec_dir / (stream + '.bin')).read_bytes()
            check(sha(raw) == process[stream + 'Sha256'] == op[stream + 'Sha256'] and raw.decode() == process[stream] == op[stream], label + ':' + name + ':' + stream + ' exact process receipt')
        checks[name] = {k: process[k] for k in ('exitCode', 'signal', 'complete', 'infrastructure')}
    acceptance = verification['checks']['acceptance']['stdout']
    stats = {k: int(v) for k, v in re.findall(r'^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$', acceptance, re.M)}
    names = re.findall(r'^# Subtest: (.+)$', acceptance, re.M)
    passed = bool(verification['changedPaths']) and not verification['illegalChanges'] and all(verification['immutableInputs'].values()) and names == manifest['requiredAcceptance']['testNames'] and stats == {'tests': 5, 'pass': 5, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0} and all(v['exitCode'] == 0 and v['complete'] and not v['infrastructure'] for v in checks.values()) and verification['verificationSnapshotUnchanged'] and verification['projectUnchangedDuringVerification']
    check(passed == verification['passed'], label + ': retained check verdict')
    check(sha((folder / 'final-evidence/diff.patch').read_bytes()) == verification['diffSha256'] and sha((folder / 'final-evidence/source.tar.gz').read_bytes()) == verification['finalSourceSha256'], label + ': final artifacts hashes')
    last = rows[-1]
    status = 'final_truncated' if last['finishReason'] == 'length' and not last['requestedTools'] else ('task_token_budget' if totals['total'] >= plan['maximumKnownTokensPerTask'] and last['requestedTools'] else '<other>')
    check(status == retained_task['status'], label + ': derived stop')
    check(all(r['priorKnownTaskTokens'] < plan['maximumKnownTokensPerTask'] for r in rows), label + ': no call dispatched after token ceiling')
    selfchecks = [{'step': s['step'], 'name': s['args'].get('name'), 'exitCode': s['operation'].get('exitCode')} for s in steps if s['name'] == 'check']
    recalls = sum(s['name'] == 'recall' for s in steps)
    check(len(steps) == retained_task['toolActions'] and recalls == retained_task['recalls'] and len(selfchecks) == len(retained_task['selfChecks']) and retained_task['answerRetries'] == 0, label + ': counters and no answer retries')
    groups = {}
    for step in steps:
        row = groups.setdefault(step['name'], {'count': 0, 'resultChars': 0, 'resultBytes': 0, 'requestWireBytesRepeated': 0, 'originalStreamBytes': 0, 'viewStreamBytes': 0})
        row['count'] += 1
        row['resultChars'] += step['modelResult']['chars']
        row['resultBytes'] += step['modelResult']['bytes']
        row['requestWireBytesRepeated'] += step['requestWireBytesRepeated']
        for stream in step.get('streams', {}).values():
            row['originalStreamBytes'] += stream['originalBytes']
            row['viewStreamBytes'] += stream['viewBytes']
    tasks.append({'task': label, **slot, 'requests': len(rows), **totals, 'unknownUsageCalls': sum(r['usage'] is None for r in rows),
                  'unknownCostCalls': sum(r['usage'] is None or r['usage']['cost'] is None for r in rows), 'status': status, 'codeVerified': passed,
                  'changedPaths': verification['changedPaths'], 'acceptanceStats': stats, 'finalChecks': checks, 'toolActions': len(steps), 'selfChecks': selfchecks,
                  'recalls': recalls, 'toolErrors': sum(s['toolError'] is not None for s in steps), 'editsRequested': groups.get('replace_text', {}).get('count', 0),
                  'toolGroups': groups, 'requestWireBytes': sum(r['request']['bytes'] for r in rows), 'requestWireChars': sum(r['request']['chars'] for r in rows),
                  'firstRequest': rows[0]['request'], 'lastRequest': rows[-1]['request'],
                  'cumulativeRequestFields': nested([{k: r['request'][k] for k in ('roles', 'assistantFields', 'reasoningDetailTypes')} for r in rows]),
                  'emittedAssistantFields': nested([r['responseAssistantFields'] for r in rows])})
    calls_out.extend(rows)
    tools_out.extend(steps)
check(len(tasks) == 6 and len(new_ids) == len(set(new_ids)), 'six tasks / unique current generation IDs')
check(not set(new_ids) & set(historical_ids), 'current/historical disjoint')
check(len(list((ROOT / 'collection/tasks').glob('*/call-*/request.json'))) == len(calls_out), 'every current call included')
current_total = summed(c['usage'] for c in calls_out if c['usage'])
by_arm = {arm: {'tasks': 3, 'requests': sum(t['requests'] for t in tasks if t['arm'] == arm), **summed(t for t in tasks if t['arm'] == arm),
                'codeVerified': sum(t['codeVerified'] for t in tasks if t['arm'] == arm),
                'requestWireBytes': sum(t['requestWireBytes'] for t in tasks if t['arm'] == arm),
                'requestFields': nested([t['cumulativeRequestFields'] for t in tasks if t['arm'] == arm])} for arm in ('native', 'lean')}
primary = {'source': plan['source'], 'archive': {'sha256': EXPECTED, 'bytes': archive_path.stat().st_size, 'files': len(bindings),
           'uncompressedBytes': sum(x['bytes'] for x in bindings), 'memberBindingsSha256': sha(wire(sorted(bindings, key=lambda x: x['path'])))},
           'method': 'Strict JSON directly from all requests/responses/receipts; no runner/recount import and no execution of task source. Historical totals recomputed from five original ZIPs.',
           'history': {'requests': len(historical_ids), 'usage': historical_total, 'archives': historical_rows},
           'current': {'requests': len(calls_out), 'uniqueGenerationIds': len(set(new_ids)), 'generationIds': sorted(new_ids), 'usage': current_total, 'byArm': by_arm,
                       'unknownUsageCalls': sum(c['usage'] is None for c in calls_out), 'unknownCostCalls': sum(c['usage'] is None or c['usage']['cost'] is None for c in calls_out),
                       'historicalPlusCurrentKnownTokens': historical_total['total'] + current_total['total']},
           'contract': {'config': config, 'limits': {k: v for k, v in plan.items() if k.startswith(('maximum', 'minimum', 'requestTimeout', 'clientHTTP'))},
                        'sameToolsAndSystem': True, 'freshContexts': True, 'exactAssistantAndToolHistory': True, 'extraUserMessages': 0, 'answerRetries': 0,
                        'providerCatalogSha256': metadata['catalogSha256'], 'advertisedReasoning': metadata['model'].get('reasoning'),
                        'productRoute': plan['productRoute'], 'nativeActivationClaim': plan['nativeActivationClaim']},
           'tasks': tasks, 'calls': calls_out, 'tools': tools_out, 'issues': ISSUES}
report = {'schema': 'hugr-lean/independent-work-accounting/v1', 'reviewer': 'read_reduction', 'blinded': False,
          'independentCalculationSha256': sha(wire(primary)), 'auditScriptSha256': sha(Path(__file__).read_bytes()), 'primaryCalculation': primary,
          'comparison': {'status': 'not-yet-read-results-summary'}}
OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + '\n')
print(json.dumps({'saved': str(OUT), 'issues': ISSUES, 'tasks': [{k: t[k] for k in ('task', 'requests', 'input', 'output', 'total', 'reasoning', 'cachedInput', 'status', 'codeVerified', 'selfChecks', 'recalls')} for t in tasks],
                  'current': current_total, 'historical': historical_total}))
