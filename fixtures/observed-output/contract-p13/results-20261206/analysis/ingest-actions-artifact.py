#!/usr/bin/env python3
"""Retain and verify one completed P13 Actions artifact; never execute its contents."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import stat
import urllib.request
import zipfile


def sha(data):
    return hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--metadata', required=True)
    parser.add_argument('--url-file', required=True)
    parser.add_argument('--out', required=True)
    args = parser.parse_args()
    meta = json.loads(Path(args.metadata).read_bytes())
    out = Path(args.out).absolute()
    assert not out.exists(), 'Fresh evidence root required'
    url = Path(args.url_file).read_text().strip()
    assert url.startswith('https://'), 'HTTPS artifact URL required'
    out.mkdir()
    with urllib.request.urlopen(url, timeout=60) as response:
        assert response.status == 200
        raw = response.read(512 * 1024 * 1024 + 1)
    assert len(raw) <= 512 * 1024 * 1024
    (out / 'artifact.zip').write_bytes(raw)
    assert len(raw) == meta['size_in_bytes'], 'Actions archive size mismatch'
    digest = meta.get('digest')
    if digest is not None:
        assert digest == 'sha256:' + sha(raw), 'Actions archive digest mismatch'
    retained = []
    credential_hits = []
    with zipfile.ZipFile(out / 'artifact.zip') as archive:
        names = set()
        for item in archive.infolist():
            p = PurePosixPath(item.filename)
            assert item.filename and not p.is_absolute() and '..' not in p.parts and '\\' not in item.filename
            assert item.filename not in names and not stat.S_ISLNK(item.external_attr >> 16)
            assert not item.is_dir(), 'Unexpected directory entry'
            names.add(item.filename)
            data = archive.read(item)
            retained.append({'file': item.filename, 'bytes': len(data), 'sha256': sha(data)})
            if re.search(rb'sk-or-v1-[A-Za-z0-9]{20,}', data):
                credential_hits.append(item.filename)
        assert 'upload-manifest.json' in names
        manifest = json.loads(archive.read('upload-manifest.json'))
        assert manifest['schema'] == 'contract-p13-upload-1'
        assert manifest['campaignID'] == 'P13-20261206-contract-replication-1'
        assert manifest['symlinksFollowed'] is False
        assert not manifest['sensitiveFilesWithheld'], 'Sensitive evidence was withheld; account for incompleteness'
        expected = {'upload-manifest.json'}
        for entry in manifest['files']:
            if entry['excluded']:
                continue
            name = entry['root'] + '/' + entry['path']
            assert name not in expected, 'Duplicate manifest entry'
            expected.add(name)
            data = archive.read(name)
            assert len(data) == entry['bytes'] and sha(data) == entry['sha256'], name
        assert names == expected, 'ZIP and upload inventory differ'
        assert not credential_hits, 'Credential-like material found; keep archive local and investigate without printing contents'
        archive.extractall(out / 'artifact')
    receipt = {
        'schema': 'contract-p13-actions-artifact-verification-1',
        'verifiedAt': datetime.now(timezone.utc).isoformat(),
        'artifactID': meta['id'], 'artifactName': meta['name'],
        'archiveBytes': len(raw), 'archiveSHA256': sha(raw),
        'actionsDigestMatched': digest is not None,
        'fileCount': len(retained), 'manifestInventoryExact': True,
        'safeMembers': True, 'symlinksFollowed': False,
        'sensitiveFilesWithheld': manifest['sensitiveFilesWithheld'],
        'credentialPatternMatches': len(credential_hits),
        'originalArchiveUnmodified': True, 'files': retained,
        'limitation': 'Local pattern scan is supplemental; it does not prove absence of every possible secret.'
    }
    (out / 'archive-verification.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps({k:v for k,v in receipt.items() if k != 'files'}, indent=2))


if __name__ == '__main__':
    main()
