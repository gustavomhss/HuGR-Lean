#!/bin/bash
set -euo pipefail
python3 - <<'PY'
import os,socket
assert os.readlink('/proc/self/ns/net')!=os.environ['LEAN_DIAG_PARENT_NS']
assert sorted(x[1] for x in socket.if_nameindex())==['lo']
assert not any(x.split()[1]=='00000000' for x in open('/proc/net/route').read().splitlines()[1:] if len(x.split())>1)
print('GENERAL isolated namespace, loopback only; no provider credentials')
PY
npm run check
