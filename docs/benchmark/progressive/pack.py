"""Offline controller inputs. Keep this file and the key outside model reach."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
ARMS = ("raw", "rtk", "lean-cli", "lean-mcp")
ORDERS = ((0, 1, 3, 2), (1, 2, 0, 3), (2, 3, 1, 0), (3, 0, 2, 1))
# Each phase is revealed only after the previous answer has been committed.
TASKS = [
    ("gate", ["core"], [
        ('Allow this job only if every test passed and none were skipped. Return {"pass":int,"skip":int,"allow":bool}.',
         {"pass":21,"skip":0,"allow":True})]),
    ("coverage", ["boundaries"], [
        ('How many tests passed and failed? Return {"passed":int,"failed":int}.', dict(passed=7, failed=0)),
        ('Did the CRLF check pass? Return its exact test title and duration in milliseconds as {"title":str,"ms":number}.',
         dict(title="line spans retain exact multibyte text, CRLF and unterminated final line", ms=1.215076))]),
    ("failure", ["go-failure"], [
        ('Which test failed and what source location emitted the failure sentinel? Return {"test":str,"location":"file:line"}.',
         dict(test="TestNativeFailureContext", location="failure_test.go:6")),
        ('Give the diagnostic payload following HUGR_GO_FAILURE_CONTEXT, excluding the colon and leading space. Return {"context":str}.',
         dict(context="café 🧭"))]),
    ("cluster", ["batch"], [
        ('How many distinct tests failed? Return {"failed":int}.', dict(failed=100)),
        ('Group failed tests by the application error code in their exception message. Count each test once. Return {"counts":{"code":int}}.',
         dict(counts={"E_CURRENCY":47,"E_TAX":32,"E_STOCK":21}))]),
    ("cascade", ["pipeline"], [
        ('Count failed tests and identify the first failed test in report order. Return {"failed":int,"first":str}.',
         dict(failed=13, first="load exchange table")),
        ('Follow the dependency messages. Give the originating application error code, its missing resource and number of downstream failures as {"cause":str,"resource":str,"downstream":int}.',
         dict(cause="E_TABLE_MISSING", resource="rates-2026.csv", downstream=12))]),
    ("regression", ["published", "candidate"], [
        ('In published, give the failing test name and assertion error code as {"test":str,"code":str}.',
         dict(test="summarize default Node spec output", code="ERR_ASSERTION")),
        ('What booleans did the assertion compare? Give {"actual":bool,"expected":bool}.',
         dict(actual=False, expected=True)),
        ('Check candidate for the same test. Give its duration in ms and total suite passes as {"ms":number,"passed":int}.',
         dict(ms=62.339231, passed=2))]),
    ("slowest", ["core", "boundaries"], [
        ('Find the five slowest individual passing tests across both jobs. Give their exact durations in ms, descending, as {"ms":[number]}.',
         dict(ms=[50.955915,10.297939,2.002978,1.70132,1.326061])),
        ('Which job and exact test title ranked third? Return {"job":str,"title":str}.',
         dict(job="boundaries",title="generator scans only the first requested line of a huge input"))]),
    ("audit", ["cargo-warning", "go-cold"], [
        ('Does the Cargo job pass a zero-warning gate? Give the unused function and first warning location as {"allow":bool,"function":str,"location":"file:line:column"}.',
         {"allow":False,"function":"original_unused_warning_sentinel","location":"src/lib.rs:2:4"}),
        ('Check go-cold too. Give the skipped test and the exact text after HUGR_GO_SKIP_SENTINEL, excluding the colon and leading space, as {"test":str,"reason":str}.',
         dict(test="TestNativeUnicodeSkipReason",reason="indisponível café 🧭"))]),
]
STRESS = ("large", ["large"], [
    ('How many tests passed and failed? Return {"passed":int,"failed":int}.', dict(passed=10000, failed=0)),
    ('Which numbered passing test checks legacy bookmarks? Return {"ordinal":int}.', dict(ordinal=7641))])


def judge(task, answers, observed):
    _, jobs, phases = task
    def strict(a, b):
        if type(a) is dict and type(b) is dict:
            return a.keys() == b.keys() and all(strict(a[k], b[k]) for k in a)
        if type(a) is list and type(b) is list:
            return len(a) == len(b) and all(strict(x, y) for x, y in zip(a, b))
        return type(a) is type(b) and a == b
    return set(jobs) <= set(observed) and strict(answers, [answer for _, answer in phases])


def schedule(tasks):
    return [dict(task=task[0], repetition=rep+1, position=slot+1, arm=ARMS[index])
            for rep in range(4) for i, task in enumerate(tasks)
            for slot, index in enumerate(ORDERS[(rep+i) % 4])]


def captures():
    data = json.loads((HERE.parent / 'agent-tasks/repository/captures.json').read_text())
    reports = {k:(v["command"], v["status"], v["original"].encode())
               for k,v in data["captures"].items()}
    for job, folder in [('go-failure','go/captures/failure'), ('go-cold','go/captures/cold'),
                        ('cargo-warning','cargo/warning')]:
        path = ROOT / 'fixtures/utility' / folder
        meta = json.loads((path/'receipt.json').read_text())
        reports[job] = (meta['command'],meta['exitCode'],(path/'original.log').read_bytes())
    return reports


def generate(job):
    with tempfile.TemporaryDirectory() as tmp:
        name = job + '.cjs'
        Path(tmp, name).write_bytes((HERE / 'workload.cjs').read_bytes())
        cmd = ['node','--test','--test-reporter=tap',name]
        p = subprocess.run(cmd, cwd=tmp, capture_output=True, timeout=180,
                           env={'PATH':os.environ['PATH'],'HOME':tmp,'NO_COLOR':'1'})
        expected = {'large':0,'batch':100,'pipeline':13}[job]
        assert not p.stderr and p.returncode == int(expected > 0)
        assert f'# fail {expected}\n'.encode() in p.stdout
        if job == 'large':
            assert b'# pass 10000\n' in p.stdout and b'ok 7641 - legacy bookmarks\n' in p.stdout
        elif job == 'batch':
            counts = Counter(x.split()[1].strip("'") for x in p.stdout.decode().splitlines()
                             if x.strip().startswith('error: '))
            assert counts == TASKS[3][2][1][1]['counts'], counts
        else:
            assert b'not ok 1 - load exchange table' in p.stdout
            assert p.stdout.count(b'E_DEPENDENCY') == 12 and b'E_TABLE_MISSING rates-2026.csv' in p.stdout
        return ' '.join(cmd), p.returncode, p.stdout


def build(out):
    out.mkdir(exist_ok=False, mode=0o700)
    assert subprocess.check_output(['node','-v']).strip() == b'v22.17.1'
    reports = captures()
    for job in ('batch','pipeline','large'):
        reports[job] = generate(job)
    manifest = {}
    for job, (cmd, status, raw) in reports.items():
        (out / (job + '.log')).write_bytes(raw)
        manifest[job] = dict(command=cmd, exit=status, bytes=len(raw), sha256=sha256(raw).hexdigest())
    for name, data in [('manifest',manifest),('schedule',schedule(TASKS)),('stress',schedule([STRESS]))]:
        (out / (name + '.json')).write_text(json.dumps(data, indent=2) + '\n')
    verify(out)


def verify(out):
    data = (out/'manifest.json').read_bytes()
    digest = sha256(data).hexdigest()
    if 'STUDY_MANIFEST_SHA256' in os.environ:
        assert digest == os.environ['STUDY_MANIFEST_SHA256'], 'Unexpected study manifest'
    manifest = json.loads(data)
    assert set(manifest) == {j for _,jobs,_ in TASKS+[STRESS] for j in jobs}
    for job, meta in manifest.items():
        raw = (out/(job+'.log')).read_bytes()
        assert len(raw)==meta['bytes'] and sha256(raw).hexdigest()==meta['sha256']
    for name,tasks in [('schedule',TASKS),('stress',[STRESS])]:
        assert json.loads((out/(name+'.json')).read_text()) == schedule(tasks)
    print('Verified', len(manifest), 'inputs. Pin manifest SHA-256:',digest)


def check():
    reports = captures()
    assert len(reports) == 7 and sum(bool(x[1]) for x in reports.values()) == 2
    assert len(schedule(TASKS)) == 128 and len(schedule([STRESS])) == 16
    for task in TASKS+[STRESS]:
        rows = [r for r in schedule(TASKS+[STRESS]) if r['task']==task[0]]
        assert len(set((r['arm'],r['position']) for r in rows))==16
        truth = [a for _,a in task[2]]
        assert judge(task,truth,task[1]) and not judge(task,truth,[])
        assert not judge(task,truth[:-1],task[1])
        for i in range(len(truth)):
            bad = truth.copy()
            bad[i] = {}
            assert not judge(task,bad,task[1])
    assert not judge(TASKS[0],[{'pass':21,'skip':False,'allow':True}],['core'])
    print('Schedule and judge checked. No inference.')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Assertions required')
    check()
    if sys.argv[1:] == ['check']:
        pass
    elif len(sys.argv)==3 and sys.argv[1] in ('build','verify'):
        {'build':build,'verify':verify}[sys.argv[1]](Path(sys.argv[2]))
    else:
        raise SystemExit('pack.py check | build NEW_DIRECTORY | verify DIRECTORY')
