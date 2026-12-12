#!/usr/bin/env python3
"""Independent completed-run accounting: Python standard library, no harness imports."""
import hashlib
import json
from collections import defaultdict
from pathlib import Path
import sys

root, out = map(Path, sys.argv[1:3])
read = lambda p: json.loads(p.read_bytes())
sha = lambda raw: hashlib.sha256(raw).hexdigest()
checks = 0
def verify(value, label):
    global checks
    checks += 1
    if not value:
        raise AssertionError(label)

calls, ids, tasks = [], set(), defaultdict(list)
for path in sorted((root / 'execution').glob('tasks/*/*/call-*/receipt.json')):
    receipt = read(path)
    request_raw, response_raw = (path.parent / name for name in ('request.json', 'response.json'))
    request_bytes, response_bytes = request_raw.read_bytes(), response_raw.read_bytes()
    request, response = json.loads(request_bytes), json.loads(response_bytes)
    verify(sha(request_bytes) == receipt['requestSha256'], 'request hash')
    verify(sha(response_bytes) == receipt['responseSha256'], 'response hash')
    verify(receipt['httpStatus'] == 200, 'successful HTTP receipt')
    verify(response['id'] == receipt['generationId'] and response['id'] not in ids, 'unique generation')
    ids.add(response['id'])
    verify(response['model'] == request['model'] == 'meta/muse-ember-1.1:free', 'model')
    verify(response['provider'] == 'Meta', 'provider')
    verify(request['temperature'] == 0 and request['max_tokens'] == 4096 and request['stream'] is False, 'parameters')
    verify(not {'reasoning', 'seed'}.intersection(request), 'default reasoning and no seed')
    verify(request['provider'] == {'only': ['meta'], 'order': ['meta'], 'allow_fallbacks': False, 'max_price': {'prompt': 0, 'completion': 0, 'request': 0}}, 'free provider route')
    usage = response['usage']
    values = {'input': usage['prompt_tokens'], 'output': usage['completion_tokens'], 'total': usage['total_tokens'],
              'reasoning': usage['completion_tokens_details']['reasoning_tokens'], 'cachedInput': usage['prompt_tokens_details']['cached_tokens']}
    verify(all(type(v) is int and v >= 0 for v in values.values()), 'nonnegative integer usage')
    verify(values['input'] + values['output'] == values['total'], 'input plus output')
    verify(values['reasoning'] <= values['output'] and values['cachedInput'] <= values['input'], 'subset accounting')
    verify(usage['cost'] == 0 and all(receipt['providerUsage'][k] == v for k,v in values.items()), 'raw usage equals receipt')
    verify(len(response['choices']) == 1, 'one completion')
    choice = response['choices'][0]
    message = choice['message']
    if message.get('tool_calls'):
        verify(isinstance(message['tool_calls'], list), 'retained tool-call shape')
    else:
        answer_path = path.parent / 'answer.txt'
        verify(answer_path.exists() and answer_path.read_text() == (message.get('content') or ''), 'first final answer retained')
    relative = path.relative_to(root / 'execution').parts
    case, slot = relative[1:3]
    row = {'case': case, 'slot': slot, 'generationId': response['id'], **values}
    calls.append(row)
    tasks[(case,slot)].append((path, request, response, row))

verify(len(tasks) == 30, 'thirty attempted contextual tasks')
rows = []
for (case, slot), entries in sorted(tasks.items()):
    entries.sort(key=lambda entry: int(entry[0].parent.name.removeprefix('call-')))
    finals = [i for i, (_, _, data, _) in enumerate(entries) if not data['choices'][0]['message'].get('tool_calls')]
    limit_hit = len(entries) == 6 or len(entries[-1][2]['choices'][0]['message'].get('tool_calls') or []) > 8
    verify(finals == [len(entries)-1] or (not finals and limit_hit), 'stop on first final or declared task limit, no answer retry')
    verify(len(entries) <= 6, 'per task generation cap')
    for i in range(1, len(entries)):
        previous = entries[i-1][1]['messages']
        current = entries[i][1]['messages']
        verify(current[:len(previous)] == previous, 'conversation retained')
        added = current[len(previous):]
        verify(added[0] == entries[i-1][2]['choices'][0]['message'] and all(m['role'] == 'tool' for m in added[1:]), 'only tool continuations; no answer-key feedback')
    rows.append({'case': case, 'slot': slot, 'calls': len(entries), 'hasFinalAnswer': bool(finals), **{k: sum(e[3][k] for e in entries) for k in ['input','output','total','reasoning','cachedInput']}})

historical = set()
for folder in [root.parent/'economy-collected', root.parent/'continuation-collected']:
    for path in folder.glob('execution/tasks/*/*/call-*/response.json'):
        old = read(path)
        if old.get('id'): historical.add(old['id'])
verify(not ids.intersection(historical), 'no generation ID reused from available prior collections')
result = {'status': 'PASS', 'checks': checks, 'method': 'raw response bytes; no harness imports', 'calls': len(calls), 'uniqueGenerationIds': len(ids), 'tasks': len(tasks), 'historicalIdsChecked': len(historical),
          'usage': {k: sum(c[k] for c in calls) for k in ['input','output','total','reasoning','cachedInput']}, 'taskTotals': rows, 'qualityJudgment': 'separate blinded rubric review'}
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps({k:v for k,v in result.items() if k != 'taskTotals'}))
