#!/usr/bin/env python3
"""Focused deterministic preparation checks using authorized, already-completed Q2 bytes.
No simulated CI receipt is authority; fixtures never leave the private worktree.
"""
import argparse, copy, datetime, fnmatch, hashlib, json, pathlib, shutil, subprocess, sys, tarfile, tempfile, zipfile, yaml
import public_ci_source_first as gate
from native_archive import Q2_NATIVE, Q2_PROVENANCE, validate_builder, regular_inventory, facts, write_json
from source_material import tar_kit
from source_delivery_stage import file_facts, audit_kit
P=pathlib.Path
D=P(__file__).resolve().parent
ROOT=gate.ROOT
T=ROOT/'docs/benchmark/lean-public-ci-preparation'
passed=[];rejected=[]
def assert_reject(name,fn):
    try:fn()
    except (ValueError,KeyError,TypeError,AssertionError):rejected.append(name)
    else:raise AssertionError('Mutation accepted: '+name)
def cmd(*args):subprocess.run([sys.executable,'-B',str(D/'public_ci_source_first.py'),*map(str,args)],check=True)
def changed(x,**kw):y=copy.deepcopy(x);y.update(kw);return y

def workflow_checks():
    ys={p.stem.split('.')[0]:yaml.load(p.read_text(),Loader=yaml.BaseLoader) for p in T.glob('*.yml.inactive')}
    assert set(ys)=={'prepare','qualify','release-checks','native-pack','native-checks'}
    assert all(set(y['permissions'].values())<={'read'} for y in ys.values())
    assert ys['prepare']['on']['push']=={'branches':[gate.BRANCH],'paths':[gate.PREPARE]}
    assert ys['qualify']['on']['push']=={'branches':[gate.BRANCH],'paths':[gate.RESUME]}
    assert not (ROOT/gate.PREPARE).exists() and not (ROOT/gate.RESUME).exists()
    # No other existing push workflow can start on this exact branch. Do not open PRs during CI.
    for p in (ROOT/'.github/workflows').glob('*.yml'):
        y=yaml.load(p.read_text(),Loader=yaml.BaseLoader);on=y.get('on')
        if on=='push' or isinstance(on,list) and 'push' in on:raise AssertionError('Broad existing push trigger: '+str(p))
        if isinstance(on,dict) and 'push' in on:
            row=on['push'];assert isinstance(row,dict)
            patterns=row.get('branches')
            if patterns is None:assert row.get('tags') and not row.get('branches-ignore')
            else:assert not any(fnmatch.fnmatchcase(gate.BRANCH,x) for x in patterns),str(p)
    def all_uploads(y):
        return [(j,i,s) for j,row in y['jobs'].items() for i,s in enumerate(row.get('steps',[])) if s.get('uses','').startswith('actions/upload-artifact@')]
    def require_uploads(y,expected):
        actual={(j,s['with']['name']):s['with']['path'] for j,_,s in all_uploads(y)};assert actual==expected,(actual,expected)
    r='${{ runner.temp }}';a='${{ github.run_attempt }}'
    require_uploads(ys['prepare'],{('builders','public-source-builder-${{ matrix.arch }}-'+a):r+'/source-only/',('sources','public-source-kit-${{ github.run_id }}-'+a):r+'/source-material/'})
    require_uploads(ys['qualify'],{('gate','native-launch-source-kit-'+a):r+'/retained-source/native-source-kit.tar.gz',('gate','native-launch-source-index-'+a):r+'/retained-source/source-index.json',('gate','retained-source-proof-'+a):r+'/retained-source/prepare-receipt.json',('restore','public-native-carrier-${{ matrix.arch }}-'+a):r+'/complete-carrier/'})
    require_uploads(ys['native-pack'],{('pack','${{ steps.pack.outputs.archive_name }}'):r+'/release-package/',('pack','public-source-first-frozen-proof-'+a):r+'/staging.json\n'+r+'/frozen-inventory.json\n'+r+'/readback-rehearsal.json\n'})
    for j,i,s in all_uploads(ys['native-checks']):assert all(n.endswith('.json') for n in s['with']['path'].splitlines()),'Broad executable evidence upload'
    consumers=yaml.load((ROOT/'.github/workflows/native-launch-consumers.yml').read_text(),Loader=yaml.BaseLoader)
    for j,i,s in all_uploads(consumers):assert all(n.endswith('.json') for n in s['with']['path'].splitlines())
    # All executable writers must depend on passing exact prior source gate;
    # step failures cannot fall through to the upload.
    jobs=ys['qualify']['jobs'];assert jobs['restore']['needs']=='gate' and jobs['canonical']['needs']==['gate','restore'] and jobs['native']['needs']==['gate','canonical']
    assert ys['prepare']['jobs']['builders']['needs']=='freeze' and ys['prepare']['jobs']['sources']['needs']=='builders'
    assert ys['release-checks']['jobs']['pack']['needs']==['general','retained'] and ys['release-checks']['jobs']['native-consumers']['needs']=='pack'
    assert ys['release-checks']['jobs']['pack']['uses']=='./.github/workflows/public-ci-native-pack.yml'
    for key,job,needle in [('prepare','builders','public_ci_source_first.py strip'),('prepare','sources','public_ci_source_first.py seal'),('qualify','gate','public_ci_source_first.py restore-source'),('qualify','restore','public_ci_source_first.py rehydrate'),('native-pack','pack','source_delivery_stage.py')]:
        steps=ys[key]['jobs'][job]['steps'];check=next(i for i,s in enumerate(steps) if needle in s.get('run',''));uploads=[(i,s) for j,i,s in all_uploads(ys[key]) if j==job]
        assert uploads and all(i>check and 'if' not in s and 'continue-on-error' not in s for i,s in uploads)
    for y in ys.values():
        for row in y['jobs'].values():
            assert 'continue-on-error' not in row
            for s in row.get('steps',[]):
                run=s.get('run','');assert not any(x in run for x in ['npm publish','npm stage publish','gh release create','gh release upload','gh api --method PATCH','git push','git tag '])
                if run:subprocess.run(['bash','-n'],input=run,text=True,check=True)
    # Regression controls: modified YAML gates should fail the exact assertions.
    bad=copy.deepcopy(ys['prepare']);bad['jobs']['builders']['steps'][-1]['with']['path']=r+'/native-artifact/'
    assert_reject('template-bare-first-binary-upload',lambda:require_uploads(bad,{('builders','public-source-builder-${{ matrix.arch }}-'+a):r+'/source-only/',('sources','public-source-kit-${{ github.run_id }}-'+a):r+'/source-material/'}))
    def first_export_graph(y):
        jobs=y['qualify']['jobs'];p=y['prepare']['jobs'];pack=y['native-pack']['jobs']['pack']
        assert jobs['restore']['needs']=='gate' and jobs['canonical']['needs']==['gate','restore'] and jobs['native']['needs']==['gate','canonical']
        assert jobs['canonical']['uses']=='./.github/workflows/public-ci-release-checks.yml' and jobs['native']['uses']=='./.github/workflows/public-ci-native-checks.yml'
        assert set(y['release-checks']['jobs'])=={'general','retained','pack','native-consumers'}
        assert y['release-checks']['jobs']['pack']['uses']=='./.github/workflows/public-ci-native-pack.yml' and y['release-checks']['jobs']['pack']['needs']==['general','retained']
        assert p['builders']['needs']=='freeze' and p['sources']['needs']=='builders'
        for kind,row,needle in [('builder source-only',p['builders'],'public_ci_source_first.py strip'),('kit source-only',p['sources'],'public_ci_source_first.py seal'),('retention',jobs['gate'],'public_ci_source_first.py restore-source'),('relink carrier',jobs['restore'],'public_ci_source_first.py rehydrate'),('archive',pack,'source_delivery_stage.py')]:
            assert 'if' not in row and 'continue-on-error' not in row
            steps=row['steps'];i=next(i for i,s in enumerate(steps) if needle in s.get('run',''))
            assert 'if' not in steps[i] and 'continue-on-error' not in steps[i]
            assert all(j>i and 'if' not in s and 'continue-on-error' not in s for j,s in enumerate(steps) if s.get('uses','').startswith('actions/upload-artifact@')),kind
        # Source publication and readback are in the same successful gate job;
        # no skip/continue-on-error is allowed before the first binary carrier.
        g=jobs['gate']['steps'];i=next(i for i,s in enumerate(g) if 'source-readback.zip' in s.get('run',''))
        assert 'if' not in g[i] and 'continue-on-error' not in g[i]
        assert all(j<i for j,s in enumerate(g) if s.get('uses','').startswith('actions/upload-artifact@'))
    first_export_graph(ys)
    def change(name,edit):
        bad=copy.deepcopy(ys);edit(bad);assert_reject(name,lambda:first_export_graph(bad))
    change('first-export-bypass-retention-dependency',lambda y:y['qualify']['jobs']['restore'].update(needs='other'))
    change('first-export-legacy-bare-helper-reusable',lambda y:y['qualify']['jobs']['canonical'].update(uses='./.github/workflows/release-checks.yml'))
    change('first-export-strip-failure-continue',lambda y:next(s for s in y['prepare']['jobs']['builders']['steps'] if 'public_ci_source_first.py strip' in s.get('run','')).update({'continue-on-error':'true'}))
    change('first-export-upload-always-even-on-failure',lambda y:y['prepare']['jobs']['builders']['steps'][-1].update({'if':'always()'}))
    change('first-export-carrier-upload-always-even-on-failure',lambda y:y['qualify']['jobs']['restore']['steps'][-1].update({'if':'always()'}))
    change('first-export-source-readback-failure-continue',lambda y:next(s for s in y['qualify']['jobs']['gate']['steps'] if 'source-readback.zip' in s.get('run','')).update({'continue-on-error':'true'}))
    change('first-export-package-gate-failure-continue',lambda y:next(s for s in y['native-pack']['jobs']['pack']['steps'] if 'source_delivery_stage.py' in s.get('run','')).update({'continue-on-error':'true'}))
    passed.append('workflow graph, exact upload allowlist, no other push workflow, read-only permissions, shell syntax, fail-closed first candidate-bearing uploads and reusable graph')

def run_fixture(prior,out):
    old_kit=prior/'native-source-kit.tar.gz';old_archive=prior/'hugr-lean-0.16.3.tgz';assert file_facts(old_kit)['sha256']=='9de0b81c373679566979e6a040a866098de1b25f1fcb4281beb199acc35dde1a'
    work=out/'fixture';work.mkdir();builders=prior.parent/'builders';receipts=prior.parent.parent/'lean-0163-q2-preservation'
    for a,id in [('x64','18003849959'),('arm64','18004819092')]:
        p=next(receipts.glob('*-'+id+'.zip'));recipe=work/(a+'-relink.json')
        with zipfile.ZipFile(p) as z:recipe.write_bytes(z.read('relink-recipe.json'))
        src=builders/('native-launch-helper-'+a);assert file_facts(src/'build-provenance.json')['sha256']==Q2_PROVENANCE[a];validate_builder(src,a,Q2_NATIVE)
        dest=work/('strip-'+a);cmd('strip','--builder',src,'--arch',a,'--candidate',Q2_NATIVE,'--out',dest,'--recipe',recipe)
        pure=dest/('native-launch-helper-'+a);gate.source_builder(pure,a,Q2_NATIVE);assert not (pure/'native').exists() and not (pure/'relink/bridge').exists() and (dest/'NOTICE').read_bytes()==(ROOT/'NOTICE').read_bytes()
        bad=pure/'relink/bridge';shutil.copyfile(src/'relink/bridge',bad);assert_reject('source-only-extra-executable-'+a,lambda:gate.source_builder(pure,a,Q2_NATIVE));bad.unlink()
    passed.append('actual Q2 x64+arm64 fresh-proof input export strips all linked executables (historical fixture only)')
    with tarfile.open(old_archive) as t:idx=json.loads(t.extractfile('package/licenses/native-launch/source-index.json').read())
    kitroot=work/'kit';kitroot.mkdir()
    with tarfile.open(old_kit,'r|gz') as t:
        for m in t:
            assert m.isfile()
            if m.name.endswith('/relink/bridge'):continue
            p=kitroot/m.name;p.parent.mkdir(parents=True,exist_ok=True)
            with t.extractfile(m) as f,p.open('xb') as g:shutil.copyfileobj(f,g)
    # Only fixture metadata is prospective; input C/object/map/source bytes remain actual historical Q2.
    notice,license=gate.text_terms();(kitroot/'NOTICE').write_bytes(notice);(kitroot/'LICENSE').write_bytes(license)
    kit=work/'native-source-kit.tar.gz';tar_kit(kitroot,kit)
    idx.update(schema=2,native_build_candidate=Q2_NATIVE,kit_format='source-only-v1',notice_sha256=facts(notice)['sha256'],license_sha256=facts(license)['sha256'],materialize_sha256=file_facts(kitroot/'materialize_sources.py')['sha256'],kit_readme_sha256=file_facts(kitroot/'README.md')['sha256'],kit_sha256=file_facts(kit)['sha256'],kit_bytes=kit.stat().st_size)
    index=work/'source-index.json';write_json(index,idx)
    result=gate.kit_audit(kit,idx,Q2_NATIVE);assert result['no_native_executable'] and result['verified_members']==40
    receipt=work/'prepare-receipt.json';approval='a'*64;cmd('seal','--kit',kit,'--index',index,'--receipt',receipt,'--candidate',Q2_NATIVE,'--approval',approval)
    # Test full archive/source-only audit using a clearly synthetic Q2 metadata projection.
    projected=work/'synthetic-q2-archive.tgz'
    with tarfile.open(old_archive,'r:gz') as src,tarfile.open(projected,'w:gz') as dst:
        import io
        for m in src:
            body=src.extractfile(m).read();body={'package/NOTICE':notice,'package/licenses/native-launch/source-index.json':index.read_bytes()}.get(m.name,body);m.size=len(body);dst.addfile(m,io.BytesIO(body))
    assert audit_kit(kit,idx,projected)['verified_members']==40
    badkit=work/'bad-extra-bridge.tar.gz';extra=kitroot/'builders/x64/relink/bridge';shutil.copyfile(builders/'native-launch-helper-x64/relink/bridge',extra);tar_kit(kitroot,badkit);extra.unlink()
    badindex=changed(idx,kit_bytes=badkit.stat().st_size,kit_sha256=file_facts(badkit)['sha256']);assert_reject('kit-extra-executable-even-with-new-valid-digest',lambda:gate.kit_audit(badkit,badindex,Q2_NATIVE));badkit.unlink()
    assert_reject('kit-wrong-notice',lambda:gate.kit_audit(kit,changed(idx,notice_sha256='0'*64),Q2_NATIVE))
    assert_reject('kit-unknown-format',lambda:gate.kit_audit(kit,changed(idx,kit_format='wrong'),Q2_NATIVE))
    passed.append('source-only 40-member kit audit, exact source-only package projection, sealed receipt')
    # Actual carrier content + synthetic owner approval/run metadata. Test the
    # real validation functions without any live run, API request or new binary.
    for arch in ('x64','arm64'):
        c=work/('carrier-'+arch);c.mkdir();builder=c/'builder';shutil.copytree(builders/('native-launch-helper-'+arch),builder);shutil.copyfile(kit,c/kit.name);shutil.copyfile(index,c/index.name);(c/'NOTICE').write_bytes(notice);(c/'LICENSE').write_bytes(license)
        write_json(c/'carrier.json',{'candidate':Q2_NATIVE,'arch':arch,'source_kit':file_facts(kit),'source_index':file_facts(index),'notice':facts(notice),'license':facts(license),'builder_files':{n:file_facts(p) for n,p in regular_inventory(builder).items()}})
        cmd('unwrap','--carrier',c,'--kit',kit,'--index',index,'--arch',arch,'--candidate',Q2_NATIVE,'--out',work/('unwrapped-'+arch))
        check=lambda:gate.check_carrier(c,kit,index,arch,Q2_NATIVE)
        (c/'NOTICE').unlink();assert_reject('carrier-missing-actual-offer-'+arch,check);(c/'NOTICE').write_bytes(notice)
        p=c/kit.name;p.rename(work/'held-kit');assert_reject('carrier-no-source-'+arch,check);(work/'held-kit').rename(p)
        (c/'extra').write_bytes(b'x');assert_reject('carrier-extra-'+arch,check);(c/'extra').unlink()
        with (c/'carrier.json').open('ab') as f:f.write(b'bad')
        assert_reject('carrier-false-manifest-'+arch,check)
        shutil.rmtree(c)
    passed.append('actual native helper carrier verified and unwrapped each architecture against exact kit')
    z=work/'source-artifact.zip'
    with zipfile.ZipFile(z,'w',compression=zipfile.ZIP_STORED) as f:
        for p in (kit,index,receipt):f.write(p,p.name)
    zf=file_facts(z);inner={p.name:file_facts(p) for p in (kit,index,receipt)};proof=json.loads(receipt.read_bytes())
    prior_meta={'id':123,'run_attempt':1,'status':'completed','conclusion':'success','event':'push','head_sha':Q2_NATIVE,'head_branch':gate.BRANCH,'path':gate.PREP_WORKFLOW,'repository':{'full_name':gate.REPO}}
    artifact={'id':456,'name':'public-source-kit-123-1','expired':False,'expires_at':(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=1)).isoformat(),'workflow_run':{'id':123,'head_sha':Q2_NATIVE},'digest':'sha256:'+zf['sha256'],'size_in_bytes':zf['bytes']}
    rq={'schema':1,'candidate':Q2_NATIVE,'version':'0.16.3','prepare_run_id':123,'prepare_attempt':1,'artifact_id':456,'artifact_zip':zf,'source_kit':inner[kit.name],'source_index':inner[index.name],'prepare_receipt':inner[receipt.name],'approval_sha256':approval,'retention_evidence_sha256':'b'*64,'retained_copy_sha256':zf['sha256'],'retention_basis':'owner-controlled-durable-copy-readback-verified'}
    check=lambda r=rq,p=prior_meta,a=artifact:gate.resume_request(r,p,a,Q2_NATIVE,proof,zf,inner)
    check()
    for key,value in [('candidate','0'*40),('prepare_run_id',124),('prepare_attempt',2),('artifact_id',457),('artifact_zip',{'bytes':1,'sha256':'0'*64}),('retention_evidence_sha256',None),('retained_copy_sha256','0'*64),('retention_basis','actions-ttl-only'),('approval_sha256','0'*64),('source_kit',{'bytes':1,'sha256':'0'*64}),('source_index',{'bytes':1,'sha256':'0'*64}),('prepare_receipt',{'bytes':1,'sha256':'0'*64})]:assert_reject('resume-'+key,lambda k=key,v=value:check(changed(rq,**{k:v})))
    for k,v in [('conclusion','failure'),('head_branch','other'),('path','other'),('run_attempt',2),('head_sha','0'*40)]:assert_reject('prior-'+k,lambda k=k,v=v:check(p=changed(prior_meta,**{k:v})))
    for k,v in [('expired',True),('expires_at','2000-01-01T00:00:00Z'),('name','other'),('digest','sha256:'+'0'*64),('size_in_bytes',1)]:assert_reject('artifact-'+k,lambda k=k,v=v:check(a=changed(artifact,**{k:v})))
    passed.append('synthetic resume gate admits exact fixture only; no authority or actual public run asserted')
    r={'schema':1,'status':'owner-authorized-public-ci','version':'0.16.3','preparation_commit':Q2_NATIVE,'preparation_tree':'c'*40,'approval_sha256':approval,'scope':'source-first-public-ci-disclosure-and-conditional-distribution-no-release'}
    gate.prepare_request(json.dumps(r).encode())
    for k,v in [('status','pending'),('approval_sha256','0'*64),('scope','prepare-private-only'),('version','0.16.2'),('preparation_commit','invalid')]:assert_reject('prepare-'+k,lambda k=k,v=v:gate.prepare_request(json.dumps(changed(r,**{k:v})).encode()))
    passed.append('prepare authorization binding rejects pending/invalid/wrong scope/version')
    return {'fixture_kit':file_facts(kit),'fixture_artifact':zf,'actual_prior_candidate':Q2_NATIVE,'synthetic_run_metadata':True}

def activation_fixture():
    with tempfile.TemporaryDirectory(prefix='public-ci-activation-fixture-') as td:
        root=P(td)
        def g(*a):return subprocess.check_output(['git','-C',str(root),*a],stderr=subprocess.STDOUT).decode().strip()
        g('init','-q');g('config','user.name','Synthetic test');g('config','user.email','synthetic@invalid')
        for n in gate.ACTIVATION:
            p=root/gate.DIR/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes((T/n).read_bytes())
        g('add',gate.DIR);g('commit','-qm','synthetic preparation');base=g('rev-parse','HEAD')
        rq={'schema':1,'status':'owner-authorized-public-ci','version':'0.16.3','preparation_commit':base,'preparation_tree':g('rev-parse',base+'^{tree}'),'approval_sha256':'a'*64,'scope':'source-first-public-ci-disclosure-and-conditional-distribution-no-release'}
        gq=gate.prepare_request(json.dumps(rq).encode());(root/gate.PREPARE).write_text(json.dumps(rq))
        for n,d in gate.ACTIVATION.items():
            p=root/d;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes((root/gate.DIR/n).read_bytes())
        g('add',gate.PREPARE,'.github/workflows');g('commit','-qm','synthetic activation');head=g('rev-parse','HEAD')
        gate.verify_activation(gq,head,root)
        assert_reject('activation-wrong-ancestry',lambda:gate.verify_activation(changed(gq,preparation_commit='0'*40),head,root))
        assert_reject('activation-wrong-tree',lambda:gate.verify_activation(changed(gq,preparation_tree='0'*40),head,root))
        p=root/gate.PREP_WORKFLOW;p.write_bytes(p.read_bytes()+b'\n');assert_reject('activation-workflow-bytes-changed',lambda:gate.verify_activation(gq,head,root))
        (root/gate.RESUME).write_text('{}');assert_reject('activation-resume-present',lambda:gate.verify_activation(gq,head,root))
    passed.append('synthetic local Git activation only admits exact five template bytes and request')

def main():
    p=argparse.ArgumentParser();p.add_argument('--q2',type=P,required=True);p.add_argument('--out',type=P,required=True);a=p.parse_args();a.out.mkdir()
    workflow_checks();activation_fixture();receipt=run_fixture(a.q2,a.out)
    result={'passed':passed,'mutations_rejected':rejected,'fixture':receipt,'actual_public_workflow_executed':False,'actual_owner_authorization':False,'actual_public_artifact_created':False,'actual_retention_established':False,'publication_blocked':True,'live_relink_not_exercised_here':True}
    write_json(a.out/'focused-evidence.json',result);print(json.dumps(result,indent=2))
if __name__=='__main__':main()
