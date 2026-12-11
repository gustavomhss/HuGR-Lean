#!/usr/bin/env python3
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import stat
import shutil
import tempfile
import unittest
import zipfile

BASE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('final_verifier', BASE / 'verify-final.py')
v = importlib.util.module_from_spec(spec); spec.loader.exec_module(v)
ROOT = Path(os.environ.get('LEAN080_REVIEW_ROOT', str(Path(__file__).resolve().parents[2])))
EVIDENCE = ROOT / 'docs/evidence/model-utility-080'
SCRIPTS = ROOT / 'scripts/model-utility-080'

class FinalVerifierTests(unittest.TestCase):
    def record(self, path):
        return {'id': 'attempt1', 'file': 'raw/' + path.name, 'group': 'original',
                'sha256': v.sha256(path), 'executionPrefix': 'execution'}

    def test_real_archive_hash_crc_and_safe_extraction(self):
        archive = EVIDENCE / 'raw/attempt1.zip'
        record = self.record(archive)
        self.assertEqual(record['sha256'], 'a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67')
        with tempfile.TemporaryDirectory() as directory:
            execution, proof = v.extract_verified(record, EVIDENCE, Path(directory) / 'extracted')
            self.assertEqual(proof['members'], 139)
            self.assertTrue((execution / 'tasks/auto-cli-ps/r1-native/call-1/response.json').exists())
            record['sha256'] = '0' * 64
            with self.assertRaisesRegex(ValueError, 'SHA-256 mismatch'):
                v.extract_verified(record, EVIDENCE, Path(directory) / 'bad')

    def test_traversal_and_symlink_rejected_even_with_matching_archive_sha(self):
        for bad_kind in ('traversal', 'symlink'):
            with self.subTest(kind=bad_kind), tempfile.TemporaryDirectory() as directory:
                evidence = Path(directory); (evidence / 'raw').mkdir()
                archive = evidence / 'raw/unsafe.zip'
                with zipfile.ZipFile(archive, 'w') as bundle:
                    if bad_kind == 'traversal':
                        bundle.writestr('../escaped.txt', b'payload')
                    else:
                        link = zipfile.ZipInfo('execution/link')
                        link.create_system = 3
                        link.external_attr = (stat.S_IFLNK | 0o777) << 16
                        bundle.writestr(link, '../outside')
                with self.assertRaises(ValueError):
                    v.extract_verified(self.record(archive), evidence, evidence / 'extracted')
                self.assertFalse((evidence / 'escaped.txt').exists())

    def test_duplicate_member_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            evidence = Path(directory); (evidence / 'raw').mkdir()
            archive = evidence / 'raw/duplicate.zip'
            with zipfile.ZipFile(archive, 'w') as bundle:
                bundle.writestr('execution/data', b'a')
                import warnings
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore')
                    bundle.writestr('execution/data', b'b')
            with self.assertRaisesRegex(ValueError, 'duplicate archive member'):
                v.extract_verified(self.record(archive), evidence, evidence / 'extracted')

    def test_crc_failure_rejected_even_after_index_digest_updated(self):
        with tempfile.TemporaryDirectory() as directory:
            evidence = Path(directory); (evidence / 'raw').mkdir()
            archive = evidence / 'raw/corrupt.zip'
            with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_STORED) as bundle:
                bundle.writestr('execution/plan.json', b'original-crc-payload')
                bundle.writestr('execution/execution.json', b'{}')
            body = archive.read_bytes()
            self.assertEqual(body.count(b'original-crc-payload'), 1)
            archive.write_bytes(body.replace(b'original-crc-payload', b'changed!-crc-payload'))
            with self.assertRaisesRegex(ValueError, 'CRC failure'):
                v.extract_verified(self.record(archive), evidence, evidence / 'extracted')

    def test_real_raw_reconciliation_retains_http_failure_and_detects_summary_tamper(self):
        with tempfile.TemporaryDirectory() as directory:
            temporary = Path(directory)
            execution, _ = v.extract_verified(self.record(EVIDENCE / 'raw/attempt1.zip'), EVIDENCE, temporary / 'attempt1')
            reconciler = v.import_reconciler(SCRIPTS)
            expected = temporary / 'committed-results'
            prior = reconciler.reconcile(EVIDENCE / 'cases.json', [execution], expected, [SCRIPTS / 'run.py', SCRIPTS / 'continue.py'])
            self.assertEqual(prior['errors'], [])
            self.assertEqual(prior['knownUsage'], {'input': 7686, 'output': 1147, 'total': 8833})
            result = v.verify_group('original', [execution], EVIDENCE, SCRIPTS, expected, temporary, reconciler)
            self.assertEqual(result['unknownUsageAttempts'], 1)
            self.assertEqual(result['validPairs'], 10)
            self.assertEqual(result['reportedCallErrors']['provider_rejected_or_interrupted'], 1)
            prior['knownUsage']['total'] += 1
            (expected / 'summary.json').write_text(json.dumps(prior))
            with self.assertRaisesRegex(ValueError, 'knownUsage.total'):
                v.verify_group('original', [execution], EVIDENCE, SCRIPTS, expected, temporary, reconciler)

    def test_generic_group_end_to_end_and_mixed_model_rejection(self):
        with tempfile.TemporaryDirectory() as directory:
            temporary = Path(directory)
            evidence = temporary / 'evidence'; (evidence / 'raw').mkdir(parents=True)
            shutil.copy2(EVIDENCE / 'raw/attempt1.zip', evidence / 'raw/attempt1.zip')
            shutil.copy2(EVIDENCE / 'cases.json', evidence / 'cases.json')
            config = {**v.LEGACY_GROUPS['original'], 'results': 'results-nemotron'}
            record = self.record(evidence / 'raw/attempt1.zip'); record['group'] = 'nemotron-observed'
            index = evidence / 'raw/index.json'
            document = {'groups': {'nemotron-observed': config}, 'records': [record]}
            index.write_text(json.dumps(document))
            extracted, _ = v.extract_verified(record, evidence, temporary / 'prepare')
            reconciler = v.import_reconciler(SCRIPTS)
            reconciler.reconcile(evidence / 'cases.json', [extracted], evidence / config['results'],
                                 [SCRIPTS / 'run.py', SCRIPTS / 'continue.py'])
            result = v.verify(evidence, SCRIPTS, index)
            self.assertEqual(result['status'], 'PASS')
            self.assertEqual(set(result['groups']), {'nemotron-observed'})
            self.assertEqual(result['groups']['nemotron-observed']['knownUsage']['total'], 8833)
            document['groups']['nemotron-observed']['model'] = 'meta/muse-ember-1.1:free'
            index.write_text(json.dumps(document))
            with self.assertRaisesRegex(ValueError, 'mixed or unexpected model/provider'):
                v.verify(evidence, SCRIPTS, index)

    def test_limitation_locations_stabilize_without_removing_limitations(self):
        def summary(directory):
            return {'executions': [{'directory': directory, 'planSha256': 'plan-digest',
                                    'executionSummarySha256': 'overview-digest'}],
                    'limitations': ['Nonfinal execution overview; completed primary pairs remain usable: '
                                    + directory + '; unrelated /keep/this/path'],
                    'errors': []}
        left = v.normalize('summary', summary('/workspace/old/execution'))
        right = v.normalize('summary', summary('/tmp/new/execution'))
        self.assertEqual(left, right)
        limitation = left['limitations'][0]
        self.assertIn('Nonfinal execution overview; completed primary pairs remain usable:', limitation)
        self.assertIn('<execution:plan=plan-digest;overview=overview-digest>', limitation)
        self.assertIn('/keep/this/path', limitation)
        right['limitations'][0] = right['limitations'][0].replace('Nonfinal', 'Final')
        self.assertIsNotNone(v.first_difference(left, right, 'summary'))

    def test_three_real_archives_and_configuration_profile_are_verified(self):
        configs = {
            'nemotron': {'cases':'cases.json', 'caseCount':62, 'results':'results-nemotron',
                         'runners':['run.py','continue.py'], 'reconciler':'reconcile-provider.py',
                         'model':'nvidia/nemotron-3-ultra-550b-a55b:free', 'provider':'Nvidia',
                         'inferenceConfigVersion':'nemotron-nvidia-disabled-reasoning-seeded-v1'},
            'muse-rejected': {'cases':'muse-cases.json', 'caseCount':62, 'results':'results-muse-rejected',
                              'runners':['run-muse.py'], 'reconciler':'reconcile-provider.py',
                              'model':'meta/muse-ember-1.1:free', 'provider':'Meta',
                              'inferenceConfigVersion':'muse-meta-disabled-reasoning-v1'}
        }
        records = []
        for filename, group in [('attempt1','nemotron'), ('attempt2','nemotron'), ('muse-rejected','muse-rejected')]:
            manifest = v.load_json(EVIDENCE / 'raw' / (filename + '-manifest.json'))
            records.append({'id':filename, 'file':'raw/' + filename + '.zip', 'sha256':manifest['sha256'],
                            'group':group, 'executionPrefix':'execution'})
        with tempfile.TemporaryDirectory() as directory:
            isolated = Path(directory) / 'evidence'
            (isolated / 'raw').mkdir(parents=True)
            for record in records:
                shutil.copy2(EVIDENCE / record['file'], isolated / record['file'])
            for config in configs.values():
                shutil.copy2(EVIDENCE / config['cases'], isolated / config['cases'])
                shutil.copytree(EVIDENCE / config['results'], isolated / config['results'])
            index = Path(directory) / 'index.json'
            document = {'groups':configs, 'records':records}
            index.write_text(json.dumps(document))
            result = v.verify(isolated, SCRIPTS, index)
            self.assertEqual(result['status'], 'PASS')
            nemotron = result['groups']['nemotron']; rejected = result['groups']['muse-rejected']
            self.assertEqual(nemotron['attemptedCalls'], 241)
            self.assertEqual(nemotron['knownUsage'], {'input':254681,'output':21974,'total':276655})
            self.assertEqual(nemotron['unknownUsageAttempts'], 3)
            self.assertEqual(nemotron['validPairs'], 75)
            self.assertEqual(rejected['attemptedCalls'], 1)
            self.assertEqual(rejected['unknownUsageAttempts'], 1)
            self.assertEqual(rejected['validPairs'], 0)
            document['groups']['muse-rejected']['inferenceConfigVersion'] = 'muse-meta-mandatory-reasoning-default-v1'
            index.write_text(json.dumps(document))
            with self.assertRaisesRegex(ValueError, 'unexpected inference configuration profile'):
                v.verify(isolated, SCRIPTS, index)

    def preflight_record(self):
        record = self.record(EVIDENCE / 'raw/muse-rejected.zip')
        record['id'] = 'muse-rejected'
        record['preflight'] = {}
        with zipfile.ZipFile(EVIDENCE / record['file']) as archive:
            for kind, member in [('package','package.json'),('installed','installed-replay.json'),
                                 ('supplemental','supplemental-replay.json')]:
                declared = {'member':member, 'sha256':hashlib.sha256(archive.read(member)).hexdigest()}
                if kind != 'package':
                    declared['cases'] = 'cases.json' if kind == 'installed' else 'supplemental-cases.json'
                record['preflight'][kind] = declared
        return record

    def test_retained_preflight_checks_package_cases_and_recovery_without_execution(self):
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / 'extracted'
            record = self.preflight_record()
            _, proof = v.extract_verified(record, EVIDENCE, destination)
            checked = proof['retainedPreflight']
            self.assertEqual(checked['distributionFilesMatched'], 266)
            self.assertEqual(checked['installedCasesMatched'], 62)
            self.assertEqual(checked['retainedRecoveryReceiptsMatched'], 6)
            self.assertEqual(checked['supplementalCasesMatched'], 2)
            self.assertFalse(checked['newRecoveryOrInferenceExecuted'])
            record['preflight']['installed']['sha256'] = '0' * 64
            with self.assertRaisesRegex(ValueError, 'preflight member SHA-256 mismatch'):
                v.verify_retained_preflight(record, EVIDENCE, destination)

    def test_semantic_preflight_tampering_rejected_even_with_updated_member_hash(self):
        mutations = [
            ('package', lambda value: value.update({'source':'wrong-source'})),
            ('package', lambda value: value.update({'packageSha256':'0'*64})),
            ('installed', lambda value: value.update({'distributionFilesMatched':265})),
            ('installed', lambda value: value.update({'casesSha256':'0'*64})),
            ('installed', lambda value: value['cases'][0].update({'exactInstalledReplay':False})),
            ('installed', lambda value: value['cases'][0].update({'nativeBytes':999})),
            ('supplemental', lambda value: value.update({'verified':1})),
        ]
        for kind, mutate in mutations:
            with self.subTest(kind=kind), tempfile.TemporaryDirectory() as directory:
                destination = Path(directory) / 'extracted'
                record = self.preflight_record()
                v.extract_verified(record, EVIDENCE, destination)
                member = destination / record['preflight'][kind]['member']
                data = v.load_json(member); mutate(data)
                member.write_text(json.dumps(data))
                record['preflight'][kind]['sha256'] = v.sha256(member)
                with self.assertRaises(ValueError):
                    v.verify_retained_preflight(record, EVIDENCE, destination)

    def test_normalization_drops_derived_paths_but_keeps_raw_tool_commands(self):
        row = {'case': 'x', 'repetition': 1, 'arm': 'lean', 'call': 1, 'path': '/tmp/a',
               'execution': '/tmp/exec', 'tools': [{'receipt': {'command': ['node', '/home/runner/raw-cli']}}]}
        normalized = v.normalize('calls', [row])[0]
        self.assertNotIn('path', normalized)
        self.assertNotIn('execution', normalized)
        self.assertEqual(normalized['tools'], row['tools'])
        changed = json.loads(json.dumps(normalized)); changed['tools'][0]['receipt']['command'][1] = '/bad/command'
        self.assertIsNotNone(v.first_difference(normalized, changed, 'call'))

if __name__ == '__main__':
    unittest.main()
