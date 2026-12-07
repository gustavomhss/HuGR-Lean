"""Independent Python accounting reader; it hashes answer text and never grades it.

Policy reference (MIT): HuGR-Lean 2be297bd9a3f798b27a12ccae068671f21a13949,
scripts/observed-output/json-pack/replay-sse.mjs and utility-client.mjs.
No imports from those implementations, no I/O, model, network or credential use.
"""
import hashlib
import json
import math
import re

LIMIT = 16 * 1024 * 1024
SAFE = 9007199254740991
MODELS = {'nvidia/nemotron-3-ultra-550b-a55b' + suffix for suffix in
          ('', ':free', '-20260604', '-20260604:free')}
FIELDS = {
    'event': set('id object created model provider choices usage service_tier system_fingerprint error'.split()),
    'choice': set('index delta finish_reason native_finish_reason logprobs'.split()),
    'delta': set('role content tool_calls function_call reasoning reasoning_details refusal'.split()),
    'usage': set('prompt_tokens completion_tokens total_tokens cost is_byok prompt_tokens_details completion_tokens_details cost_details'.split()),
    'prompt_tokens_details': set('cached_tokens cache_write_tokens audio_tokens video_tokens image_tokens'.split()),
    'completion_tokens_details': set('reasoning_tokens audio_tokens image_tokens accepted_prediction_tokens rejected_prediction_tokens'.split()),
    'cost_details': set('upstream_inference_cost upstream_inference_prompt_cost upstream_inference_completions_cost'.split()),
}

def empty_usage():
    return dict.fromkeys(['inputTokens', 'outputTokens', 'totalTokens', 'reportedCost', 'reasoningTokens'])

def integer(value):
    return type(value) in (int, float) and 0 <= value <= SAFE and math.isfinite(value) and value == int(value)

def money(value):
    try:
        return type(value) in (int, float) and math.isfinite(value) and value >= 0
    except OverflowError:
        return False

def js_utf8(text):
    return text.encode('utf-16-le', 'surrogatepass').decode('utf-16-le', 'replace').encode('utf-8')

def strict_json(text):
    # Count structural/value tokens before json.loads allocates the object graph.
    depth = nodes = index = 0
    while index < len(text):
        char = text[index]
        if char == '"':
            nodes += 1
            index += 1
            while index < len(text) and text[index] != '"':
                index += 2 if text[index] == '\\' else 1
            if index >= len(text):
                raise ValueError('unclosed JSON string')
        elif char in '[{':
            depth += 1; nodes += 1
            if depth > 64:
                raise ValueError('JSON depth')
        elif char in ']}':
            depth -= 1
        elif char in '-0123456789tfn':
            nodes += 1
            while index + 1 < len(text) and text[index + 1] not in ' \r\n\t,]}':
                index += 1
        if nodes > 25000:
            raise ValueError('JSON nodes')
        index += 1
    def unique(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError('duplicate decoded JSON key')
            result[key] = value
        return result
    def invalid_constant(value):
        raise ValueError('non-JSON numeric constant: ' + value)
    return json.loads(text, object_pairs_hook=unique, parse_constant=invalid_constant)

def read_usage(value, bad):
    usage = empty_usage(); valid = True
    def invalid(code):
        nonlocal valid
        valid = False; bad(code)
    if type(value) is not dict:
        invalid('usage_not_object'); return usage, valid
    if set(value) - FIELDS['usage']:
        invalid('unknown_usage_fields')
    for source, destination in [('prompt_tokens', 'inputTokens'), ('completion_tokens', 'outputTokens'), ('total_tokens', 'totalTokens')]:
        if integer(value.get(source)):
            usage[destination] = int(value[source])
        else:
            invalid('invalid_inclusive_counter')
    if usage['inputTokens'] is None or usage['outputTokens'] is None or not integer(usage['inputTokens'] + usage['outputTokens']) or usage['totalTokens'] != usage['inputTokens'] + usage['outputTokens']:
        usage['totalTokens'] = None; invalid('inconsistent_inclusive_total')
    if money(value.get('cost')):
        usage['reportedCost'] = value['cost']
    else:
        invalid('invalid_reported_cost')
    if usage['inputTokens'] == 0:
        bad('zero_input')
    if usage['outputTokens'] is not None and usage['outputTokens'] > 4096:
        bad('output_cap')
    if usage['reportedCost'] is not None and usage['reportedCost'] != 0:
        bad('nonzero_cost')
    if 'is_byok' in value and value['is_byok'] is not False:
        bad('unexpected_byok')
    for name, parent in [('prompt_tokens_details', usage['inputTokens']), ('completion_tokens_details', usage['outputTokens'])]:
        if name not in value:
            continue
        details = value[name]
        if type(details) is not dict or set(details) - FIELDS[name]:
            invalid('unknown_token_details'); continue
        for key, count in details.items():
            if not integer(count) or parent is None or count > parent:
                invalid('invalid_token_detail'); continue
            if key == 'reasoning_tokens':
                usage['reasoningTokens'] = int(count)
                if count != 0:
                    bad('reasoning_tokens')
            if key in ('audio_tokens', 'video_tokens', 'image_tokens') and count != 0:
                bad('multimodal_tokens')
    if 'cost_details' in value:
        details = value['cost_details']
        if type(details) is not dict or set(details) - FIELDS['cost_details'] or not all(money(x) for x in details.values()):
            invalid('invalid_cost_details')
        elif any(x != 0 for x in details.values()):
            bad('nonzero_upstream_cost')
    return usage, valid

def analyze(raw):
    problems, identities, conflicts = set(), {}, set()
    usage, usage_known, receipts, finish_count, finish, done, chunks = empty_usage(), False, 0, 0, None, 0, 0
    text_parts, api_errors = [], []; choice_seen = echo_seen = False
    bad = problems.add
    def result():
        encoded = js_utf8(''.join(text_parts))
        return {'qualified': not problems, 'problems': sorted(problems),
                'responseID': None if 'id' in conflicts else identities.get('id'),
                'responseModel': None if 'model' in conflicts else identities.get('model'),
                'responseProvider': None if 'provider' in conflicts else identities.get('provider'),
                'finishReason': finish, 'usageKnown': usage_known, 'usage': usage,
                'usageReceipts': receipts, 'doneEvents': done, 'answerBytes': len(encoded),
                'answerSHA256': hashlib.sha256(encoded).hexdigest(), 'apiErrors': api_errors, 'semanticAssessment': None}
    if type(raw) is not bytes or len(raw) > LIMIT:
        bad('response_byte_bound'); return result()
    try:
        text = raw.decode('utf-8', 'strict')
    except UnicodeDecodeError:
        bad('invalid_utf8'); return result()

    def event(payload, after_done):
        nonlocal usage, usage_known, receipts, finish_count, finish, chunks, choice_seen, echo_seen
        try:
            item = strict_json(payload)
        except (ValueError, RecursionError):
            bad('invalid_event_json'); return
        if type(item) is not dict:
            bad('event_not_object'); return
        chunks += 1
        if item.get('usage') is not None:
            receipts += 1
            if receipts == 1:
                usage, usage_known = read_usage(item['usage'], bad)
            else:
                usage, usage_known = empty_usage(), False; bad('multiple_usage_receipts')
        if item.get('error') is not None:
            bad('api_error')
            api_errors.append({'eventSHA256': hashlib.sha256(js_utf8(payload)).hexdigest(), 'error': item['error']})
        if set(item) - FIELDS['event']:
            bad('unknown_event_fields')
        for name in ('id', 'model', 'provider'):
            value = item.get(name)
            if not isinstance(value, str) or not value:
                bad('missing_identity'); continue
            if name in identities and identities[name] != value:
                conflicts.add(name); bad('identity_conflict')
            identities.setdefault(name, value)
            if name == 'model' and value not in MODELS or name == 'provider' and value != 'Nvidia':
                bad('identity_outside_policy')
        if item.get('object') != 'chat.completion.chunk' or not integer(item.get('created')):
            bad('chunk_metadata')
        choices = item.get('choices')
        if type(choices) is not list:
            bad('choices_shape'); return
        if len(choices) > 1 or not choices and type(item.get('usage')) is not dict:
            bad('choices_shape')
        seen_indices = []
        for choice in choices:
            if type(choice) is not dict:
                bad('choice_not_object'); continue
            index, delta, reason = choice.get('index'), choice.get('delta'), choice.get('finish_reason')
            zero = type(index) in (int, float) and index == 0
            if not zero or index in seen_indices:
                bad('choice_index')
            seen_indices.append(index); choice_seen = True
            echo = (finish_count == 1 and finish == reason == 'stop' and not echo_seen and receipts == 1 and
                    type(item.get('usage')) is dict and len(choices) == 1 and zero and type(delta) is dict and
                    not set(delta) - {'role', 'content'} and delta.get('content', '') == '' and delta.get('role', 'assistant') == 'assistant')
            if echo:
                echo_seen = True
            if finish_count and not echo:
                bad('choice_after_finish')
            if set(choice) - FIELDS['choice'] or choice.get('logprobs') is not None:
                bad('unsupported_choice_fields')
            if type(delta) is not dict:
                bad('delta_shape')
            else:
                if set(delta) - FIELDS['delta']:
                    bad('unknown_delta_fields')
                if 'role' in delta and delta['role'] != 'assistant':
                    bad('delta_role')
                value = delta.get('content')
                if value is not None and not isinstance(value, str):
                    bad('nontext_content')
                if isinstance(value, str) and zero and not after_done:
                    text_parts.append(value)
                if delta.get('tool_calls') is not None and delta['tool_calls'] != [] or delta.get('function_call') is not None:
                    bad('tool_or_function_call')
                if delta.get('reasoning') not in (None, '') or delta.get('reasoning_details') not in (None, []):
                    bad('reasoning_content')
                if delta.get('refusal') not in (None, ''):
                    bad('refusal')
            if 'finish_reason' not in choice or reason is not None and not isinstance(reason, str):
                bad('finish_shape')
            elif reason is not None and not echo:
                finish_count += 1
                if finish_count == 1:
                    finish = reason
                else:
                    finish = finish if finish == reason else None; bad('multiple_finish_events')
                if reason != 'stop':
                    bad('nonstop_finish')
            if choice.get('native_finish_reason') is not None and choice['native_finish_reason'] != reason:
                bad('native_finish_conflict')
        if type(item.get('usage')) is dict and finish_count != 1:
            bad('usage_before_finish')

    lines, kind, position = [], None, 0
    def frame():
        nonlocal lines, kind, done
        if lines:
            payload = '\n'.join(lines)
            if kind not in (None, '', 'message'):
                bad('event_kind')
            if payload == '[DONE]':
                done += 1
                if done > 1:
                    bad('multiple_done')
            else:
                if done:
                    bad('data_after_done')
                event(payload, bool(done))
        elif kind is not None:
            bad('event_without_data')
        lines, kind = [], None
    for ending in re.finditer(r'\r\n|\r|\n', text):
        line, position = text[position:ending.start()], ending.end()
        if not line:
            frame(); continue
        if done:
            bad('content_after_done')
        if line.startswith(':'):
            continue
        name, separator, value = line.partition(':')
        if value.startswith(' '):
            value = value[1:]
        if name == 'data':
            lines.append(value)
        elif name == 'event':
            if kind is not None:
                bad('duplicate_event_field')
            kind = value
        else:
            bad('unsupported_sse_field')
    if position != len(text) or lines or kind is not None:
        bad('incomplete_frame')
    if done != 1:
        bad('done_count')
    if not chunks or not choice_seen:
        bad('missing_chunks')
    if finish_count != 1:
        bad('finish_count')
    if receipts != 1 or not usage_known:
        bad('unknown_usage')
    return result()
