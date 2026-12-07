import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

// Synthetic package-integrity protocol checks; no installation or model call.
const bridge = String.raw`
import base64, contextlib, csv, hashlib, importlib.util, io, json, os, sys, tempfile, zipfile
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('package_proof', Path.cwd()/'scripts/gh-actions-openhands-package.py')
m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
request=json.load(sys.stdin)
canary='synthetic-private-package-content'
with tempfile.TemporaryDirectory(prefix='lean-package-proof-') as folder:
    area=Path(folder); root=area/'venv'; site=root/'lib/python3.12/site-packages'; site.mkdir(parents=True)
    binary=area/'runtime-python'; binary.write_bytes(b'synthetic interpreter')
    (root/'bin').mkdir(); (root/'bin/python').symlink_to(binary)
    console=root/'bin/openhands'
    body=b'synthetic standard console body\n'
    console.write_bytes(b'#!'+str(root/'bin/python').encode()+b'\n'+body); console.chmod(0o755)
    dirs={}
    for name,version in [('openhands','1.16.0'),('openhands-sdk','1.21.0'),('openhands-tools','1.21.0'),
                         ('openhands-workspace','1.11.1'),('libtmux','0.53.0'),('litellm','1.83.14')]:
        prefix=name.replace('-','_'); info=site/f'{prefix}-{version}.dist-info'; info.mkdir(); dirs[name]=info
        package=site/prefix; package.mkdir(); source=package/'__init__.py'; source.write_text(canary)
        meta=info/'METADATA'; meta.write_text(f'Metadata-Version: 2.1\nName: {name}\nVersion: {version}\n')
        paths=[source,meta]
        if name=='openhands':
            entry=info/'entry_points.txt'; entry.write_text('[console_scripts]\nopenhands = openhands_cli.entrypoint:main\n')
            paths += [entry,console]
        record=info/'RECORD'
        with record.open('w',newline='') as stream:
            writer=csv.writer(stream)
            for path in paths:
                data=path.read_bytes(); digest=base64.urlsafe_b64encode(hashlib.sha256(data).digest()).decode().rstrip('=')
                writer.writerow([os.path.relpath(path,site),'sha256='+digest,len(data)])
            writer.writerow([os.path.relpath(record,site),'',''])
    evidence=area/'evidence'; evidence.mkdir()
    env={'CANDIDATE_SHA':'a'*40,'GITHUB_RUN_ID':'42','GITHUB_RUN_ATTEMPT':'1'}
    with patch.object(sys,'prefix',str(root)), patch.object(sys,'base_prefix',str(area/'base')), \
         patch.object(sys,'executable',str(root/'bin/python')), patch.object(sys,'version','3.12.16 synthetic'), \
         patch.object(m.sysconfig,'get_path',return_value=str(site)), patch.object(m,'CONSOLE_BODY_SHA',m.sha(body)), \
         patch.dict(os.environ,env):
        original,distributions,inventory=m.inspect_installation(console)
        baseline={**original,'wheels':[{**m.wheel_identity(pin),'verifiedInstalledFiles':1} for pin in m.WHEELS]}
        m.verify_snapshot(original,baseline)
        rejected=0
        def reject(call):
            global rejected
            try: call()
            except m.PackageError: rejected+=1
            else: raise AssertionError('changed package accepted')
        if request['case']=='manifest':
            changed=site/'extra.py'; changed.write_text(canary)
            current,_,_=m.inspect_installation(console); reject(lambda:m.verify_snapshot(current,baseline)); changed.unlink()
            bytecode=site/'cache.pyc'; bytecode.write_bytes(b'first')
            before,_,_=m.inspect_installation(console); bytecode.write_bytes(b'other')
            after,_,_=m.inspect_installation(console); assert before['manifestDigest']!=after['manifestDigest']; bytecode.unlink()
            binary.write_bytes(b'changed interpreter')
            current,_,_=m.inspect_installation(console); reject(lambda:m.verify_snapshot(current,baseline))
            assert current['manifestDigest']!=original['manifestDigest']
            result={'rejected':rejected,'bytecodeTracked':True,'interpreterTracked':True}
        elif request['case']=='records':
            source=site/'openhands/__init__.py'; saved=source.read_bytes(); source.write_text('changed')
            reject(lambda:m.inspect_installation(console)); source.write_bytes(saved)
            meta=dirs['libtmux']/'METADATA'; saved=meta.read_bytes(); meta.write_text('Metadata-Version: 2.1\nName: libtmux\nVersion: 9.0\n')
            dependency_record=dirs['libtmux']/'RECORD'; record_saved=dependency_record.read_text()
            entries=list(csv.reader(io.StringIO(record_saved)))
            for entry in entries:
                if entry[0]==os.path.relpath(meta,site):
                    entry[1]='sha256='+base64.urlsafe_b64encode(hashlib.sha256(meta.read_bytes()).digest()).decode().rstrip('=')
                    entry[2]=str(len(meta.read_bytes()))
            with dependency_record.open('w',newline='') as stream: csv.writer(stream).writerows(entries)
            reject(lambda:m.inspect_installation(console)); meta.write_bytes(saved); dependency_record.write_text(record_saved)
            record=dirs['openhands']/'RECORD'; saved=record.read_text(); record.write_text(saved.replace('sha256=','sha512=',1))
            reject(lambda:m.inspect_installation(console)); record.write_text(saved)
            result={'rejected':rejected}
        elif request['case']=='console':
            saved=console.read_bytes(); console.write_bytes(saved+b'changed')
            reject(lambda:m.inspect_installation(console)); console.write_bytes(saved)
            console.unlink(); console.symlink_to(binary); reject(lambda:m.inspect_installation(console))
            result={'rejected':rejected}
        elif request['case']=='wheel':
            relative='openhands/__init__.py'; payload=(site/relative).read_bytes()
            data=io.BytesIO()
            with zipfile.ZipFile(data,'w') as archive: archive.writestr(relative,payload)
            blob=data.getvalue(); expected={'bytes':len(blob),'sha256':m.sha(blob)}
            proof=m.verify_wheel(blob,expected,distributions['openhands'],inventory)
            reject(lambda:m.verify_wheel(blob+b'x',expected,distributions['openhands'],inventory))
            wrong=dict(inventory); wrong[site/relative]=(m.sha(b'changed'),len(payload))
            reject(lambda:m.verify_wheel(blob,expected,distributions['openhands'],wrong))
            result={'rejected':rejected,'verifiedFiles':proof['verifiedInstalledFiles']}
        elif request['case']=='readonly':
            destination=evidence/m.PROVENANCE; data=m.canonical(baseline)+b'\n'; destination.write_bytes(data)
            before=destination.stat().st_mtime_ns
            output=io.StringIO()
            with patch.object(sys,'argv',['package','--console',str(console),'--evidence-dir',str(evidence),'--verify']), \
                 patch.object(m.urllib.request,'urlopen',side_effect=AssertionError('verify attempted network')), \
                 contextlib.redirect_stdout(output): m.main()
            value=json.loads(output.getvalue())
            assert set(value)=={'verified','manifestDigest','files'} and value['verified'] is True
            assert value['manifestDigest']==original['manifestDigest']
            assert destination.read_bytes()==data and destination.stat().st_mtime_ns==before
            assert canary not in output.getvalue()
            result={'verified':True,'unchanged':True,'fixedKeys':True}
        elif request['case']=='ci-and-baseline':
            changed={**baseline,'candidateSha':'b'*40}; reject(lambda:m.verify_snapshot(original,changed))
            changed={**baseline,'wheels':[dict(row) for row in baseline['wheels']]}; changed['wheels'][0]['sha256']='b'*64
            reject(lambda:m.verify_snapshot(original,changed))
            with patch.dict(os.environ,{'GITHUB_RUN_ID':canary}): reject(m.ci_identity)
            result={'rejected':rejected}
        elif request['case']=='unsafe':
            link=site/'escape'; link.symlink_to(area,target_is_directory=True)
            reject(lambda:m.inspect_installation(console)); link.unlink()
            fifo=site/'fifo'; os.mkfifo(fifo); reject(lambda:m.inspect_installation(console)); fifo.unlink()
            with patch.object(m.os,'scandir',side_effect=PermissionError(canary)):
                reject(lambda:m.inspect_installation(console))
            result={'rejected':rejected}
        elif request['case']=='overlap':
            for destination in (root,area):
                output=io.StringIO()
                with patch.object(sys,'argv',['package','--console',str(console),'--evidence-dir',str(destination)]), \
                     patch.object(m.urllib.request,'urlopen') as network, contextlib.redirect_stdout(output):
                    try: m.main()
                    except SystemExit as error: assert error.code==1
                    else: raise AssertionError('overlapping artifact accepted')
                assert network.call_count==0 and not (destination/m.PROVENANCE).exists()
                assert json.loads(output.getvalue())=={'verified':False,'reason':'native_package_provenance_unverified'}
                rejected+=1
            result={'rejected':rejected}
        else: raise AssertionError('unknown case')
    print(json.dumps(result))
`;

function probe(name: string): unknown {
  const result = spawnSync("python3", ["-I", "-B", "-c", bridge], {
    input: JSON.stringify({ case: name }), encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, "synthetic package provenance check failed");
  assert.equal(result.stderr, "", "private package data reached stderr");
  assert.ok(!result.stdout.includes("synthetic-private-package-content"));
  return JSON.parse(result.stdout);
}

const options = { skip: process.platform !== "linux" };
test("package manifest binds added files, bytecode, and the actual interpreter", options, () => {
  assert.deepEqual(probe("manifest"), { rejected: 2, bytecodeTracked: true, interpreterTracked: true });
});
test("installed RECORD and pinned dependency versions reject changed package files", options, () => {
  assert.deepEqual(probe("records"), { rejected: 3 });
});
test("the installed console remains the verified ordinary entrypoint", options, () => {
  assert.deepEqual(probe("console"), { rejected: 2 });
});
test("trusted wheel digest and wheel-to-install comparison both fail closed", options, () => {
  assert.deepEqual(probe("wheel"), { rejected: 2, verifiedFiles: 1 });
});
test("verification is read-only and emits only fixed bounded proof metadata", options, () => {
  assert.deepEqual(probe("readonly"), { verified: true, unchanged: true, fixedKeys: true });
});
test("package provenance binds the same CI identity and official wheel identities", options, () => {
  assert.deepEqual(probe("ci-and-baseline"), { rejected: 3 });
});
test("package inventory rejects external symlinks and special files without reading them", options, () => {
  assert.deepEqual(probe("unsafe"), { rejected: 3 });
});
test("package provenance rejects evidence inside or containing the tool environment", options, () => {
  assert.deepEqual(probe("overlap"), { rejected: 2 });
});
