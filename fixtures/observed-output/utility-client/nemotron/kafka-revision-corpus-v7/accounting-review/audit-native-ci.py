"""Read retained native CI artifacts only; writes the separate audit receipt beside this file."""
import hashlib
import json
import pathlib
import tarfile

BASE = pathlib.Path('/workspace/scratch/4a5060ca59f0')
OUT = pathlib.Path(__file__).resolve().parent


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def item(file):
    raw = file.read_bytes()
    return {'path': str(file), 'bytes': len(raw), 'sha256': digest(raw)}


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()


def changes(a, b, path=''):
    assert type(a) is type(b), path
    if isinstance(a, dict):
        assert list(a) == list(b), path
        return sum((changes(a[k], b[k], path + '/' + k) for k in a), [])
    if isinstance(a, list):
        assert len(a) == len(b), path
        return sum((changes(u, v, path + '/' + str(i)) for i, (u, v) in enumerate(zip(a, b))), [])
    return [] if a == b else [{'path': path, 'before': a, 'after': b, 'utf8Delta': len(compact(b)) - len(compact(a))}]


runs, builds, inputs, outputs = [], [], [], []
for short in ['fdc8252', '50a0f14']:
    root = BASE / ('kafka-revision-ci-' + short) / 'native'
    identity = json.loads((root / 'observed-candidate.json').read_bytes())
    report_file = root / 'observed-native/proof/report.json'
    report = json.loads(report_file.read_bytes())
    manifest_file = root / 'observed-utility/manifest.json'
    manifest = json.loads(manifest_file.read_bytes())
    archives = list(root.glob('observed-native/automatic-installed-*/*.tgz'))
    assert len(archives) == 1
    archive = archives[0]
    assert digest(archive.read_bytes()) == report['tarballSHA256']
    expected = {x['file']: x['sha256'] for x in manifest['candidate']['builtFiles']}
    with tarfile.open(archive) as tar:
        actual = {m.name.removeprefix('package/dist/'): digest(tar.extractfile(m).read())
                  for m in tar.getmembers() if m.isfile() and m.name.startswith('package/dist/') and m.name.endswith('.js')}
    assert len(expected) == len(actual) == 97 and actual == expected
    builds.append(actual)
    cases = []
    for row in report['reports']:
        folder = root / 'observed-native/proof' / row['case']
        files = {name: item(folder / name) for name in ['before.txt', 'after.txt', 'next-model.txt']}
        for name, prefix in [('before.txt', 'input'), ('after.txt', 'output'), ('next-model.txt', 'model')]:
            assert files[name]['bytes'] == row[prefix + 'Bytes']
            assert files[name]['sha256'] == row[prefix + 'SHA256']
        assert (folder / 'after.txt').read_bytes() == (folder / 'next-model.txt').read_bytes()
        cases.append({'case': row['case'], 'inputBytes': row['inputBytes'], 'outputBytes': row['outputBytes'],
                      'nextModelByteExact': True, 'files': files,
                      'independentReconstructionReportedByCI': row['independentReconstruction'],
                      'untouchedControl': row['untouchedControl']})
    folder = root / 'observed-native/proof/search-difference'
    inputs.append(json.loads((folder / 'before.txt').read_bytes()))
    outputs.append(json.loads((folder / 'after.txt').read_bytes()))
    runs.append({'candidate': identity['candidateSha'], 'sourceTree': identity['sourceTree'],
                 'runId': identity['runId'], 'identity': item(root / 'observed-candidate.json'),
                 'nativeReport': item(report_file), 'utilityManifest': item(manifest_file),
                 'package': item(archive), 'actualDistJSFiles': len(actual),
                 'actualDistMatchesOwnQualifiedManifest': True, 'builtTreeSHA256': manifest['candidate']['treeSHA256'],
                 'cases': cases})

assert builds[0] == builds[1]
assert runs[0]['sourceTree'] == runs[1]['sourceTree'] == 'cc96242d24a44fc9551daf9163ad0c600f330541'
delta = changes(*inputs)
expected_paths = {f'/matches/{i}/{field}' for i in range(9) for field in ['timestamp', 'headers/kafka-mcp-produced-at']}
assert {d['path'] for d in delta} == expected_paths
assert sum(d['utf8Delta'] for d in delta) == 3
columns = outputs[0]['matches']['columns']
assert columns == outputs[1]['matches']['columns']
header_index, timestamp_index = columns.index('headers'), columns.index('timestamp')
previous_header = outputs[0]['matches']['rows'][8][header_index]
new_header = outputs[1]['matches']['rows'][8][header_index]
assert len(compact(previous_header)) == 193 and new_header == []
for i in range(9):
    for j in range(len(columns)):
        if j == timestamp_index or (j == header_index and i in [0, 8]):
            continue
        assert outputs[0]['matches']['rows'][i][j] == outputs[1]['matches']['rows'][i][j]
assert outputs[0]['matches']['cellEncoding'] == outputs[1]['matches']['cellEncoding']
for key in outputs[0]:
    if key != 'matches':
        assert outputs[0][key] == outputs[1][key]
assert inputs[0]['matches'][8]['headers'] != inputs[0]['matches'][7]['headers']
assert inputs[1]['matches'][8]['headers'] == inputs[1]['matches'][7]['headers']

frozen = BASE / 'kafka-revision-client-bundle-v7'
frozen_input = frozen / 'prior/historical/inputs/fixtures/observed-output/kafka/native/difference.text.json'
frozen_view = frozen / 'views/kafka/difference.txt'
assert item(frozen_input)['bytes'] == 5684 and item(frozen_view)['bytes'] == 2280
receipt = {
    'scope': 'Read-only retained native CI byte/build comparison. No model, client, CI rerun or corpus semantic grading.',
    'runs': runs,
    'actual97DistJSFilesByteIdenticalAcrossPackages': True,
    'searchDifferenceInputChangesOnly': delta,
    'decomposition': {
        'inputBytes': {'before': 5681, 'after': 5684, 'delta': 3},
        'timestampLexemeDelta': 3,
        'timestampDetails': 'Row 2 timestamp loses one fractional digit (-1 B); row 8 gains .751 (+4 B). All other changed timestamp strings have equal lengths.',
        'lastRowHeaderBytes': {'before': 193, 'after': 2, 'delta': -191},
        'headerReason': 'Earlier run crossed 21:03:03Z to 21:03:04Z before the last record. New run produced every record at 21:36:57Z, so the last row header exactly equals the preceding row and is represented by [].',
        'outputBytes': {'before': 2277, 'after': 2089, 'delta': -188},
        'equation': '2277 + 3 - 191 = 2089',
        'allOtherReturnedFieldsAndNotationUnchanged': True,
    },
    'independentLexicalReconstruction': item(OUT / 'native-ci-oracle.json'),
    'frozenCampaignView': {'input': item(frozen_input), 'view': item(frozen_view),
        'note': 'The campaign uses the original frozen data, not either newly produced CI input. Its independently fixed 5684 -> 2280 bytes remain unchanged.'},
    'limitations': ['Native proof uses existing MCP plugin integration and a fixture model controller.',
        'This audit proves retained build equality, field changes, byte passage and lexical reconstruction; it does not grade real-model utility or prove global shell activation.'],
}
target = OUT / 'native-ci-byte-delta.json'
target.write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({'receipt': str(target), 'sha256': digest(target.read_bytes()), 'actualDistFiles': 97, 'outputDelta': -188}))
