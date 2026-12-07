#!/usr/bin/env python3
"""CI-only network namespace bootstrap. Standard library only; no project imports.

The privileged phase creates/configures only a private network namespace, then
drops every capability and identity privilege before executing the launcher.
Donor: HuGR-Lean (MIT), commit 4ca959b3d8a8412f4db32ca960e7ec945eaad31c,
diagnostics/native-stop-repro/ci_network_bootstrap.py. Changes: P13-only
output reservation, intent schema, reviewed launcher resume and CI metadata.
Importing this module defines guards only and performs no privileged operation.
"""
import argparse
import ctypes
import datetime
import errno
import fcntl
import hashlib
import json
import os
import pathlib
import re
import socket
import stat
import struct
import sys

CAP_KEYS = ('CapInh', 'CapPrm', 'CapEff', 'CapBnd', 'CapAmb')
NS_KEYS = ('net', 'user', 'mnt', 'pid')
MECHANISM = ('fresh network namespace; original user, mount and PID namespaces; '
             'runner identity with zero capabilities and no_new_privs; loopback only')
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CI_KEYS = ('GITHUB_ACTIONS', 'GITHUB_SHA', 'GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT',
           'GITHUB_REPOSITORY', 'GITHUB_WORKFLOW_REF', 'WORKFLOW_SHA', 'GITHUB_EVENT_NAME',
           'GITHUB_REF', 'RUNNER_OS')


def parse_identity_status(text):
    fields = dict(line.split(':', 1) for line in text.splitlines() if ':' in line)
    return {'uid': [int(x) for x in fields['Uid'].split()], 'gid': [int(x) for x in fields['Gid'].split()],
            'groups': [int(x) for x in fields['Groups'].split()],
            'capabilities': {key: fields[key].strip() for key in CAP_KEYS},
            'noNewPrivs': int(fields['NoNewPrivs'].strip())}


def read_identity():
    return {**parse_identity_status(pathlib.Path('/proc/self/status').read_text()),
            'pid': os.getpid(), 'parentPID': os.getppid(),
            'namespaces': {key: os.readlink(f'/proc/self/ns/{key}') for key in NS_KEYS}}


def require_original_identity(value):
    for key in ('uid', 'gid'):
        ids = value[key]
        assert len(ids) == 4 and all(type(item) is int and item > 0 and item == ids[0] for item in ids), f'Original {key} is not a non-root runner identity'
    for key in NS_KEYS:
        assert re.fullmatch(rf'{key}:\[\d+\]', value['namespaces'][key]), f'Invalid {key} namespace'
    return value


def require_network_namespaces(actual, original):
    for key in ('user', 'mnt', 'pid'):
        assert actual['namespaces'][key] == original['namespaces'][key], f'{key} namespace changed'
    assert re.fullmatch(r'net:\[\d+\]', actual['namespaces']['net'])
    assert actual['namespaces']['net'] != original['namespaces']['net'], 'Network namespace did not change'
    return actual


def require_dropped_identity(actual, original):
    require_original_identity(original)
    assert actual['uid'] == original['uid'] and actual['gid'] == original['gid'], 'Runner real/effective/saved/filesystem IDs differ'
    assert actual['groups'] == [], 'Supplementary groups remain'
    assert set(actual['capabilities']) == set(CAP_KEYS), 'Missing capability sets'
    for key in CAP_KEYS:
        assert re.fullmatch(r'[0-9a-fA-F]+', actual['capabilities'][key]) and int(actual['capabilities'][key], 16) == 0, f'{key} is not empty'
    assert actual['noNewPrivs'] == 1, 'no_new_privs is not set'
    return require_network_namespaces(actual, original)


def standard_fds():
    result = {}
    null_device = os.stat('/dev/null').st_rdev
    for fd in (0, 1, 2):
        value = os.fstat(fd)
        kind = 'pipe' if stat.S_ISFIFO(value.st_mode) else 'regular' if stat.S_ISREG(value.st_mode) else 'devnull' if stat.S_ISCHR(value.st_mode) and value.st_rdev == null_device else 'unsupported'
        assert kind != 'unsupported', f'Standard FD {fd} is not a pipe, regular file or /dev/null'
        result[str(fd)] = {'kind': kind}
    return result


def close_inherited_fds():
    standard_fds()  # Reject inherited sockets on all standard descriptors.
    null_fd = os.open('/dev/null', os.O_RDONLY | os.O_CLOEXEC)
    try:
        os.dup2(null_fd, 0, inheritable=True)
    finally:
        os.close(null_fd)
    for name in os.listdir('/proc/self/fd'):
        fd = int(name)
        if fd >= 3:
            try:
                os.close(fd)
            except OSError as error:
                if error.errno != errno.EBADF:
                    raise
    for name in os.listdir('/proc/self/fd'):
        if int(name) >= 3:
            try:
                os.fstat(int(name))
            except OSError as error:
                if error.errno != errno.EBADF:
                    raise
            else:
                raise AssertionError('A nonstandard inherited descriptor remains')
    result = standard_fds()
    assert result['0']['kind'] == 'devnull'
    return result


def read_network():
    interfaces = [line.split(':')[0].strip() for line in pathlib.Path('/proc/net/dev').read_text().splitlines() if ':' in line]
    assert interfaces == ['lo'], f'Unexpected network interface: {interfaces}'
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as control:
        flags = struct.unpack('16sh', fcntl.ioctl(control.fileno(), 0x8913, struct.pack('16sh', b'lo', 0)))[1]
    assert flags & 9 == 9, 'Loopback is not UP'
    routes4 = pathlib.Path('/proc/net/route').read_text()
    routes6 = pathlib.Path('/proc/net/ipv6_route').read_text()
    assert all(not line.strip() or line.startswith('Iface') or line.split()[0] == 'lo' for line in routes4.splitlines())
    assert all(not line.strip() or line.split()[-1] == 'lo' for line in routes6.splitlines())
    return {'interfaces': interfaces, 'loopbackFlags': flags, 'routesIPv4': routes4, 'routesIPv6': routes6}


class Kernel:
    def __init__(self):
        self.libc = ctypes.CDLL(None, use_errno=True)
        self.libc.prctl.argtypes = [ctypes.c_int, ctypes.c_ulong, ctypes.c_ulong, ctypes.c_ulong, ctypes.c_ulong]
        self.libc.prctl.restype = ctypes.c_int

    def checked(self, result, name):
        if result != 0:
            number = ctypes.get_errno()
            raise OSError(number, f'{name}: {os.strerror(number)}')

    def prctl(self, option, arg=0):
        self.checked(self.libc.prctl(option, arg, 0, 0, 0), f'prctl({option})')

    def unshare_network(self):
        self.checked(self.libc.unshare(0x40000000), 'unshare(CLONE_NEWNET)')

    def configure_loopback(self):
        interfaces = [line.split(':')[0].strip() for line in pathlib.Path('/proc/net/dev').read_text().splitlines() if ':' in line]
        assert interfaces == ['lo'], 'Refusing to configure a namespace with an external interface'
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as control:
            flags = struct.unpack('16sh', fcntl.ioctl(control.fileno(), 0x8913, struct.pack('16sh', b'lo', 0)))[1]
            fcntl.ioctl(control.fileno(), 0x8914, struct.pack('16sh', b'lo', flags | 1))
        return read_network()

    def clear_groups(self):
        os.setgroups([])

    def set_gid(self, gid):
        os.setresgid(gid, gid, gid)

    def clear_bounding(self):
        mask = int(read_identity()['capabilities']['CapBnd'], 16)
        for bit in range(mask.bit_length()):
            if mask & (1 << bit):
                self.prctl(24, bit)  # PR_CAPBSET_DROP, while CAP_SETPCAP remains effective.
        assert int(read_identity()['capabilities']['CapBnd'], 16) == 0

    def set_uid(self, uid):
        self.prctl(8, 0)  # PR_SET_KEEPCAPS off; no securebits/policy relaxation.
        os.setresuid(uid, uid, uid)

    def clear_capabilities(self):
        class Header(ctypes.Structure):
            _fields_ = [('version', ctypes.c_uint32), ('pid', ctypes.c_int)]
        class Data(ctypes.Structure):
            _fields_ = [('effective', ctypes.c_uint32), ('permitted', ctypes.c_uint32), ('inheritable', ctypes.c_uint32)]
        self.libc.capset.argtypes = [ctypes.POINTER(Header), ctypes.POINTER(Data)]
        self.libc.capset.restype = ctypes.c_int
        self.checked(self.libc.capset(ctypes.byref(Header(0x20080522, 0)), (Data * 2)()), 'capset(empty)')
        self.checked(self.libc.prctl(47, 4, 0, 0, 0), 'PR_CAP_AMBIENT_CLEAR_ALL')

    def set_no_new_privs(self):
        self.prctl(38, 1)


def isolate_and_drop(kernel, original, identity_reader=read_identity):
    """Injectable syscall boundary: offline tests use a fake, never a real Kernel."""
    require_original_identity(original)
    kernel.unshare_network()
    require_network_namespaces(identity_reader(), original)
    network = kernel.configure_loopback()
    kernel.clear_groups()
    kernel.set_gid(original['gid'][0])
    kernel.clear_bounding()
    kernel.set_uid(original['uid'][0])
    kernel.clear_capabilities()
    kernel.set_no_new_privs()
    dropped = require_dropped_identity(identity_reader(), original)
    return network, dropped


def read_owned_launch(out, caller_uid):
    directory_fd = os.open(out, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC)
    try:
        directory = os.fstat(directory_fd)
        assert stat.S_ISDIR(directory.st_mode) and directory.st_uid == caller_uid, 'Output is not owned by the sudo caller'
        intent_fd = os.open('launch-intent.json', os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC, dir_fd=directory_fd)
        with os.fdopen(intent_fd, 'rb') as handle:
            info = os.fstat(handle.fileno())
            assert stat.S_ISREG(info.st_mode) and info.st_uid == caller_uid, 'Launch intent is not a regular caller-owned file'
            return json.load(handle)
    finally:
        os.close(directory_fd)


def require_bootstrap_flags(flags, bytecode_disabled, debug_enabled):
    if flags.isolated != 1 or flags.no_site != 1 or flags.optimize != 0 or not bytecode_disabled or not debug_enabled:
        raise RuntimeError('Bootstrap requires Python -I -S -B with assertions enabled')


def resume_invocation(original, out):
    """Validate the reserved fixture arguments; no process or network activity."""
    resume = original['resume']
    assert set(resume) == {'node', 'opencode', 'nativeDependenciesRoot', 'nativeInstallationReceipt', 'bundle', 'out', 'expectedHead', 'endpointMetadata', 'endpointReceipt'}
    for name in ('node', 'opencode', 'nativeDependenciesRoot', 'nativeInstallationReceipt', 'bundle', 'out', 'endpointMetadata', 'endpointReceipt'):
        assert pathlib.Path(resume[name]).is_absolute()
    installation = pathlib.Path(resume['nativeInstallationReceipt'])
    assert '..' not in installation.parts and not installation.is_symlink() and installation.is_file(), 'Missing direct current native installation receipt'
    assert re.fullmatch(r'[0-9a-f]{40}', resume['expectedHead'])
    ci = original['ciContext']
    assert set(ci) == set(CI_KEYS) and all(isinstance(value, str) for value in ci.values())
    assert ci['GITHUB_ACTIONS'] == 'true' and ci['GITHUB_REPOSITORY'] == 'gustavomhss/HuGR-Lean'
    assert ci['GITHUB_RUN_ATTEMPT'] == '1' and re.fullmatch(r'[1-9][0-9]*', ci['GITHUB_RUN_ID'])
    assert ci['GITHUB_SHA'] == ci['WORKFLOW_SHA'] == resume['expectedHead']
    assert ci['RUNNER_OS'] == 'Linux' and ci['GITHUB_EVENT_NAME'] == 'push'
    assert ci['GITHUB_REF'] == 'refs/heads/codex/lean-contract-p13-20261206'
    assert ci['GITHUB_WORKFLOW_REF'] == f"gustavomhss/HuGR-Lean/.github/workflows/contract-p13-replication.yml@{ci['GITHUB_REF']}"
    assert str(out) == f"/tmp/louis100-p13-fixture-launch-{ci['GITHUB_RUN_ID']}-1"
    assert resume['out'] == f"/tmp/louis100-p13-fixture-{ci['GITHUB_RUN_ID']}-1"
    safe_env = {'PATH': f"{pathlib.Path(resume['node']).parent}:/usr/bin:/bin", 'LANG': 'C.UTF-8', 'LC_ALL': 'C.UTF-8', 'TZ': 'UTC', **ci}
    launcher = ROOT / 'fixtures/observed-output/contract-p13/planning/launch.py'
    assert hashlib.sha256(launcher.read_bytes()).hexdigest() == original['launcherSHA256']
    argv = ['/usr/bin/python3', '-I', '-S', '-B', str(launcher), '--mode', 'fixture',
            '--inside-ci-network-namespace', '--launcher-out', str(out), '--out', resume['out'],
            '--expected-head', resume['expectedHead'], '--node', resume['node'], '--opencode', resume['opencode'],
            '--native-dependencies-root', resume['nativeDependenciesRoot'],
            '--native-installation-receipt', resume['nativeInstallationReceipt'], '--bundle', resume['bundle'],
            '--endpoint-metadata', resume['endpointMetadata'], '--endpoint-receipt', resume['endpointReceipt']]
    return argv, safe_env


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=pathlib.Path, required=True)
    args = parser.parse_args()
    require_bootstrap_flags(sys.flags, sys.dont_write_bytecode, __debug__)
    assert os.getuid() == 0 and os.geteuid() == 0, 'This entry is only the sudo bootstrap'
    caller_uid, caller_gid = int(os.environ['SUDO_UID']), int(os.environ['SUDO_GID'])
    assert caller_uid > 0 and caller_gid > 0, 'The sudo caller must be an unprivileged runner'
    assert args.out.is_absolute() and re.fullmatch(r'/tmp/louis100-p13-fixture-launch-[1-9][0-9]*-1', str(args.out)), 'Only the P13 fixture reservation is accepted'
    started = datetime.datetime.now(datetime.timezone.utc).isoformat()
    original = read_owned_launch(args.out, caller_uid)
    assert original['schema'] == 'contract-p13-launch-intent-1'
    assert original['mode'] == 'fixture' and original['isolation'] == 'ci-network-only'
    identity = require_original_identity(original['originalIdentity'])
    assert caller_uid == identity['uid'][0] and caller_gid == identity['gid'][0], 'sudo caller differs from runner receipt'
    before = read_identity()
    assert before['namespaces'] == identity['namespaces'], 'Bootstrap entered unexpected namespaces before isolation'
    bootstrap_hash = hashlib.sha256(pathlib.Path(__file__).read_bytes()).hexdigest()
    assert bootstrap_hash == original['helperSHA256']['ci_network_bootstrap.py']
    close_inherited_fds()
    network, dropped = isolate_and_drop(Kernel(), identity)
    fds = close_inherited_fds()
    receipt = {'schema': 'contract-p13-ci-network-bootstrap-1', 'mode': 'fixture', 'isolation': 'ci-network-only', 'mechanism': MECHANISM,
               'startedAtUtc': started, 'completedAtUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
               'originalIdentity': identity, 'droppedIdentity': dropped, 'network': network,
               'pythonInitialization': {'isolated': sys.flags.isolated, 'noSite': sys.flags.no_site, 'bytecodeDisabled': sys.dont_write_bytecode, 'optimize': sys.flags.optimize},
               'inheritedFDsClosed': True, 'standardFDs': fds, 'bootstrapSHA256': bootstrap_hash}
    # This is the first write, after all privileges have been dropped and checked.
    with (args.out / 'ci-network-bootstrap.json').open('x') as handle:
        handle.write(json.dumps(receipt, indent=2) + '\n')
    argv, safe_env = resume_invocation(original, args.out)
    close_inherited_fds()
    os.execve(argv[0], argv, safe_env)


if __name__ == '__main__':
    main()
