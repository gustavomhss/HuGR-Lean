import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

// Synthetic private-lifecycle checks; no inference, credentials or native runtime claim.
const bridge = String.raw`
import contextlib, importlib.util, io, json, os, stat, subprocess, sys, tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
sys.path.insert(0, str(Path.cwd() / 'scripts'))
spec = importlib.util.spec_from_file_location('smoke', Path.cwd() / 'scripts/gh-actions-openhands-smoke.py')
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)
request = json.load(sys.stdin)
canary = 'synthetic-private-provider-value'
with tempfile.TemporaryDirectory(prefix='lean-openhands-lifecycle-') as folder:
    root = Path(folder)
    home, area = root / 'home', root / 'area'
    home.mkdir(); area.mkdir()
    settings = home / '.openhands/agent_settings.json'
    with patch.object(smoke.Path, 'home', return_value=home), patch.dict(os.environ, {'OPENROUTER_API_KEY': canary}):
        if request['case'] in ('spawn-failure', 'timeout'):
            receipt = {}
            process = Mock(pid=123456, returncode=0)
            process.communicate.side_effect = [subprocess.TimeoutExpired('synthetic', 720), (b'', b'')]
            def spawn(*args, **kwargs):
                assert 'OPENROUTER_API_KEY' not in kwargs['env']
                assert stat.S_IMODE(settings.stat().st_mode) == 0o600
                assert json.loads(settings.read_text())['llm']['api_key'] == canary
                if request['case'] == 'spawn-failure':
                    raise OSError('synthetic spawn rejected')
                return process
            with patch.object(smoke.subprocess, 'Popen', side_effect=spawn), patch.object(smoke.os, 'killpg'):
                try:
                    smoke.model_run(SimpleNamespace(openhands_bin=Path('/synthetic/openhands')), {}, area, receipt)
                    raise AssertionError('failed runtime was accepted')
                except (OSError, smoke.ProofError) as error:
                    result = {'errorType': type(error).__name__, 'settingsRemoved': not settings.exists(),
                              'timedOut': receipt.get('inference', {}).get('timedOut')}
        elif request['case'] == 'settings-ownership':
            settings.parent.mkdir()
            with smoke.private_settings(settings, {'key': canary}):
                assert stat.S_IMODE(settings.stat().st_mode) == 0o600
            assert not settings.exists()
            settings.write_text('preexisting')
            try:
                with smoke.private_settings(settings, {'key': canary}):
                    raise AssertionError('existing settings overwritten')
            except FileExistsError:
                pass
            assert settings.read_text() == 'preexisting'
            settings.unlink()
            foreign = root / 'foreign'
            foreign.write_text('foreign')
            settings.symlink_to(foreign)
            try:
                with smoke.private_settings(settings, {'key': canary}):
                    raise AssertionError('symlink settings overwritten')
            except FileExistsError:
                pass
            assert settings.is_symlink() and foreign.read_text() == 'foreign'
            settings.unlink()
            with smoke.private_settings(settings, {'key': canary}):
                replacement = root / 'replacement'
                replacement.write_text('new owner')
                os.replace(replacement, settings)
            result = {'foreignReplacementPreserved': settings.read_text() == 'new owner'}
        elif request['case'] == 'artifact-overlap':
            env = {'XDG_CACHE_HOME': str(root / 'custom-cache')}
            smoke.private_paths_disjoint(area, root / 'evidence', env)
            rejected = 0
            for private in (area, home / '.openhands', home / '.cache/hugr-lean', root / 'custom-cache/gh'):
                for destination in (private, private / 'artifact', private.parent):
                    try:
                        smoke.private_paths_disjoint(area, destination, env)
                        raise AssertionError('private artifact overlap accepted')
                    except smoke.ProofError:
                        rejected += 1
            link = root / 'alias'
            settings.parent.mkdir()
            link.symlink_to(settings.parent, target_is_directory=True)
            try:
                smoke.private_paths_disjoint(area, link, env)
                raise AssertionError('symlink artifact overlap accepted')
            except smoke.ProofError:
                rejected += 1
            result = {'rejected': rejected}
        elif request['case'] == 'bytecode-setting':
            before = os.environ.get('PYTHONDONTWRITEBYTECODE')
            env = smoke.native_environment()
            assert env['PYTHONDONTWRITEBYTECODE'] == '1' and 'OPENROUTER_API_KEY' not in env
            assert os.environ.get('PYTHONDONTWRITEBYTECODE') == before
            module = area / 'native_cache_probe.py'
            module.write_text('answer = 42\n')
            command = [sys.executable, '-c', 'import sys,native_cache_probe; assert sys.dont_write_bytecode and native_cache_probe.answer == 42']
            checked = subprocess.run(command, env=env, cwd=area, capture_output=True, timeout=10)
            assert (checked.returncode, checked.stdout, checked.stderr) == (0, b'', b'')
            assert not (area / '__pycache__').exists()
            import py_compile
            cache = Path(py_compile.compile(str(module), doraise=True))
            existing = cache.read_bytes()
            checked = subprocess.run(command, env=env, cwd=area, capture_output=True, timeout=10)
            assert (checked.returncode, checked.stdout, checked.stderr) == (0, b'', b'') and cache.read_bytes() == existing
            assert module.read_text() == 'answer = 42\n'
            result = {'coldImportWroteNoCache': True, 'existingCacheUnchanged': True, 'parentEnvironmentUnchanged': True}
        elif request['case'] == 'progress-privacy':
            conversations, completions = root / 'conversations', root / 'completions'
            session = conversations / ('a' * 32)
            (session / 'events').mkdir(parents=True)
            completions.mkdir()
            (session / 'events/event-0.json').write_text(json.dumps({'kind': 'ActionEvent', 'tool_name': 'terminal',
                'action': {'command': smoke.COMMAND}, 'private': canary}))
            (completions / 'native').mkdir()
            log = completions / 'native/native.json'
            log.write_text(json.dumps({'response': {'model': smoke.MODEL, 'private': canary}}))
            first = smoke.native_progress(conversations, completions, set(), set())
            stale = smoke.native_progress(conversations, completions, {session}, {log})
            assert canary not in json.dumps(first) + json.dumps(stale)
            result = {'status': first['status'], 'qualification': first['qualification'],
                      'commands': first['exactCommand'], 'completions': first['successfulCompletions'],
                      'staleCommands': stale['exactCommand'], 'staleCompletions': stale['successfulCompletions']}
        elif request['case'] in ('progress-bounds', 'progress-shape'):
            conversations, completions = root / 'conversations', root / 'completions'
            session = conversations / ('a' * 32)
            (session / 'events').mkdir(parents=True)
            completions.mkdir()
            if request['case'] == 'progress-bounds':
                for index in range(101):
                    (session / 'events' / f'event-{index}.json').write_text(canary)
            else:
                (session / 'events/event-0.json').write_text(json.dumps({'kind': 'ActionEvent',
                    'tool_name': 'terminal', 'action': None, 'private': canary}))
            observed = smoke.native_progress(conversations, completions, set(), set())
            assert canary not in json.dumps(observed)
            assert observed['qualification'] is False and observed['status'] == 'unavailable'
            result = {key: observed[key] for key in ('eventFiles', 'completionFiles',
                      'eventCountWithinProofBounds', 'completionCountWithinProofBounds', 'unavailableStage')}
            if request['case'] == 'progress-shape':
                assert observed['recordsRead'] == 1 and observed['eventKinds']['ActionEvent'] == 1
        elif request['case'] == 'installation-verification':
            binary = root / 'tool/bin/openhands'
            binary.parent.mkdir(parents=True)
            python = binary.parent / 'python'
            python.symlink_to(sys.executable)
            accepted = {'verified': True, 'manifestDigest': 'a' * 64, 'files': 12}
            def verify(argv, env, cwd):
                assert argv[0:3] == [str(python), '-I', '-B']
                assert argv[-1] == '--verify' and argv[argv.index('--console') + 1] == str(binary)
                return SimpleNamespace(returncode=0, stdout=json.dumps(accepted).encode())
            with patch.object(smoke.base, 'execute', side_effect=verify):
                assert smoke.verify_native_installation(binary, root / 'evidence', {}, area) == accepted
            rejected = 0
            variants = [SimpleNamespace(returncode=1, stdout=canary.encode()),
                        SimpleNamespace(returncode=0, stdout=canary.encode())]
            for field, value in (('verified', False), ('files', True), ('manifestDigest', canary), ('private', canary)):
                invalid = {**accepted, field: value}
                variants.append(SimpleNamespace(returncode=0, stdout=json.dumps(invalid).encode()))
            for response in variants:
                with patch.object(smoke.base, 'execute', return_value=response):
                    try:
                        smoke.verify_native_installation(binary, root / 'evidence', {}, area)
                        raise AssertionError('invalid installation verification was accepted')
                    except smoke.ProofError as error:
                        assert canary not in str(error)
                        rejected += 1
            result = {'usesToolInterpreter': True, 'rejected': rejected}
        elif request['case'] == 'installation-diagnostic':
            names = ('bytecode', 'pythonSource', 'distributionMetadata', 'otherFiles', 'directories', 'symlinks', 'interpreter')
            baseline = {'manifestDigest': 'a' * 64, 'files': 6, 'bytes': 50,
                        'categories': {name: {'entries': 1, 'bytes': 0 if name in ('directories', 'symlinks') else 10,
                                              'sha256': 'b' * 64} for name in names}}
            current = json.loads(json.dumps(baseline))
            current['manifestDigest'] = 'c' * 64
            current['categories']['bytecode']['sha256'] = 'd' * 64
            diagnostic = {'schema': 'openhands-package-diagnostic-v1', 'stage': 'snapshot_comparison',
                          'qualification': False, 'rawUploaded': False, 'baseline': baseline, 'current': current,
                          'manifestMatches': False, 'changedCategories': ['bytecode']}
            record = {'verified': False, 'reason': 'native_package_provenance_unverified', 'diagnostic': diagnostic}
            encode = lambda value: json.dumps(value).encode()
            assert smoke.installation_failure_diagnostic(encode(record)) == diagnostic
            incomplete = json.loads(json.dumps(record))
            incomplete['diagnostic'].update(current=None, manifestMatches=None, changedCategories=None)
            assert smoke.installation_failure_diagnostic(encode(incomplete)) == incomplete['diagnostic']
            variants = [canary.encode(), b'x' * 32769, encode({**record, 'private': canary})]
            for fields in ({'stage': canary}, {'rawUploaded': True}, {'qualification': True},
                           {'manifestMatches': 0}, {'changedCategories': ['otherFiles']},
                           {'changedCategories': ['bytecode', 'bytecode']}, {'private': canary}):
                variants.append(encode({**record, 'diagnostic': {**diagnostic, **fields}}))
            for field, value in (('files', True), ('files', 7), ('bytes', -1), ('bytes', 51), ('manifestDigest', canary), ('private', canary)):
                changed = {**current, field: value}
                variants.append(encode({**record, 'diagnostic': {**diagnostic, 'current': changed}}))
            for fields in ({'entries': 100002}, {'bytes': 2147483649}, {'sha256': canary}, {'private': canary}):
                changed = json.loads(json.dumps(record))
                changed['diagnostic']['current']['categories']['bytecode'].update(fields)
                variants.append(encode(changed))
            unavailable = {'status': 'unavailable', 'qualification': False, 'rawUploaded': False}
            for value in variants:
                assert smoke.installation_failure_diagnostic(value) == unavailable
            binary = root / 'tool/bin/openhands'
            binary.parent.mkdir(parents=True)
            (binary.parent / 'python').symlink_to(sys.executable)
            sink = {}
            with patch.object(smoke.base, 'execute', return_value=SimpleNamespace(returncode=1, stdout=encode(record))):
                try:
                    smoke.verify_native_installation(binary, root / 'evidence', {}, area, sink)
                    raise AssertionError('diagnostic converted a failed integrity check to success')
                except smoke.ProofError:
                    pass
            assert sink == {'hostInstallationDiagnostic': diagnostic}
            result = {'rejectedPrivateOrInvalid': len(variants), 'failedGatePreserved': True,
                      'changedCategories': sink['hostInstallationDiagnostic']['changedCategories']}
        elif request['case'] == 'late-failure':
            evidence = root / 'evidence'
            def fail(_args, receipt, _area, _evidence):
                receipt['status'] = 'passed_compact_native_harness'
                receipt['compactHarnessSupport'] = 'qualified_native_tmux_terminal_only'
                receipt['nativeEvidenceVerifiedBeforeHostIntegrity'] = True
                receipt['proofStage'] = 'native_host_integrity'
                raise smoke.ProofError('synthetic final gate rejected')
            with patch.object(smoke, 'prove', side_effect=fail), patch.object(sys, 'argv',
                    ['smoke', 'node', '/synthetic/lean', '--openhands-bin', '/synthetic/openhands']), \
                    patch.dict(os.environ, {'EVIDENCE_DIR': str(evidence), 'CAPTURE_DIR': str(area)}), \
                    contextlib.redirect_stdout(io.StringIO()):
                try:
                    smoke.main()
                    raise AssertionError('main did not terminate')
                except SystemExit as error:
                    status = error.code
            receipt = json.loads((evidence / 'openhands-native-receipt.json').read_text())
            result = {'status': status, 'receiptStatus': receipt['status'], 'support': receipt['compactHarnessSupport'],
                      'verifiedEvidenceRetained': receipt['nativeEvidenceVerifiedBeforeHostIntegrity'],
                      'proofStage': receipt['proofStage'],
                      'viewPublished': (evidence / 'openhands-model-visible-first-screen.txt').exists()}
        else:
            raise AssertionError('unknown synthetic case')
    print(json.dumps(result))
`;

function probe(name: string): any {
  const result = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", bridge], {
    input: JSON.stringify({ case: name }), encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, "private lifecycle probe failed");
  assert.equal(result.stderr, "", "private lifecycle data reached stderr");
  assert.ok(!result.stdout.includes("synthetic-private-provider-value"));
  return JSON.parse(result.stdout);
}

test("native provider settings are removed when process startup fails", () => {
  assert.deepEqual(probe("spawn-failure"), { errorType: "OSError", settingsRemoved: true, timedOut: null });
});

test("a native timeout remains failed even after a clean termination response", () => {
  assert.deepEqual(probe("timeout"), { errorType: "ProofError", settingsRemoved: true, timedOut: true });
});

test("private settings are owner-only and never replace or delete another owner's file", () => {
  assert.deepEqual(probe("settings-ownership"), { foreignReplacementPreserved: true });
});

test("artifacts cannot contain or be contained by native private state", () => {
  assert.deepEqual(probe("artifact-overlap"), { rejected: 13 });
});

test("ordinary Python no-write configuration prevents new import caches and preserves existing bytes", () => {
  assert.deepEqual(probe("bytecode-setting"), { coldImportWroteNoCache: true,
    existingCacheUnchanged: true, parentEnvironmentUnchanged: true });
});

test("a late proof failure cannot publish a passing native receipt", () => {
  assert.deepEqual(probe("late-failure"), { status: 1, receiptStatus: "failed", support: "pending", viewPublished: false,
    verifiedEvidenceRetained: true, proofStage: "native_host_integrity" });
});

test("native progress keeps private text out and excludes preexisting evidence", () => {
  assert.deepEqual(probe("progress-privacy"), { status: "observed", qualification: false,
    commands: 1, completions: 1, staleCommands: 0, staleCompletions: 0 });
});

test("native diagnostics retain inventory when file bounds prevent private parsing", () => {
  assert.deepEqual(probe("progress-bounds"), { eventFiles: 101, completionFiles: 0,
    eventCountWithinProofBounds: false, completionCountWithinProofBounds: false,
    unavailableStage: "file_count_bound" });
});

test("native diagnostics identify a fixed malformed-record stage without private contents", () => {
  assert.deepEqual(probe("progress-shape"), { eventFiles: 1, completionFiles: 0,
    eventCountWithinProofBounds: false, completionCountWithinProofBounds: false,
    unavailableStage: "event_fields" });
});

test("native installation verification uses the tool interpreter and rejects untrusted metadata", () => {
  assert.deepEqual(probe("installation-verification"), { usesToolInterpreter: true, rejected: 6 });
});

test("failed host integrity retains only bounded inventory diagnostics and cannot qualify the harness", () => {
  assert.deepEqual(probe("installation-diagnostic"), { rejectedPrivateOrInvalid: 20,
    failedGatePreserved: true, changedCategories: ["bytecode"] });
});
