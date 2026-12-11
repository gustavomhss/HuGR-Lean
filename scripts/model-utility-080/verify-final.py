#!/usr/bin/env python3
"""Reconcile retained CI archives and compare committed results; entirely offline.

The verifier imports the independent reconciler. It never runs the model harness,
providers, recovery commands, package installation or network operations.
"""
import argparse
from collections import Counter
import hashlib
import importlib.util
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import tempfile
import zipfile

REPORTS = ('summary', 'cases', 'pairs', 'tasks', 'calls')
LEGACY_GROUPS = {
    'original': {'cases': 'cases.json', 'caseCount': 62, 'results': 'results-original',
                 'runners': ['run.py', 'continue.py'], 'reconciler': 'reconcile-new.py',
                 'model': 'nvidia/nemotron-3-ultra-550b-a55b:free', 'provider': 'Nvidia'},
    'supplemental': {'cases': 'supplemental-cases.json', 'caseCount': 2, 'results': 'results-supplemental',
                     'runners': ['run.py'], 'reconciler': 'reconcile-new.py',
                     'model': 'nvidia/nemotron-3-ultra-550b-a55b:free', 'provider': 'Nvidia'}
}


def load_json(path):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError(f'duplicate JSON key in {path.name}: {key}')
            result[key] = value
        return result
    return json.loads(path.read_bytes(), object_pairs_hook=unique,
                      parse_constant=lambda value: (_ for _ in ()).throw(ValueError(value)))


def sha256(path):
    result = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            result.update(block)
    return result.hexdigest()


def relative_path(value, label):
    if not isinstance(value, str) or not value or '\\' in value or '\x00' in value:
        raise ValueError(f'{label}: invalid relative path')
    trimmed = value[:-1] if value.endswith('/') else value
    parts = trimmed.split('/')
    if any(part in ('', '.', '..') or ':' in part for part in parts):
        raise ValueError(f'{label}: unsafe relative path {value!r}')
    path = PurePosixPath(trimmed)
    if path.is_absolute():
        raise ValueError(f'{label}: absolute path forbidden')
    return Path(*path.parts)


def contained(root, relative, label):
    root = root.resolve()
    target = (root / relative).resolve()
    if target == root or root not in target.parents:
        raise ValueError(f'{label}: path escapes its root')
    return target


def read_index(path, evidence):
    document = load_json(path)
    groups = document.get('groups', LEGACY_GROUPS) if isinstance(document, dict) else LEGACY_GROUPS
    records = document.get('records') if isinstance(document, dict) else document
    if not isinstance(groups, dict) or not groups:
        raise ValueError('index groups must be a nonempty object')
    for group, config in groups.items():
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,100}', group) or not isinstance(config, dict):
            raise ValueError('group names and configurations must be explicit')
        for field in ('cases', 'results'):
            relative_path(config.get(field), group + '.' + field)
        relative_path(config.get('reconciler', 'reconcile-new.py'), group + '.reconciler')
        if type(config.get('caseCount')) is not int or config['caseCount'] < 1:
            raise ValueError(f'{group}: positive frozen caseCount required')
        if any(not isinstance(config.get(field), str) or not config[field] for field in ('model', 'provider')):
            raise ValueError(f'{group}: explicit model and provider required')
        if 'inferenceConfigVersion' in config and (not isinstance(config['inferenceConfigVersion'], str) or not config['inferenceConfigVersion']):
            raise ValueError(f'{group}: inferenceConfigVersion must be a nonempty string')
        runners = config.get('runners')
        if not isinstance(runners, list) or not runners or len(set(runners)) != len(runners):
            raise ValueError(f'{group}: distinct frozen runner paths required')
        for runner in runners:
            relative_path(runner, group + '.runner')
    if not isinstance(records, list) or not records:
        raise ValueError('index must contain a nonempty records list')
    ids, files, digests = set(), set(), set()
    for record in records:
        if not isinstance(record, dict):
            raise ValueError('index record must be an object')
        identifier = record.get('id')
        if not isinstance(identifier, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,100}', identifier):
            raise ValueError('index id must be a safe unique name')
        if record.get('group') not in groups:
            raise ValueError(f'{identifier}: unknown evidence group')
        digest = record.get('sha256')
        if not isinstance(digest, str) or not re.fullmatch(r'[0-9a-f]{64}', digest):
            raise ValueError(f'{identifier}: invalid SHA-256')
        relative = relative_path(record.get('file'), identifier)
        if relative.parts[0] != 'raw' or relative.suffix != '.zip':
            raise ValueError(f'{identifier}: archive must be under raw/ with .zip extension')
        archive = contained(evidence, relative, identifier)
        relative_path(record.get('executionPrefix', 'execution'), identifier)
        if identifier in ids or archive in files or digest in digests:
            raise ValueError(f'{identifier}: duplicate id, archive or archive digest')
        ids.add(identifier); files.add(archive); digests.add(digest)
    available = {path.resolve() for path in (evidence / 'raw').rglob('*.zip')}
    if files != available:
        raise ValueError('archive index does not exactly cover the retained raw/*.zip files')
    if {record['group'] for record in records} != set(groups):
        raise ValueError('every configured group requires retained archives')
    return records, groups


def verify_retained_preflight(record, evidence, destination):
    declaration = record.get('preflight')
    if declaration is None:
        return None
    if (not isinstance(declaration, dict) or not {'package', 'installed'} <= set(declaration)
            or set(declaration) - {'package', 'installed', 'supplemental'}):
        raise ValueError(f"{record['id']}: preflight requires package and installed receipts")
    receipts, members = {}, {}
    for kind, declared in declaration.items():
        path = contained(destination, relative_path(declared['member'], record['id']), record['id'])
        if sha256(path) != declared['sha256']:
            raise ValueError(f"{record['id']}: {kind} preflight member SHA-256 mismatch")
        receipts[kind] = load_json(path)
        members[kind] = {'member': declared['member'], 'sha256': declared['sha256']}
    source = '624da70d48e601b9e602790db987ecf7e57284d3'
    package_sha = 'e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687'
    package, installed = receipts['package'], receipts['installed']
    if package.get('source') != source or package.get('packageSha256') != package_sha:
        raise ValueError(f"{record['id']}: retained package identity differs from frozen release")
    if record.get('source'):
        for field, source_field in (('run', 'run'), ('attempt', 'attempt'), ('validationCommit', 'commit')):
            if str(package.get(field)) != str(record['source'].get(source_field)):
                raise ValueError(f"{record['id']}: retained package provenance differs")
    if (installed.get('packageVersion') != '0.8.0' or installed.get('packageSha256') != package_sha
            or installed.get('distributionFilesMatched') != 266):
        raise ValueError(f"{record['id']}: retained distribution preflight differs")
    cases_path = contained(evidence, relative_path(declaration['installed']['cases'], record['id']), record['id'])
    cases = load_json(cases_path)
    if len(cases) != 62 or installed.get('casesSha256') != sha256(cases_path):
        raise ValueError(f"{record['id']}: retained installed cases identity differs")
    rows = installed.get('cases')
    if not isinstance(rows, list) or [row.get('case') for row in rows] != [case['id'] for case in cases]:
        raise ValueError(f"{record['id']}: retained installed case coverage differs")
    for case, row in zip(cases, rows):
        native = case['native'].encode(); lean = case['lean'].encode()
        expected = {'nativeSha256': hashlib.sha256(native).hexdigest(),
                    'leanSha256': hashlib.sha256(lean).hexdigest(),
                    'nativeBytes': len(native), 'leanBytes': len(lean),
                    'recallSha256': hashlib.sha256(native).hexdigest() if case.get('recovery') else None}
        if row.get('exactInstalledReplay') is not True or any(row.get(key) != value for key, value in expected.items()):
            raise ValueError(f"{record['id']}: retained replay or recovery differs for {case['id']}")
    verified = {'members': members, 'source': source, 'packageSha256': package_sha,
                'distributionFilesMatched': 266, 'installedCasesMatched': 62,
                'retainedRecoveryReceiptsMatched': sum(bool(case.get('recovery')) for case in cases),
                'supplementalCasesMatched': 0, 'newRecoveryOrInferenceExecuted': False}
    if 'supplemental' in receipts:
        path = contained(evidence, relative_path(declaration['supplemental']['cases'], record['id']), record['id'])
        supplemental = load_json(path); receipt = receipts['supplemental']
        if (len(supplemental) != 2 or receipt.get('verified') != 2 or receipt.get('casesSha256') != sha256(path)
                or receipt.get('ids') != [case['id'] for case in supplemental]):
            raise ValueError(f"{record['id']}: retained supplemental replay differs")
        verified['supplementalCasesMatched'] = 2
    return verified


def extract_verified(record, evidence, destination):
    archive = contained(evidence, relative_path(record['file'], record['id']), record['id'])
    if sha256(archive) != record['sha256']:
        raise ValueError(f"{record['id']}: archive SHA-256 mismatch")
    destination.mkdir(parents=True, exist_ok=False)
    with zipfile.ZipFile(archive) as bundle:
        members = bundle.infolist()
        seen = set()
        for member in members:
            relative = relative_path(member.filename, record['id'])
            if relative in seen:
                raise ValueError(f"{record['id']}: duplicate archive member")
            seen.add(relative)
            kind = stat.S_IFMT(member.external_attr >> 16)
            if kind not in (0, stat.S_IFREG, stat.S_IFDIR) or member.flag_bits & 1:
                raise ValueError(f"{record['id']}: links, special files and encryption are forbidden")
            contained(destination, relative, record['id'])
        bad = bundle.testzip()
        if bad is not None:
            raise ValueError(f"{record['id']}: CRC failure in {bad}")
        for member in members:
            target = contained(destination, relative_path(member.filename, record['id']), record['id'])
            if member.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with bundle.open(member) as source, target.open('xb') as output:
                    shutil.copyfileobj(source, output)
    execution = contained(destination, relative_path(record.get('executionPrefix', 'execution'), record['id']), record['id'])
    if not (execution / 'plan.json').is_file() or not (execution / 'execution.json').is_file():
        raise ValueError(f"{record['id']}: execution plan or overview missing")
    preflight = verify_retained_preflight(record, evidence, destination)
    proof = {'id': record['id'], 'group': record['group'], 'sha256': record['sha256'],
             'bytes': archive.stat().st_size, 'members': len(members), 'crcPass': True}
    if preflight is not None:
        proof['retainedPreflight'] = preflight
    return execution, proof


def import_reconciler(scripts, filename='reconcile-new.py'):
    path = contained(scripts, relative_path(filename, 'reconciler'), 'reconciler')
    spec = importlib.util.spec_from_file_location('lean080_independent_reconciler', path)
    if spec is None or spec.loader is None:
        raise ValueError('independent reconciler could not be loaded')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def normalize(name, value):
    """Remove only locations derived by the reconciler, retaining raw tool commands."""
    value = json.loads(json.dumps(value, ensure_ascii=False, allow_nan=False))
    if name == 'summary':
        locations = {}
        for execution in value['executions']:
            directory = execution.get('directory')
            if isinstance(directory, str) and directory:
                locations[directory] = ('<execution:plan=' + str(execution.get('planSha256'))
                                        + ';overview=' + str(execution.get('executionSummarySha256')) + '>')
        # The limitation itself is evidence. Replace only exact known execution
        # locations, leaving its explanation and unrelated paths untouched.
        if isinstance(value.get('limitations'), list):
            for index, limitation in enumerate(value['limitations']):
                if isinstance(limitation, str):
                    for directory in sorted(locations, key=len, reverse=True):
                        limitation = limitation.replace(directory, locations[directory])
                    value['limitations'][index] = limitation
        for execution in value['executions']:
            execution.pop('directory', None)
        value['executions'].sort(key=lambda row: (row.get('planSha256') or '', row.get('executionSummarySha256') or ''))
    elif name in ('calls', 'tasks'):
        for row in value:
            row.pop('execution', None)
            if name == 'calls':
                row.pop('path', None)
        value.sort(key=lambda row: (row['case'], row['repetition'], row['arm'], row.get('call', 0)))
    elif name == 'pairs':
        value.sort(key=lambda row: (row['case'], row['repetition']))
    elif name == 'cases':
        value.sort(key=lambda row: row['case'])
    return value


def first_difference(expected, actual, path):
    if type(expected) is not type(actual):
        return f'{path}: JSON types differ'
    if isinstance(expected, dict):
        if expected.keys() != actual.keys():
            return f'{path}: object keys differ'
        for key in expected:
            difference = first_difference(expected[key], actual[key], path + '.' + key)
            if difference:
                return difference
    elif isinstance(expected, list):
        if len(expected) != len(actual):
            return f'{path}: list lengths differ ({len(expected)} vs {len(actual)})'
        for index, (left, right) in enumerate(zip(expected, actual)):
            difference = first_difference(left, right, f'{path}[{index}]')
            if difference:
                return difference
    elif expected != actual:
        return f'{path}: committed and recomputed values differ'
    return None


def verify_group(group, executions, evidence, scripts, expected, temporary, reconciler, config=None):
    config = config or LEGACY_GROUPS[group]
    cases = contained(evidence, relative_path(config['cases'], group + '.cases'), group)
    if len(load_json(cases)) != config['caseCount']:
        raise ValueError(f'{group}: frozen case count changed')
    for execution in executions:
        plan = load_json(execution / 'plan.json')
        if any(plan.get(field) != config[field] for field in ('model', 'provider')):
            raise ValueError(f'{group}: mixed or unexpected model/provider')
    runners = [contained(scripts, relative_path(runner, group + '.runner'), group) for runner in config['runners']]
    output = temporary / ('recomputed-' + group)
    summary = reconciler.reconcile(cases, executions, output, runners)
    if summary.get('errors') != []:
        raise ValueError(f'{group}: global reconciliation errors: {summary.get("errors")}')
    if not summary.get('runnerHashChecked'):
        raise ValueError(f'{group}: frozen runner hashes were not checked')
    if ('inferenceConfigVersion' in config
            and summary.get('inferenceConfigVersion') != config['inferenceConfigVersion']):
        raise ValueError(f'{group}: unexpected inference configuration profile')
    for name in REPORTS:
        committed = normalize(name, load_json(expected / (name + '.json')))
        recomputed = normalize(name, load_json(output / (name + '.json')))
        difference = first_difference(committed, recomputed, group + '.' + name)
        if difference:
            raise ValueError(difference)
    calls = load_json(output / 'calls.json')
    return {key: summary[key] for key in (
                'attemptedCalls', 'uniqueGenerationIds', 'knownUsage', 'unknownUsageAttempts',
                'knownSubcounts', 'unknownSubcountAttempts', 'knownUsageFromFailedCalls',
                'knownUsageFromIncorrectAnswers', 'duplicateGenerationAttempts', 'unexecutedTasks',
                'validPairs', 'statusCounts', 'counterexamples')} | {
            'model': config['model'], 'provider': config['provider'],
            'inferenceConfigVersion': summary.get('inferenceConfigVersion'),
            'allCommittedReportsMatch': True,
            'reportedCallErrors': dict(Counter(error for call in calls for error in call['errors']))}


def verify(evidence, scripts, index, original_results=None, supplemental_results=None):
    evidence, scripts = evidence.resolve(), scripts.resolve()
    records, configs = read_index(index, evidence)
    report = {'status': 'PASS', 'offlineOnly': True, 'artifactIntegrityAndReconciliationOnly': True,
              'qualityVerdictsRemainInStatusCounts': True, 'archives': [], 'groups': {}}
    with tempfile.TemporaryDirectory(prefix='lean080-final-') as directory:
        temporary = Path(directory)
        groups = {group: [] for group in configs}
        for record in records:
            execution, proof = extract_verified(record, evidence, temporary / record['id'])
            groups[record['group']].append(execution)
            report['archives'].append(proof)
        for group, config in configs.items():
            expected = contained(evidence, relative_path(config['results'], group + '.results'), group)
            if group == 'original' and original_results is not None:
                expected = original_results
            if group == 'supplemental' and supplemental_results is not None:
                expected = supplemental_results
            reconciler = import_reconciler(scripts, config.get('reconciler', 'reconcile-new.py'))
            report['groups'][group] = verify_group(group, groups[group], evidence, scripts, expected, temporary, reconciler, config)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--evidence', required=True, type=Path)
    parser.add_argument('--scripts', required=True, type=Path)
    parser.add_argument('--index', type=Path, help='Defaults to EVIDENCE/raw/index.json')
    parser.add_argument('--original-results', type=Path, help='Defaults to EVIDENCE/results-original')
    parser.add_argument('--supplemental-results', type=Path, help='Defaults to EVIDENCE/results-supplemental')
    args = parser.parse_args()
    try:
        result = verify(args.evidence, args.scripts, args.index or args.evidence / 'raw/index.json',
                        args.original_results, args.supplemental_results)
    except (ValueError, OSError, KeyError, TypeError, zipfile.BadZipFile) as error:
        parser.exit(1, f'Final evidence verification failed: {error}\n')
    print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
