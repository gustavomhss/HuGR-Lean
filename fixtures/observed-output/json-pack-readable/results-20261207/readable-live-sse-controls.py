#!/usr/bin/env python3
"""Reproduce the retained SSE controls without running any model or loopback.

Uses only the immutable new qualification archive. Answer text is hashed, not
graded. Writes no source or receipt when the already recorded receipt agrees.
"""
import copy
import hashlib
import importlib.util
import json
import zipfile
from pathlib import Path

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('sse', HERE / 'readable-live-sse.py')
sse = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sse)
archive = Path('/tmp/lean-json-pack-readable-qualified-ci.zip')
assert hashlib.sha256(archive.read_bytes()).hexdigest() == '97cd2d2d835488fcf8f52289afe2170fff56fa860a935c93333f432bd7791228'
matched, controls, normal = 0, [], None
with zipfile.ZipFile(archive) as z:
    for mode in ['normal', 'unknown-usage', 'duplicate-identity', 'invalid-final-json']:
        prefix = f'replay-qualification/{mode}/'
        result = json.loads(z.read(prefix + 'result.json'))
        for row in result['rows']:
            if not row['attempted']:
                continue
            raw = z.read(prefix + row['artifacts']['sse'])
            derived = sse.analyze(raw)
            recorded = json.loads(z.read(prefix + row['artifacts']['analysis']))
            for key in ['qualified', 'responseID', 'responseModel', 'responseProvider', 'finishReason', 'usageKnown', 'usage']:
                assert derived[key] == recorded[key], (mode, row['ordinal'], key)
            assert derived['answerSHA256'] == hashlib.sha256(z.read(prefix + row['artifacts']['text'])).hexdigest()
            matched += 1
            if mode == 'normal' and normal is None:
                normal = raw
assert matched == 68
frames = [json.loads(line[6:]) for line in normal.decode().splitlines() if line.startswith('data: ') and line[6:] != '[DONE]']

def encode(events, done=True):
    text = ''.join('data: ' + json.dumps(event, separators=(',', ':')) + '\n\n' for event in events)
    return (text + ('data: [DONE]\n\n' if done else '')).encode()

def expect(name, raw, qualified, known):
    actual = sse.analyze(raw)
    assert actual['qualified'] is qualified and actual['usageKnown'] is known, name
    controls.append({'name': name, 'qualified': actual['qualified'], 'usageKnown': actual['usageKnown'], 'problems': actual['problems']})

expect('missing_DONE_preserves_known_usage', encode(frames, False), False, True)
expect('duplicate_usage_is_unknown', encode(frames + [frames[-1]]), False, False)
expect('duplicate_usage_after_DONE_is_unknown', normal + encode([frames[-1]], False), False, False)
changed = copy.deepcopy(frames)
changed[-1]['model'] = 'wrong/model'
expect('model_drift_preserves_known_usage', encode(changed), False, True)
changed = copy.deepcopy(frames)
changed[-1]['usage']['cost'] = 0.01
expect('nonzero_cost_is_known_and_disqualified', encode(changed), False, True)
changed = copy.deepcopy(frames)
changed[-1]['usage']['completion_tokens'] = 4097
changed[-1]['usage']['total_tokens'] = changed[-1]['usage']['prompt_tokens'] + 4097
expect('cap_excess_is_known_and_disqualified', encode(changed), False, True)
changed = copy.deepcopy(frames)
changed[-1]['usage']['total_tokens'] += 1
expect('contradictory_total_is_unknown', encode(changed), False, False)
changed = copy.deepcopy(frames)
stop = copy.deepcopy(changed[-1]); stop.pop('usage')
expect('empty_stop_echo_with_unique_usage', encode([changed[0], stop, changed[1]]), True, True)
changed = copy.deepcopy(frames)
stop = copy.deepcopy(changed[-1]); stop.pop('usage')
changed[-1]['choices'] = []
expect('usage_only_after_stop', encode([changed[0], stop, changed[1]]), True, True)
bad = encode(frames).replace(b'"prompt_tokens":', b'"prompt_tokens":0,"prompt_tokens":', 1)
expect('duplicate_decoded_usage_key_rejected', bad, False, False)
report = {'schema': 'independent-readable-sse-offline-controls-1',
          'sourceSHA256': hashlib.sha256((HERE / 'readable-live-sse.py').read_bytes()).hexdigest(),
          'newLoopbackStreamsMatched': matched, 'controls': controls, 'pass': True,
          'newInferenceCalls': 0, 'answerSemanticsAssessed': False}
raw = (json.dumps(report, indent=2) + '\n').encode()
receipt = HERE / 'readable-live-sse-controls.json'
if receipt.exists():
    assert receipt.read_bytes() == raw, 'Previously retained control receipt changed'
else:
    receipt.write_bytes(raw)
print(json.dumps({'matched': matched, 'controls': len(controls), 'pass': True,
                  'receiptSHA256': hashlib.sha256(raw).hexdigest(),
                  'harnessSHA256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}))
