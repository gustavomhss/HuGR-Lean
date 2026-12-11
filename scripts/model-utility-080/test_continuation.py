#!/usr/bin/env python3
"""Independent offline continuity checks. Makes no network requests."""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

ROOT = Path(os.environ.get('LEAN080_REVIEW_ROOT', str(Path(__file__).resolve().parents[2])))
SOURCE = ROOT / 'scripts/model-utility-080/continue.py'
sys.path.insert(0, str(SOURCE.parent))
spec = importlib.util.spec_from_file_location('continuation', SOURCE)
c = importlib.util.module_from_spec(spec)
spec.loader.exec_module(c)
CASES = ROOT / 'docs/evidence/model-utility-080/cases.json'
PRIOR = ROOT / 'docs/evidence/model-utility-080/attempt1-execution.json'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def fixtures():
    cases = json.loads(CASES.read_text())
    prior = json.loads(PRIOR.read_text())
    slots = []
    for repetition in (1, 2, 3):
        indexes = list(range(62))
        rotation = ((repetition - 1) * 7) % 62
        for index in indexes[rotation:] + indexes[:rotation]:
            arms = ['native', 'lean'] if (index + repetition) % 2 else ['lean', 'native']
            for arm in arms:
                slots.append({'case': cases[index]['id'], 'arm': arm, 'repetition': repetition})
    attempted = {(t['case'], t['arm'], t['repetition']) for t in prior['tasks']}
    schedule = [s for s in slots if (s['case'], s['arm'], s['repetition']) not in attempted and s['case'] != 'auto-cli-ps']
    prior_ids = json.loads((ROOT / 'docs/evidence/model-utility-080/continuation-plan.json').read_text())['priorGenerationIds']
    plan = json.loads((ROOT / 'docs/evidence/model-utility-080/plan.json').read_text())
    plan.update({'scheduledTasks': schedule, 'plannedTasks': 346, 'excludedCases': ['auto-cli-ps'],
                 'priorRequests': 23, 'priorKnownTokens': 8833, 'priorUnknownUsageAttempts': 1,
                 'priorElapsedSeconds': prior['elapsedSeconds'], 'priorGenerationIds': prior_ids,
                 'executorSha256': digest(SOURCE), 'frozenHarnessSha256': digest(SOURCE.parent / 'run.py'),
                 'priorExecutionSha256': digest(PRIOR), 'priorRun': '48846859804'})
    return cases, prior, plan, slots

class ContinuationTests(unittest.TestCase):
    def test_exact_original_schedule_with_no_prior_slot_or_ps_reexecution(self):
        cases, prior, plan, original = fixtures()
        self.assertEqual(c.original_schedule(cases, 3), original)
        scheduled = c.validate_prior_and_schedule(cases, plan, prior)
        self.assertEqual(len(scheduled), 346)
        self.assertEqual(len({c.identity(s) for s in scheduled}), 346)
        self.assertFalse({c.identity(s) for s in scheduled} & {c.identity(t) for t in prior['tasks']})
        self.assertEqual({s['case'] for s in scheduled}, {x['id'] for x in cases} - {'auto-cli-ps'})
        self.assertEqual(len([s for s in scheduled if s['case'] == 'structured-events']), 4)

    def test_tampered_order_and_missing_slot_rejected(self):
        for mutation in ('reverse', 'drop'):
            cases, prior, plan, _ = fixtures()
            plan['scheduledTasks'] = list(reversed(plan['scheduledTasks'])) if mutation == 'reverse' else plan['scheduledTasks'][1:]
            with self.assertRaises(AssertionError):
                c.validate_prior_and_schedule(cases, plan, prior)

    def test_explicit_unknown_or_prior_counter_changes_rejected(self):
        for name, value in [('priorRequests', 22), ('priorKnownTokens', 0), ('priorUnknownUsageAttempts', 0)]:
            cases, prior, plan, _ = fixtures()
            plan[name] = value
            with self.assertRaises(AssertionError):
                c.validate_prior_and_schedule(cases, plan, prior)

    def test_infrastructure_exception_is_narrow_and_budget_sensitive(self):
        _, _, plan, _ = fixtures()
        state = {'requests': 24, 'knownTotalTokens': 8833, 'started': time.monotonic(), 'ids': {'known-generation'}}
        error = RuntimeError('provider_blocked_or_request_incomplete')
        task = {'calls': [{'httpStatus': 503, 'providerUsage': None}]}
        self.assertTrue(c.isolated_infrastructure_failure(error, task, state, plan))
        for status in (200, 400, 401, 403, 429, 500):
            with self.subTest(status=status):
                self.assertFalse(c.isolated_infrastructure_failure(error, {'calls': [{'httpStatus': status}]}, state, plan))
        self.assertFalse(c.isolated_infrastructure_failure(RuntimeError('provider_identity_changed'), task, state, plan))
        for field, value in [('model', 'other-model'), ('provider', 'other-provider'),
                             ('generationId', 'known-generation'),
                             ('providerUsage', {'cost': 1, 'invalidSubcounts': []}),
                             ('providerUsage', {'cost': None, 'invalidSubcounts': []}),
                             ('providerUsage', {'cost': 0, 'invalidSubcounts': ['reasoning_tokens']})]:
            bad_task = {'calls': [{**task['calls'][0], field: value}]}
            with self.subTest(field=field, value=value):
                self.assertFalse(c.isolated_infrastructure_failure(error, bad_task, state, plan))
        for key, value in [('requests', 600), ('knownTotalTokens', 4000001), ('started', time.monotonic() - 6201)]:
            changed = {**state, key: value}
            self.assertFalse(c.isolated_infrastructure_failure(error, task, changed, plan))

    def simulate(self, failures):
        cases, prior, plan, _ = fixtures()
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            plan_path = base / 'plan.json'
            plan_path.write_text(json.dumps(plan))
            output = base / 'output'
            called = []
            def fake_task(case, arm, repetition, args, secret, state, loaded_plan):
                key = (case['id'], arm, repetition)
                called.append(key)
                self.assertIn(key, {c.identity(s) for s in plan['scheduledTasks']})
                fail = case['id'] in failures
                state['requests'] += 1
                usage = None if fail else {'input': 10, 'output': 1, 'total': 11, 'reasoning': 0, 'cachedInput': 0, 'cost': 0}
                if usage:
                    state['knownTotalTokens'] += usage['total']
                receipt = {'httpStatus': 503 if fail else 200, 'providerUsage': usage}
                area = args.output / 'tasks' / case['id'] / f'r{repetition}-{arm}'
                row = {'case': case['id'], 'arm': arm, 'repetition': repetition,
                       'status': 'provider_blocked_or_request_incomplete' if fail else 'correct',
                       'correct': not fail, 'completeAccounting': not fail, 'recalls': 0, 'answerRetries': 0,
                       'calls': [receipt], 'knownUsage': {'input': 0 if fail else 10, 'output': 0 if fail else 1, 'total': 0 if fail else 11}}
                c.frozen.save(area / 'call-1/receipt.json', receipt)
                c.frozen.save(area / 'task.json', row)
                if fail:
                    raise RuntimeError('provider_blocked_or_request_incomplete')
                return row
            args = ['continue.py', '--cases', str(CASES), '--plan', str(plan_path), '--prior', str(PRIOR),
                    '--package', str(base / 'package'), '--output', str(output)]
            with patch.object(sys, 'argv', args), patch.dict(os.environ, {'OPENROUTER_API_KEY': 'offline-test'}), \
                 patch.object(c.frozen, 'run_task', side_effect=fake_task), contextlib.redirect_stdout(io.StringIO()):
                with self.assertRaises(SystemExit) as exited:
                    c.main()
            return json.loads((output / 'execution.json').read_text()), called, exited.exception.code

    def test_isolated_503_keeps_failed_attempt_and_other_cases(self):
        result, called, code = self.simulate({'auto-cli-ls'})
        self.assertEqual(code, 0)
        self.assertEqual(result['status'], 'completed_with_case_blocks')
        self.assertEqual(len(called), 341)
        self.assertEqual(len(set(called)), 341)
        self.assertEqual(sum(key[0] == 'auto-cli-ls' for key in called), 1)
        self.assertEqual(len(result['unexecutedTasks']), 5)
        self.assertEqual(result['requestsAttempted'], 341)
        self.assertEqual(result['campaignCumulativeRequests'], 364)
        self.assertEqual(result['knownTotalTokens'], 340 * 11)
        self.assertEqual(result['campaignCumulativeKnownTokens'], 8833 + 340 * 11)
        self.assertEqual(result['attemptsWithUnknownUsage'], 1)
        self.assertEqual(result['campaignCumulativeUnknownUsageAttempts'], 2)
        self.assertFalse(result['campaignCompleteAccounting'])
        self.assertEqual(len(result['tasks']), 341)

    def test_three_consecutive_infrastructure_failures_stop_without_retry(self):
        result, called, code = self.simulate({'auto-cli-ls', 'auto-cli-ffmpeg', 'auto-files-glob'})
        self.assertEqual(code, 2)
        self.assertEqual(result['status'], 'blocked')
        self.assertEqual(result['reason'], 'three_consecutive_infrastructure_case_blocks')
        self.assertEqual(len(called), 3)
        self.assertEqual(len(set(called)), 3)
        self.assertEqual(result['campaignCumulativeRequests'], 26)
        self.assertEqual(result['campaignCumulativeKnownTokens'], 8833)
        self.assertEqual(result['campaignCumulativeUnknownUsageAttempts'], 4)
        self.assertEqual(len(result['tasks']), 3)

if __name__ == '__main__':
    unittest.main()
