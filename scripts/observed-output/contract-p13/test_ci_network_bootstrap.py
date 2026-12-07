#!/usr/bin/env python3
"""Offline P13 guards; never instantiate Kernel, sudo, unshare or OpenCode.

Donor: HuGR-Lean MIT, 4ca959b3d8a8412f4db32ca960e7ec945eaad31c,
diagnostics/native-stop-repro/test_ci_network_bootstrap.py; same boundary tests
against the additive P13 bootstrap module.
"""
import errno
import json
import os
import pathlib
import stat
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
from ci_network_bootstrap import (CAP_KEYS, isolate_and_drop, require_dropped_identity, parse_identity_status,
                                  read_owned_launch, standard_fds, close_inherited_fds, require_bootstrap_flags)


def original():
    return {'uid': [1001] * 4, 'gid': [1001] * 4, 'groups': [1001, 998],
            'capabilities': {key: '0000000000000000' for key in CAP_KEYS}, 'noNewPrivs': 0,
            'namespaces': {'net': 'net:[1]', 'user': 'user:[2]', 'mnt': 'mnt:[3]', 'pid': 'pid:[4]'}}


def dropped():
    value = original()
    value.update(groups=[], noNewPrivs=1)
    value['namespaces']['net'] = 'net:[5]'
    return value


class FakeKernel:
    def __init__(self, denied=None):
        self.calls = []
        self.denied = denied

    def __getattr__(self, name):
        def called(*args):
            self.calls.append((name, args))
            if name == self.denied:
                raise PermissionError(f'{name} denied')
            if name == 'configure_loopback':
                return {'interfaces': ['lo'], 'loopbackFlags': 73, 'routesIPv4': '', 'routesIPv6': ''}
        return called


class BootstrapGuards(unittest.TestCase):
    def test_python_flags_fail_closed_without_assertions_or_isolation(self):
        valid = types.SimpleNamespace(isolated=1, no_site=1, optimize=0)
        require_bootstrap_flags(valid, True, True)
        for key in ('isolated', 'no_site', 'optimize'):
            flags = types.SimpleNamespace(**vars(valid))
            setattr(flags, key, 1 if key == 'optimize' else 0)
            with self.assertRaises(RuntimeError):
                require_bootstrap_flags(flags, True, True)
        with self.assertRaises(RuntimeError):
            require_bootstrap_flags(valid, False, True)
        with self.assertRaises(RuntimeError):
            require_bootstrap_flags(valid, True, False)

    def test_drop_order_and_complete_identity(self):
        kernel = FakeKernel()
        phase = iter([dropped(), dropped()])
        _, actual = isolate_and_drop(kernel, original(), lambda: next(phase))
        self.assertEqual(actual, dropped())
        self.assertEqual([name for name, _ in kernel.calls], ['unshare_network', 'configure_loopback', 'clear_groups',
                         'set_gid', 'clear_bounding', 'set_uid', 'clear_capabilities', 'set_no_new_privs'])

    def test_no_ioctl_when_namespace_did_not_change(self):
        kernel = FakeKernel()
        with self.assertRaisesRegex(AssertionError, 'Network namespace did not change'):
            isolate_and_drop(kernel, original(), original)
        self.assertEqual(kernel.calls, [('unshare_network', ())])

    def test_no_ioctl_when_other_namespace_changed(self):
        for key in ('user', 'mnt', 'pid'):
            with self.subTest(namespace=key):
                kernel = FakeKernel()
                value = dropped()
                value['namespaces'][key] = f'{key}:[99]'
                with self.assertRaises(AssertionError):
                    isolate_and_drop(kernel, original(), lambda: value)
                self.assertEqual(kernel.calls, [('unshare_network', ())])

    def test_denied_capability_stops_without_fallback(self):
        kernel = FakeKernel('clear_bounding')
        with self.assertRaises(PermissionError):
            isolate_and_drop(kernel, original(), dropped)
        self.assertEqual(kernel.calls[-1], ('clear_bounding', ()))
        self.assertNotIn('set_uid', [name for name, _ in kernel.calls])

    def test_every_capability_set_must_be_empty(self):
        for key in CAP_KEYS:
            with self.subTest(capability=key):
                value = dropped()
                value['capabilities'][key] = '0000000000000001'
                with self.assertRaisesRegex(AssertionError, key):
                    require_dropped_identity(value, original())

    def test_saved_filesystem_ids_groups_and_nnp_cannot_be_skipped(self):
        variants = []
        for key in ('uid', 'gid'):
            for index in range(4):
                value = dropped()
                value[key][index] = 0
                variants.append(value)
        value = dropped(); value['groups'] = [998]; variants.append(value)
        value = dropped(); value['noNewPrivs'] = 0; variants.append(value)
        for value in variants:
            with self.subTest(value=value):
                with self.assertRaises(AssertionError):
                    require_dropped_identity(value, original())

    def test_status_parser_preserves_all_four_ids_and_five_sets(self):
        text = 'Uid:\t1001 1001 1001 1001\nGid:\t1001 1001 1001 1001\nGroups:\t\nNoNewPrivs:\t1\n'
        text += ''.join(f'{key}:\t0000000000000000\n' for key in CAP_KEYS)
        parsed = parse_identity_status(text)
        self.assertEqual(parsed['uid'], [1001] * 4)
        self.assertEqual(parsed['gid'], [1001] * 4)
        self.assertEqual(parsed['groups'], [])
        self.assertEqual(parsed['noNewPrivs'], 1)
        self.assertEqual(set(parsed['capabilities']), set(CAP_KEYS))

    def test_owned_intent_read_rejects_symlink_before_json(self):
        with tempfile.TemporaryDirectory(prefix='ci-bootstrap-guard-', dir='/tmp') as directory:
            root = pathlib.Path(directory)
            target = root / 'target.json'
            target.write_text(json.dumps({'shouldNotBeRead': True}))
            (root / 'launch-intent.json').symlink_to(target)
            with self.assertRaises(OSError):
                read_owned_launch(root, os.getuid())

    def test_owned_output_read_rejects_directory_symlink(self):
        with tempfile.TemporaryDirectory(prefix='ci-bootstrap-guard-', dir='/tmp') as directory:
            root = pathlib.Path(directory)
            real = root / 'real'
            real.mkdir()
            (real / 'launch-intent.json').write_text('{}')
            alias = root / 'alias'
            alias.symlink_to(real, target_is_directory=True)
            with self.assertRaises(OSError):
                read_owned_launch(alias, os.getuid())

    def test_standard_socket_is_rejected_without_connecting(self):
        fake = types.SimpleNamespace(st_mode=stat.S_IFSOCK, st_rdev=0)
        with patch('ci_network_bootstrap.os.stat', return_value=types.SimpleNamespace(st_rdev=259)), patch('ci_network_bootstrap.os.fstat', return_value=fake):
            with self.assertRaisesRegex(AssertionError, 'Standard FD 0'):
                standard_fds()

    def test_all_inherited_fds_closed_and_stdin_replaced_using_fakes(self):
        valid = {'0': {'kind': 'devnull'}, '1': {'kind': 'pipe'}, '2': {'kind': 'regular'}}
        with patch('ci_network_bootstrap.standard_fds', return_value=valid), patch('ci_network_bootstrap.os.open', return_value=8), \
                patch('ci_network_bootstrap.os.dup2') as dup, patch('ci_network_bootstrap.os.close') as close, \
                patch('ci_network_bootstrap.os.listdir', side_effect=[['0', '1', '2', '9', '10'], ['0', '1', '2', '11']]), \
                patch('ci_network_bootstrap.os.fstat', side_effect=OSError(errno.EBADF, 'closed directory scan fd')):
            self.assertEqual(close_inherited_fds(), valid)
        dup.assert_called_once_with(8, 0, inheritable=True)
        self.assertEqual([call.args[0] for call in close.call_args_list], [8, 9, 10])


if __name__ == '__main__':
    unittest.main(verbosity=2)
