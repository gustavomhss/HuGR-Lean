"""Prospective neutral runtime guard; no native process or network operation."""
import pathlib
import stat
import tempfile


def require_no_git_ancestor(directory):
    requested = pathlib.Path(directory)
    actual = requested.resolve(strict=True)
    if not actual.is_dir():
        raise ValueError('Neutral runtime must be an existing directory')
    checked = []
    for ancestor in [actual, *actual.parents]:
        marker = ancestor / '.git'
        try:
            marker.lstat()
        except FileNotFoundError:
            checked.append(str(ancestor))
        else:
            raise ValueError(f'Git ancestry makes the runtime non-neutral: {marker}')
    return {'directory': str(actual), 'checkedAncestors': checked, 'gitMarkersFound': []}


def create_fresh_runtime():
    # Deliberately ignore ambient TMPDIR and the checkout's evidence directory.
    parent = pathlib.Path('/tmp').resolve(strict=True)
    require_no_git_ancestor(parent)
    root = pathlib.Path(tempfile.mkdtemp(prefix='louis100-native-stop-', dir='/tmp'))
    proof = require_no_git_ancestor(root)
    actual = pathlib.Path(proof['directory'])
    if actual.parent != parent or root.is_symlink():
        raise ValueError('Fresh runtime is not directly under the explicit /tmp root')
    info = actual.stat()
    return {'schema': 'native-stop-neutral-runtime-1', 'runtimeRoot': str(actual),
            'creation': 'tempfile.mkdtemp with explicit dir=/tmp; never ambient TMPDIR',
            'identity': {'device': info.st_dev, 'inode': info.st_ino, 'uid': info.st_uid,
                         'gid': info.st_gid, 'mode': stat.S_IMODE(info.st_mode)},
            'ancestry': proof, 'expectedNativeProjectID': 'global',
            'disposition': 'fresh owned runtime retained; never reused or copied into another run'}
