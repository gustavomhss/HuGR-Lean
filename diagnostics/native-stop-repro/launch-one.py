#!/usr/bin/env python3
"""Run exactly one offline native diagnostic in an isolated user/net namespace.

No provider credentials, downloads, dependency installation, global data access,
P12 launcher import, campaign resume, or retry entry point exists here.
"""
import argparse
import datetime
import fcntl
import hashlib
import json
import os
import pathlib
import socket
import struct
import sys

sys.dont_write_bytecode = True
from runtime_guard import create_fresh_runtime, require_no_git_ancestor
from ci_network_bootstrap import (MECHANISM, read_identity, read_network, require_original_identity,
                                  require_dropped_identity, standard_fds)

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[1]
DEFAULT_NODE = '/tmp/l99-node24-official-runtime-20261206-uy3cxdo6/node-v24.22.3-linux-x64/bin/node'
DEFAULT_OPENCODE = '/tmp/l99-opencode-runtime-20261206/node_modules/opencode-linux-x64/bin/opencode'
DEFAULT_DEPENDENCIES = '/tmp/l99-native-dependency-installer-source-20261206-r2'


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def write(file, value):
    with file.open('x') as handle:
        handle.write(json.dumps(value, indent=2) + '\n')


def verify(node, opencode, dependencies, observer):
    expected_runtime = {
        node: 'a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01',
        opencode: '2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2',
    }
    for file, expected in expected_runtime.items():
        assert digest(file) == expected, f'Pinned runtime differs: {file}'
    pins = json.loads((REPO / 'fixtures/observed-output/contract-p12/admission/source-3ca6ca31/pins.json').read_bytes())
    assert pins['sourceTree'] == '78ee9ba04ac329c27ca20937eb1373f949d84be1'
    for name, expected in pins['sourcesSHA256'].items():
        assert digest(REPO / name) == expected, f'Qualified source differs: {name}'
    data = json.loads((HERE / 'input.json').read_bytes())
    assert len(data['user'].encode()) == 23712
    assert hashlib.sha256(data['user'].encode()).hexdigest() == '6c20d1abb773f983a2ca2c4ac870de6810753236fd37dfd7d206b7740fd29539'
    assert hashlib.sha256(data['system'].encode()).hexdigest() == 'd15b8a36d5de61e1b41bd4b5166b79515f78892391b5b57ae5891703c05172a3'
    manifest = json.loads((REPO / 'fixtures/observed-output/contract-p12/admission/source-3ca6ca31/manifest.json').read_bytes())
    assert data['originalConfig'] == manifest['configs']['current']
    assert data['provenance']['qualifiedMethodCommit'] == '3ca6ca31fd295cd8d313da84e31062392cf8b7be'
    assert data['provenance']['deliveredIntegrationCommit'] == '80c272530e37173669b3d5192e2d7b6d383e447d'
    assert dependencies.is_dir()
    observer_file = REPO / ('scripts/observed-output/utility-client-lifecycle.mjs' if observer == 'baseline'
                            else 'scripts/observed-output/native-stop-diagnostic/observer.mjs')
    assert observer_file.is_file(), f'Required known observer is absent: {observer_file}'
    process_file = REPO / ('scripts/observed-output/utility-client-lifecycle-process.mjs' if observer == 'baseline'
                           else 'scripts/observed-output/native-stop-diagnostic/process.mjs')
    assert process_file.is_file(), f'Required known process helper is absent: {process_file}'
    tmp_ancestry = require_no_git_ancestor('/tmp')
    return {'sourceFilesVerified': len(pins['sourcesSHA256']), 'historicalCandidateSourceTree': pins['sourceTree'],
            'inputSHA256': digest(HERE / 'input.json'), 'nodeSHA256': expected_runtime[node], 'openCodeSHA256': expected_runtime[opencode],
            'observer': observer, 'observerFile': str(observer_file), 'observerSHA256': digest(observer_file),
            'processFile': str(process_file), 'processSHA256': digest(process_file),
            'helperSHA256': {name: digest(HERE / name) for name in ['launch-one.py', 'run-one.mjs', 'owned-process-probe.mjs', 'resource-sampler.mjs', 'runtime_guard.py', 'ci_network_bootstrap.py', 'ci-network-identity.mjs']},
            'inputConfigMatchesFrozenManifest': True, 'explicitTmpAncestry': tmp_ancestry}


parser = argparse.ArgumentParser()
parser.add_argument('--verify-only', action='store_true')
parser.add_argument('--run-one-local-fixture', action='store_true')
parser.add_argument('--inside-user-net-namespace', action='store_true')
parser.add_argument('--inside-ci-network-namespace', action='store_true')
parser.add_argument('--isolation', choices=['user-net', 'ci-network-only'], default='user-net')
parser.add_argument('--out', type=pathlib.Path, default=HERE / 'run-1')
parser.add_argument('--parent-netns')
parser.add_argument('--node', type=pathlib.Path, default=DEFAULT_NODE)
parser.add_argument('--opencode', type=pathlib.Path, default=DEFAULT_OPENCODE)
parser.add_argument('--native-dependencies-root', type=pathlib.Path, default=DEFAULT_DEPENDENCIES)
parser.add_argument('--observer', choices=['baseline', 'diagnostic'], default='baseline')
args = parser.parse_args()
node, opencode, dependencies = args.node.resolve(), args.opencode.resolve(), args.native_dependencies_root.resolve()
verified = verify(node, opencode, dependencies, args.observer)
if args.verify_only:
    assert not args.run_one_local_fixture and not args.inside_user_net_namespace and not args.inside_ci_network_namespace
    print(json.dumps({'status': 'verified only; no OpenCode executed', 'isolation': args.isolation, **verified}, indent=2))
    sys.exit(0)
assert args.run_one_local_fixture, 'Explicit single local fixture launch flag is required'
out = args.out.resolve()
assert out.parent == HERE and out.name == 'run-1', 'Only the reserved single-run output is allowed'
python = pathlib.Path(sys.executable).resolve()
safe_env = {'PATH': f'{node.parent}:{python.parent}:/usr/bin:/bin', 'LANG': 'C.UTF-8', 'LC_ALL': 'C.UTF-8', 'TZ': 'UTC'}
assert not (args.inside_user_net_namespace and args.inside_ci_network_namespace)
assert not args.inside_user_net_namespace or args.isolation == 'user-net'
assert not args.inside_ci_network_namespace or args.isolation == 'ci-network-only'

if not args.inside_user_net_namespace and not args.inside_ci_network_namespace:
    original_identity = read_identity()
    if args.isolation == 'ci-network-only':
        require_original_identity(original_identity)
    out.mkdir(mode=0o700)  # Exactly once. Existing output is never overwritten or resumed.
    (out / 'supervision').mkdir()
    runtime = create_fresh_runtime()
    (pathlib.Path(runtime['runtimeRoot']) / 'tmp').mkdir()
    write(out / 'runtime-preparation.json', runtime)
    write(out / 'launch-intent.json', {'scope': 'one synthetic local fixture', 'campaign': 'P12 remains terminal STOP',
          'startedAtUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'argv': sys.argv, 'pid': os.getpid(), 'parentPID': os.getppid(),
          'isolation': args.isolation, 'originalIdentity': original_identity,
          'resume': {'node': str(node), 'opencode': str(opencode), 'nativeDependenciesRoot': str(dependencies), 'observer': args.observer},
          'parentNetns': os.readlink('/proc/self/ns/net'), 'parentUserns': os.readlink('/proc/self/ns/user'),
          'parentMntns': os.readlink('/proc/self/ns/mnt'), 'parentPidns': os.readlink('/proc/self/ns/pid'),
          'environmentKeysForwarded': sorted(safe_env), 'providerCredentialsForwarded': False, **verified})
    if args.isolation == 'ci-network-only':
        argv = ['/usr/bin/sudo', '-n', '--', '/usr/bin/python3', '-I', '-S', '-B', str(HERE / 'ci_network_bootstrap.py'), '--out', str(out)]
        os.execve(argv[0], argv, safe_env)
    argv = ['/usr/bin/unshare', '--user', '--map-root-user', '--net', str(python), str(HERE / 'launch-one.py'),
            '--run-one-local-fixture', '--inside-user-net-namespace', '--out', str(out),
            '--parent-netns', os.readlink('/proc/self/ns/net'), '--node', str(node), '--opencode', str(opencode),
            '--native-dependencies-root', str(dependencies), '--observer', args.observer]
    os.execve(argv[0], argv, safe_env)

bootstrap = None
launcher_identity = None
if args.isolation == 'ci-network-only':
    launch = json.loads((out / 'launch-intent.json').read_bytes())
    bootstrap = json.loads((out / 'ci-network-bootstrap.json').read_bytes())
    assert launch['isolation'] == args.isolation and bootstrap['isolation'] == args.isolation
    assert bootstrap['schema'] == 'native-stop-ci-network-bootstrap-1'
    assert bootstrap['bootstrapSHA256'] == verified['helperSHA256']['ci_network_bootstrap.py']
    assert bootstrap['originalIdentity'] == launch['originalIdentity']
    require_dropped_identity(bootstrap['droppedIdentity'], launch['originalIdentity'])
    launcher_identity = require_dropped_identity(read_identity(), launch['originalIdentity'])
    assert launcher_identity['pid'] == bootstrap['droppedIdentity']['pid'], 'Bootstrap did not exec the unprivileged launcher'
    assert bootstrap['inheritedFDsClosed'] is True and standard_fds()['0']['kind'] == 'devnull'
else:
    assert args.parent_netns and os.readlink('/proc/self/ns/net') != args.parent_netns, 'Network namespace was not replaced'
runtime = json.loads((out / 'runtime-preparation.json').read_bytes())
runtime_root = pathlib.Path(runtime['runtimeRoot'])
assert runtime_root.parent == pathlib.Path('/tmp').resolve() and not runtime_root.is_symlink()
assert runtime_root.name.startswith('louis100-native-stop-')
require_no_git_ancestor(runtime_root)
runtime_identity = runtime_root.stat()
assert runtime_identity.st_dev == runtime['identity']['device'] and runtime_identity.st_ino == runtime['identity']['inode']
if bootstrap:
    assert runtime_identity.st_uid == launcher_identity['uid'][0] and runtime_identity.st_gid == launcher_identity['gid'][0]
devices = pathlib.Path('/proc/net/dev').read_text()
interfaces = [line.split(':')[0].strip() for line in devices.splitlines() if ':' in line]
assert interfaces == ['lo'], f'Unexpected external interface: {interfaces}'
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as control:
    flags = struct.unpack('16sh', fcntl.ioctl(control.fileno(), 0x8913, struct.pack('16sh', b'lo', 0)))[1]
    if args.isolation == 'user-net':
        fcntl.ioctl(control.fileno(), 0x8914, struct.pack('16sh', b'lo', flags | 1))
    actual = struct.unpack('16sh', fcntl.ioctl(control.fileno(), 0x8913, struct.pack('16sh', b'lo', 0)))[1]
    assert actual & 1 and actual & 8, 'Loopback did not become UP'
routes4 = pathlib.Path('/proc/net/route').read_text()
routes6 = pathlib.Path('/proc/net/ipv6_route').read_text()
assert all(not line.strip() or line.startswith('Iface') or line.split()[0] == 'lo' for line in routes4.splitlines())
assert all(not line.strip() or line.split()[-1] == 'lo' for line in routes6.splitlines())
if bootstrap:
    assert read_network() == bootstrap['network'], 'Network isolation changed after dropping privileges'
write(out / 'network-isolation.json', {'netns': os.readlink('/proc/self/ns/net'), 'userns': os.readlink('/proc/self/ns/user'),
      'pidns': os.readlink('/proc/self/ns/pid'), 'mntns': os.readlink('/proc/self/ns/mnt'), 'isolation': args.isolation,
      'launcherIdentity': launcher_identity, 'bootstrapSHA256': bootstrap['bootstrapSHA256'] if bootstrap else None,
      'interfaces': interfaces, 'loopbackFlags': actual,
      'routesIPv4': routes4, 'routesIPv6': routes6, 'externalInterfaces': [],
      'mechanism': MECHANISM if bootstrap else 'fresh user and network namespaces; only loopback UP; no external interface or route',
      'ptrace': 'not used; local preparation probe returned EPERM; availability not tested in this run'})
safe_env['TMPDIR'] = str(runtime_root / 'tmp')
argv = [str(python), str(REPO / 'scripts/observed-output/codemode-process-supervisor.py'), str(out / 'supervision'),
        '75000', str(node), str(HERE / 'run-one.mjs'), str(opencode), str(dependencies), str(out), args.observer]
os.execve(argv[0], argv, safe_env)
