"""Exercise actual tools on the frozen reports, without an inference provider."""
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tempfile

from pack import verify


def invoke(argv, home, data=b'', **extra):
    env = dict(PATH=os.environ['PATH'], HOME=str(home), NO_COLOR='1', LANG='C.UTF-8',
               XDG_DATA_HOME=str(home/'data'), XDG_CACHE_HOME=str(home/'cache'),
               XDG_CONFIG_HOME=str(home/'config'), DO_NOT_TRACK='1', RTK_TELEMETRY_DISABLED='1')
    return subprocess.run(argv, input=data, cwd=home, env={**env, **extra},
                          timeout=45, capture_output=True)


def mcp(binary, home, arguments):
    frames = [
        dict(id=1, method='initialize', params=dict(protocolVersion='2025-11-25',
             capabilities={}, clientInfo=dict(name='preflight', version='1'))),
        dict(method='notifications/initialized'),
        dict(id=2, method='tools/list', params={}),
        dict(id=3, method='tools/call', params=dict(name='lean_recall', arguments=arguments))]
    wire = ''.join(json.dumps(dict(jsonrpc='2.0', **f))+'\n' for f in frames)
    reply = invoke([binary, 'mcp'], home, wire.encode())
    reply.check_returncode()
    replies = {r['id']:r['result'] for r in map(json.loads, reply.stdout.splitlines())}
    assert replies[1]['serverInfo']['version'] == '0.16.2'
    assert [t['name'] for t in replies[2]['tools']] == ['lean_recall']
    assert not replies[3].get('isError')
    return replies[3]['content'][0]['text']


def probe(root, name, meta, home):
    raw = (root/(name+'.log')).read_bytes()
    command, code = meta['command'], meta['exit']
    lean, rtk = (str(Path(os.environ[key]).resolve()) for key in ('LEAN','RTK'))
    result = invoke([lean,'filter','--receipt','--complete','--command',command,
                     '--exit-code',str(code)], home, raw)
    result.check_returncode()
    if code:
        assert result.stdout == raw, name
    if result.stdout != raw:
        receipt = json.loads(result.stderr)
        rid = receipt['id']
        whole = invoke([lean,'recall',rid], home)
        whole.check_returncode()
        assert whole.stdout == raw, name
        page = invoke([lean,'recall',rid,'--lines','1'],home)
        page.check_returncode()
        answer = mcp(lean, home, dict(id=rid,lines='1'))
        assert answer.encode() == page.stdout == raw.splitlines()[0]
        if name == 'large':
            hit = json.loads(mcp(lean,home,dict(id=rid,test='legacy bookmarks',context=0)))
            assert hit['matchedLines']==1 and 'ok 7641 - legacy bookmarks' in hit['ranges'][0]['text']
    else:
        assert name != 'large'
    args = shlex.split(command)
    assert args[0] in ('node','go','cargo')
    # A single emitter in an otherwise empty PATH, no command string evaluation.
    directory = home/'bin'
    directory.mkdir()
    emitter = directory/args[0]
    emitter.write_text('#!/bin/sh\nprintf "%s\\n" "$@" >>argv\n/bin/cat "$REPORT"\nexit "$CODE"\n')
    emitter.chmod(0o700)
    extra = dict(PATH=str(directory), REPORT=str(root/(name+'.log')), CODE=str(code))
    baseline = invoke(args,home,**extra)
    assert baseline.stdout == raw and baseline.returncode == code and not baseline.stderr
    (home/'argv').unlink()
    wrapped = invoke([rtk]+(['test'] if args[0] in ('node','go') else [])+args, home, **extra)
    observed = (home/'argv').read_text().splitlines() if (home/'argv').exists() else []
    hint = re.search(rb'rtk recall ([a-f0-9]+)',wrapped.stdout+wrapped.stderr)
    recovery = None
    if hint:
        recalled = invoke([rtk,'recall',hint[1].decode(),'--full'], home)
        recovery = recalled.returncode == 0 and recalled.stdout == raw
    return dict(job=name, raw=len(raw), lean=len(result.stdout), receipt=len(result.stderr),
                rtk=len(wrapped.stdout)+len(wrapped.stderr), argv=observed, sourceExit=code,
                wrapperExit=wrapped.returncode, rtkFull=recovery,
                invoked=bool(observed), sameArgs=observed==args[1:])


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Assertions required')
    folder = Path(sys.argv[1]).resolve()
    verify(folder)
    rows = []
    for key, info in json.loads((folder/'manifest.json').read_text()).items():
        with tempfile.TemporaryDirectory() as tmp:
            row = probe(folder,key,info,Path(tmp))
            print(json.dumps(row),flush=True)
            rows.append(row)
    assert all(row['invoked'] for row in rows)
    assert all(row['sameArgs'] and row['sourceExit'] == row['wrapperExit'] for row in rows)
    assert all(row['rtkFull'] is not False for row in rows)
    assert any(row['rtkFull'] for row in rows)
