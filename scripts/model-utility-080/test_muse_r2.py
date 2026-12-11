#!/usr/bin/env python3
"""Offline review gates for the separate Muse mandatory-reasoning cohort. No network."""
import ast
from contextlib import redirect_stdout
import importlib.util
import io
import json
import os
from pathlib import Path
import signal
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

ROOT = Path(os.environ.get('LEAN080_REVIEW_ROOT', str(Path(__file__).resolve().parents[2])))
SOURCE = ROOT / 'scripts/model-utility-080/run-muse-r2.py'
spec = importlib.util.spec_from_file_location('muse_runner_under_review', SOURCE)
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
SECRET = 'offline-test-placeholder-not-a-real-key'


def response(identity='generation-1', answer='{"value":"correct"}'):
    return {'id': identity, 'model': 'meta/muse-ember-1.1:free', 'provider': 'Meta',
            'usage': {'prompt_tokens': 100, 'completion_tokens': 20, 'total_tokens': 120, 'cost': 0,
                      'completion_tokens_details': {'reasoning_tokens': 7},
                      'prompt_tokens_details': {'cached_tokens': 40}},
            'choices': [{'finish_reason': 'stop', 'message': {'role': 'assistant', 'content': answer}}]}


def case(index=0):
    return {'id': f'case-{index}', 'question': 'Return JSON with the value evidenced below.',
            'native': 'value is correct; original details', 'lean': 'value is correct',
            'expected': {'value': 'correct'}}


def plan():
    return {'maximumRequests': 599, 'maximumKnownTokens': 3723345, 'maximumSeconds': 120,
            'minimumRequestSpacingSeconds': 0, 'maximumCallsPerTask': 3, 'repetitions': 3,
            'model': 'meta/muse-ember-1.1:free', 'provider': 'Meta'}


def state():
    return {'requests': 0, 'knownTotalTokens': 0, 'lastRequest': 0, 'started': time.monotonic(), 'ids': set()}


class FakeResponse:
    def __init__(self, data, status=200, interrupt=False):
        self.raw = json.dumps(data).encode(); self.status = status; self.interrupt = interrupt
    def read(self, size):
        if self.interrupt:
            r.interrupted(signal.SIGTERM, None)
        return self.raw[:size]
    def __enter__(self):
        return self
    def __exit__(self, *args):
        return False


class FakeOpener:
    def __init__(self, responses):
        self.responses = iter(responses); self.requests = []
    def open(self, request, timeout):
        self.requests.append(json.loads(request.data))
        return next(self.responses)


class MuseR2Tests(unittest.TestCase):
    def run_main(self, replies, *, count=3):
        temporary = tempfile.TemporaryDirectory(); self.addCleanup(temporary.cleanup)
        base = Path(temporary.name)
        selected = [case(i) for i in range(count)]
        cases_path, plan_path, output = base / 'cases.json', base / 'plan.json', base / 'out'
        r.save(cases_path, selected)
        frozen = plan()
        frozen.update({'cases': count, 'casesSha256': r.sha(cases_path.read_bytes()),
                       'executorSha256': r.sha(SOURCE.read_bytes()), 'scheduledTasks': []})
        for rep in (1, 2, 3):
            offset = ((rep - 1) * 7) % count
            for i in (list(range(count))[offset:] + list(range(count))[:offset]):
                arms = ['native', 'lean'] if (i + rep) % 2 else ['lean', 'native']
                frozen['scheduledTasks'].extend({'case': selected[i]['id'], 'arm': arm, 'repetition': rep} for arm in arms)
        r.save(plan_path, frozen)
        opener = FakeOpener(replies)
        argv = [str(SOURCE), '--cases', str(cases_path), '--plan', str(plan_path),
                '--package', str(base / 'package'), '--output', str(output)]
        with patch.object(sys, 'argv', argv), patch.dict(os.environ, {'OPENROUTER_API_KEY': SECRET}), \
             patch.object(r.urllib.request, 'build_opener', return_value=opener), \
             patch.object(r.signal, 'signal') as signal_registration, patch.object(r.signal, 'setitimer'), \
             redirect_stdout(io.StringIO()):
            with self.assertRaises(SystemExit) as ended:
                r.main()
        self.assertIn(unittest.mock.call(signal.SIGTERM, r.interrupted), signal_registration.call_args_list)
        return json.loads((output / 'execution.json').read_text()), output, opener, ended.exception.code

    def test_frozen_grader_usage_and_recovery_contracts_unchanged(self):
        def functions(path):
            return {node.name: ast.dump(node, include_attributes=False) for node in ast.parse(path.read_text()).body
                    if isinstance(node, (ast.FunctionDef, ast.ClassDef))}
        original, muse = functions(SOURCE.with_name('run.py')), functions(SOURCE)
        for name in ('grade', 'usage_of', 'recover', 'NoRedirect'):
            self.assertEqual(original[name], muse[name], name)

    def test_only_mandatory_reasoning_override_removed_from_prior_task_harness(self):
        prior_tree = ast.parse(SOURCE.with_name('run-muse.py').read_text())
        actual_tree = ast.parse(SOURCE.read_text())
        prior = {node.name: node for node in prior_tree.body if isinstance(node, (ast.FunctionDef, ast.ClassDef))}
        actual = {node.name: node for node in actual_tree.body if isinstance(node, (ast.FunctionDef, ast.ClassDef))}
        for name in ('request', 'recover', 'grade', 'usage_of', 'isolated_infrastructure_failure', 'interrupted'):
            self.assertEqual(ast.dump(prior[name], include_attributes=False), ast.dump(actual[name], include_attributes=False), name)
        task = prior['run_task']
        removed = 0
        for node in ast.walk(task):
            if isinstance(node, ast.Dict):
                keep = [i for i, key in enumerate(node.keys) if not (isinstance(key, ast.Constant) and key.value == 'reasoning')]
                removed += len(node.keys) - len(keep)
                node.keys, node.values = [node.keys[i] for i in keep], [node.values[i] for i in keep]
        self.assertEqual(removed, 1)
        self.assertEqual(ast.dump(task, include_attributes=False), ast.dump(actual['run_task'], include_attributes=False))

    def test_all_muse_case_questions_oracles_and_views_unchanged(self):
        evidence = ROOT / 'docs/evidence/model-utility-080'
        originals = {c['id']: c for c in json.loads((evidence / 'cases.json').read_text())}
        supplements = {c['id']: c for c in json.loads((evidence / 'supplemental-cases.json').read_text())}
        selected = json.loads((evidence / 'muse-cases.json').read_text())
        self.assertEqual(len(selected), 62)
        self.assertEqual(set(originals) - {c['id'] for c in selected}, {'structured-events', 'native-curl-json-lexemes'})
        self.assertEqual({c['id'] for c in selected} - set(originals), set(supplements))
        for row in selected:
            self.assertEqual(row, {**originals, **supplements}[row['id']])

    def test_same_arm_configuration_meta_only_no_seed_and_counted_subsets(self):
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            args = SimpleNamespace(output=base / 'out', package=base / 'package', cases=base / 'cases.json')
            selected = case(); selected['recovery'] = {'rawId': 'test-id', 'directory': 'test-dir'}
            opener = FakeOpener([FakeResponse(response('a')), FakeResponse(response('b'))])
            runtime = state()
            with patch.object(r.urllib.request, 'build_opener', return_value=opener), \
                 patch.object(r.signal, 'signal'), patch.object(r.signal, 'setitimer'):
                rows = [r.run_task(selected, arm, 2, args, SECRET, runtime, plan()) for arm in ('native', 'lean')]
            self.assertEqual(len(opener.requests), 2)
            a, b = opener.requests
            self.assertEqual({k:v for k,v in a.items() if k != 'messages'}, {k:v for k,v in b.items() if k != 'messages'})
            self.assertEqual(a['model'], 'meta/muse-ember-1.1:free')
            self.assertEqual(a['provider'], {'only':['meta'], 'order':['meta'], 'allow_fallbacks':False,
                                              'max_price':{'prompt':0,'completion':0,'request':0}})
            self.assertNotIn('seed', a)
            self.assertNotIn('reasoning', a)
            self.assertEqual(a['tools'], [r.TOOL])
            self.assertEqual(a['messages'][0], b['messages'][0])
            self.assertNotEqual(a['messages'][1], b['messages'][1])
            self.assertEqual(runtime['knownTotalTokens'], 240)
            self.assertEqual([row['knownUsage']['total'] for row in rows], [120, 120])
            self.assertEqual(rows[0]['calls'][0]['providerUsage']['reasoning'], 7)
            self.assertEqual(rows[0]['calls'][0]['providerUsage']['cachedInput'], 40)

    def test_inflight_sigterm_retains_attempt_and_stops_even_after_503_headers(self):
        for status in (200, 503):
            with self.subTest(status=status):
                result, output, opener, code = self.run_main([FakeResponse({}, status, interrupt=True)])
                self.assertEqual(code, 2)
                self.assertEqual(result['status'], 'stopped_by_user_signal')
                self.assertEqual(len(opener.requests), 1)
                self.assertEqual(result['requestsAttempted'], 1)
                self.assertEqual(result['attemptsWithUnknownUsage'], 1)
                self.assertEqual(len(result['tasks']), 1)
                self.assertFalse(result['tasks'][0]['completeAccounting'])
                receipt = json.loads(next(output.glob('tasks/*/*/call-1/receipt.json')).read_text())
                self.assertEqual(receipt['errorType'], 'KeyboardInterrupt')
                self.assertIsNone(receipt['providerUsage'])
                self.assertEqual(next(output.glob('tasks/*/*/call-1/response.json')).read_bytes(), b'')

    def test_isolated_503_is_kept_and_other_cases_continue_without_retry(self):
        replies = [FakeResponse({'error': {'message': 'offline-test-503'}}, 503)] + [FakeResponse(response(f'g-{i}')) for i in range(12)]
        result, _, opener, code = self.run_main(replies)
        self.assertEqual(code, 0)
        self.assertEqual(result['status'], 'completed_with_case_blocks')
        self.assertEqual(result['requestsAttempted'], 13)
        self.assertEqual(len(opener.requests), 13)
        self.assertEqual(result['knownUsage']['total'], 1440)
        self.assertEqual(result['attemptsWithUnknownUsage'], 1)
        self.assertEqual(len(result['unexecutedTasks']), 5)
        self.assertEqual(sum(t['case'] == 'case-0' for t in result['tasks']), 1)

    def test_three_consecutive_503_failures_stop_after_exactly_three(self):
        result, _, opener, code = self.run_main([FakeResponse({'error': {}}, 503) for _ in range(3)])
        self.assertEqual(code, 2)
        self.assertEqual(result['reason'], 'three_consecutive_infrastructure_case_blocks')
        self.assertEqual(len(opener.requests), 3)
        self.assertEqual(result['attemptsWithUnknownUsage'], 3)
        self.assertEqual(len(result['tasks']), 3)

    def test_noninfra_error_retains_known_usage_and_globally_stops(self):
        data = response(); data['error'] = {'message': 'offline-rate-limit'}
        result, _, opener, code = self.run_main([FakeResponse(data, 429)])
        self.assertEqual(code, 2)
        self.assertEqual(result['status'], 'blocked')
        self.assertEqual(len(opener.requests), 1)
        self.assertEqual(result['knownUsage']['total'], 120)
        self.assertEqual(result['attemptsWithUnknownUsage'], 0)

    def test_infrastructure_cannot_bypass_budgets_cost_or_identity(self):
        error = RuntimeError('provider_blocked_or_request_incomplete')
        task = {'calls': [{'httpStatus': 503, 'providerUsage': None}]}
        runtime = state(); frozen = plan()
        self.assertTrue(r.isolated_infrastructure_failure(error, task, runtime, frozen))
        for field, value in [('model','different-model'),('provider','Nvidia'),
                             ('providerUsage', {'cost': 1}), ('errorType','KeyboardInterrupt')]:
            changed = {'calls': [{**task['calls'][0], field:value}]}
            self.assertFalse(r.isolated_infrastructure_failure(error, changed, runtime, frozen), field)
        for field, value in [('requests',599), ('knownTotalTokens',3723346),('started',time.monotonic()-121)]:
            self.assertFalse(r.isolated_infrastructure_failure(error, task, {**runtime,field:value}, frozen), field)

    def test_all_wrong_answers_stop_at_three_and_retain_full_cost(self):
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            args = SimpleNamespace(output=base / 'out', package=base / 'package', cases=base / 'cases.json')
            opener = FakeOpener([FakeResponse(response(str(i), '{"value":"wrong"}')) for i in range(3)])
            runtime = state()
            with patch.object(r.urllib.request, 'build_opener', return_value=opener), \
                 patch.object(r.signal, 'signal'), patch.object(r.signal, 'setitimer'):
                row = r.run_task(case(), 'lean', 1, args, SECRET, runtime, plan())
            self.assertEqual(len(opener.requests), 3)
            self.assertFalse(row['correct'])
            self.assertEqual(row['status'], 'failed_at_declared_task_limit')
            self.assertEqual(row['answerRetries'], 2)
            self.assertEqual(row['knownUsage']['total'], 360)
            self.assertEqual(runtime['knownTotalTokens'], 360)
            self.assertNotIn('"value":"correct"', opener.requests[1]['messages'][-1]['content'])

if __name__ == '__main__':
    unittest.main()
