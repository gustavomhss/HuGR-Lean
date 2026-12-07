#!/usr/bin/env python3
"""Bind independent lexical reversal to separately captured native HTTP bodies."""
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import sys

ORACLE_SHA = '900f53412334b26409dd2490b9e3f8de84bf3b967da60c11c17d788da7c4a77c'

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def unique(pairs):
    result = {}
    for key, value in pairs:
        assert key not in result, 'Duplicate metadata key'
        result[key] = value
    return result

def decode(raw):
    return json.loads(raw, object_pairs_hook=unique, parse_constant=lambda _: (_ for _ in ()).throw(ValueError('Nonstandard JSON')))

def main():
    assert len(sys.argv) == 2
    root = Path(sys.argv[1]); overall = decode((root / 'report.json').read_bytes())
    assert overall['pass'] is True and overall['externalModelCalls'] == 0 and overall['compressionClaim'] is False
    assert overall['sourceCommit'] == subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    assert [session['mode'] for session in overall['sessions']] == ['identity', 'probe', 'disabled']
    oracle_path = Path(__file__).with_name('reverse_probe.py'); assert digest(oracle_path.read_bytes()) == ORACLE_SHA
    spec = importlib.util.spec_from_file_location('independent_request_boundary_reader', oracle_path)
    oracle = importlib.util.module_from_spec(spec); sys.modules[spec.name] = oracle; spec.loader.exec_module(oracle)
    out = root / 'independent-reversal'; out.mkdir()
    checked = []
    for mode in ['identity', 'probe', 'disabled']:
        directory = root / mode
        report = decode((directory / 'report.json').read_bytes())
        assert report['pass'] is True and report['nativeToolCompletions'] == 2
        records_path = directory / 'boundary-records.jsonl'
        if mode == 'disabled':
            assert not records_path.exists() and report['boundaryRecords'] == 0
            assert report['fullBodyByteReconstruction'] is None
            assert len(report['requests']) == 3
            for request in report['requests']:
                assert request['boundaryOriginalObserved'] is False
                assert all(request[key] is None for key in ['originalBytes', 'originalSHA256',
                  'changed', 'exactIndependentReconstruction'])
            continue  # No boundary observer exists in this control; do not invent an observed B0.
        assert report['fullBodyByteReconstruction'] is True
        assert all(request['boundaryOriginalObserved'] is True for request in report['requests'])
        records = [decode(line) for line in records_path.read_bytes().splitlines()]
        assert len(records) == 3
        for index, record in enumerate(records, 1):
            wire = (directory / f'request-{index}.bin').read_bytes()
            http = decode((directory / f'http-{index}.json').read_bytes())
            original = record['original'].encode('utf8'); declared = record['forwarded'].encode('utf8')
            assert wire == declared and digest(wire) == http['requestSHA256'] and len(wire) == http['requestBytes']
            assert record['ordinal'] == index
            if mode == 'probe':
                restored, patches = oracle.restore_probe_body(wire)
                assert restored == original and len(patches) == index - 1
                assert len(wire) - len(original) == 17 * (index - 1)
            else:
                restored, patches = wire, []
                assert wire == original and record['changed'] is False
            (out / f'{mode}-{index}-original.bin').write_bytes(original)
            checked.append({'mode': mode, 'ordinal': index, 'originalSHA256': digest(original),
              'originalBytes': len(original), 'wireSHA256': digest(wire), 'wireBytes': len(wire),
              'prefixesRemoved': len(patches), 'wireEqualsDeclared': True, 'restoredEqualsOriginal': True})
    result = {'schema': 'request-context-independent-native-reversal-1', 'pass': True,
      'sourceCommit': overall['sourceCommit'], 'oracleSHA256': ORACLE_SHA, 'checkedRequests': checked,
      'identityBodies': 3, 'probeBodies': 3, 'disabledControlBodies': 3,
      'disabledBodiesHaveBoundaryObserver': False, 'externalModelCalls': 0,
      'compressionClaim': False, 'semanticAcceptance': None}
    (out / 'receipt.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'pass': True, 'identityExact': 3, 'probeExact': 3, 'disabledControl': 3}))

if __name__ == '__main__':
    main()
