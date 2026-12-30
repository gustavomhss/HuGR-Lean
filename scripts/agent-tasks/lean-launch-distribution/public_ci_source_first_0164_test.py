#!/usr/bin/env python3
"""Synthetic authority and source-first graph tests; no live distribution."""
import copy, datetime, hashlib, json, pathlib, subprocess, tempfile, unittest, yaml
import public_ci_source_first_0164 as gate
P=pathlib.Path
ROOT=gate.ROOT

def hash_bytes(b):return hashlib.sha256(b).hexdigest()
def git(root,*args):return subprocess.check_output(['git','-C',str(root),*args],stderr=subprocess.STDOUT).decode().strip()
def change(d,**kw):return dict(d,**kw)

class Gate(unittest.TestCase):
    def test_prepare(self):
        with tempfile.TemporaryDirectory() as td:
            root=P(td)
            git(root,'init','-q');git(root,'config','user.name','Fixture');git(root,'config','user.email','fixture@example.invalid')
            for n,b in [('NOTICE',b'notice'),('README.md',b'readme'),('package.json',b'{"version":"0.16.4"}')]:
                (root/n).write_bytes(b)
            git(root,'add','NOTICE','README.md','package.json');git(root,'commit','-qm','candidate')
            candidate=git(root,'rev-parse','HEAD')
            rq=dict(schema=2,status='owner-authorized-public-ci',version=gate.VERSION,candidate=candidate,candidate_tree=git(root,'rev-parse','HEAD^{tree}'),notice_sha256=hash_bytes(b'notice'),readme_sha256=hash_bytes(b'readme'),approval_sha256='a'*64,scope='source-first-public-ci-disclosure-and-conditional-distribution-no-release')
            p=root/gate.PREPARE;p.parent.mkdir(parents=True);p.write_text(json.dumps(rq))
            git(root,'add',gate.PREPARE);git(root,'commit','-qm','prepare request')
            control=git(root,'rev-parse','HEAD')
            gate.verify_prepare(gate.prepare_request(p.read_bytes()),control,root)
            for k,v in [('version','0.16.3'),('schema',1),('status','pending'),('approval_sha256','0'*64),('candidate','invalid')]:
                with self.subTest(k=k),self.assertRaises(ValueError):gate.prepare_request(json.dumps(change(rq,**{k:v})).encode())
            for k,v in [('candidate','0'*40),('candidate_tree','0'*40),('notice_sha256','0'*64),('readme_sha256','0'*64)]:
                with self.subTest(k=k),self.assertRaises(ValueError):gate.verify_prepare(change(rq,**{k:v}),control,root)
            (root/gate.RESUME).write_text('{}')
            with self.assertRaises(ValueError):gate.verify_prepare(rq,control,root)
            (root/gate.RESUME).unlink()
            (root/'README.md').write_text('different')
            with self.assertRaises(ValueError):gate.verify_prepare(rq,control,root)
            git(root,'add','README.md');git(root,'commit','-qm','unapproved')
            # A modification of an existing request is not an authorized fresh request.
            existing=git(root,'rev-parse','HEAD')
            rq.update(candidate=existing,candidate_tree=git(root,'rev-parse','HEAD^{tree}'),readme_sha256=hash_bytes(b'different'))
            p.write_text(json.dumps(rq));git(root,'add',gate.PREPARE);git(root,'commit','-qm','modify request')
            with self.assertRaises(ValueError):gate.verify_prepare(rq,git(root,'rev-parse','HEAD'),root)
            with self.assertRaises(ValueError):gate.verify_prepare(rq,git(root,'rev-parse','HEAD'),root)

    def test_resume(self):
        candidate='c'*40;control='d'*40
        f=lambda s:{'bytes':1,'sha256':s*64}
        inner={'native-source-kit.tar.gz':f('1'),'source-index.json':f('2'),'prepare-receipt.json':f('3')}
        z=f('4')
        r=dict(schema=2,candidate=candidate,version=gate.VERSION,prepare_control=control,prepare_run_id=123,prepare_attempt=1,artifact_id=456,artifact_zip=z,source_kit=inner['native-source-kit.tar.gz'],source_index=inner['source-index.json'],prepare_receipt=inner['prepare-receipt.json'],approval_sha256='a'*64,retention_evidence_sha256='b'*64,retained_copy_sha256=z['sha256'],retention_basis='owner-controlled-durable-copy-readback-verified')
        prior=dict(id=123,run_attempt=1,status='completed',conclusion='success',event='push',head_sha=control,head_branch=gate.BRANCH,path=gate.PREP_WORKFLOW,repository={'full_name':gate.REPO})
        artifact=dict(id=456,name='public-source-kit-123-1',expired=False,expires_at=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=1)).isoformat(),workflow_run={'id':123,'head_sha':control},digest='sha256:'+z['sha256'],size_in_bytes=z['bytes'])
        receipt=dict(approval_sha256=r['approval_sha256'],candidate=candidate,version=gate.VERSION,publication_blocked=True,legal_review_approved=False,audit={'no_native_executable':True},source_kit=r['source_kit'],source_index=r['source_index'])
        def check(r=r,prior=prior,artifact=artifact,receipt=receipt):gate.resume_request(r,prior,artifact,candidate,receipt,z,inner)
        check()
        cases=[
            ('r','candidate',control),('r','prepare_control',candidate),('r','version','0.16.3'),('r','prepare_attempt',2),('r','artifact_id',999),('r','retained_copy_sha256','0'*64),('r','retention_evidence_sha256',None),('r','retention_basis','actions-only'),('r','approval_sha256','0'*64),('r','source_kit',f('5')),('r','source_index',f('5')),('r','prepare_receipt',f('5')),
            ('prior','head_sha',candidate),('prior','head_branch','other'),('prior','path','other'),('prior','conclusion','failure'),('prior','run_attempt',2),
            ('artifact','expired',True),('artifact','digest','sha256:'+'0'*64),('artifact','workflow_run',{'id':123,'head_sha':candidate}),('artifact','size_in_bytes',999),
            ('receipt','candidate',control),('receipt','publication_blocked',False),('receipt','legal_review_approved',True),('receipt','audit',{'no_native_executable':False})]
        for target,k,v in cases:
            original={'r':r,'prior':prior,'artifact':artifact,'receipt':receipt}[target]
            with self.subTest(target=target,k=k),self.assertRaises(ValueError):check(**{target:change(original,**{k:v})})

    def test_workflow_graph(self):
        d=ROOT/'.github/workflows'
        def load(n):return yaml.load((d/('public-ci-'+n+'-0164.yml')).read_text(),Loader=yaml.BaseLoader)
        prep,qual,canonical,pack=map(load,('source-first-prepare','source-first-qualify','release-checks','native-pack'))
        self.assertEqual(prep['on']['push'],{'branches':[gate.BRANCH],'paths':[gate.PREPARE]})
        self.assertEqual(qual['on']['push'],{'branches':[gate.BRANCH],'paths':[gate.RESUME]})
        for w in (prep,qual,canonical,pack):
            self.assertEqual(set(w['permissions'].values()),{'read'})
            for job in w['jobs'].values():
                self.assertNotIn('continue-on-error',job)
                for s in job.get('steps',[]):
                    self.assertNotIn('continue-on-error',s)
                    run=s.get('run','')
                    self.assertFalse(any(x in run for x in ('npm publish','gh release create','gh release upload','git push')))
                    if run:subprocess.run(['bash','-n'],input=run,text=True,check=True)
        def uploads(w):
            return [(j,s['with']['path']) for j,job in w['jobs'].items() for s in job.get('steps',[]) if s.get('uses','').startswith('actions/upload-artifact@')]
        temp='${{ runner.temp }}'
        self.assertEqual(uploads(prep),[('builders',temp+'/source-only/'),('sources',temp+'/source-material/')])
        self.assertEqual(prep['jobs']['builders']['needs'],'freeze')
        self.assertEqual(prep['jobs']['sources']['needs'],['freeze','builders'])
        for j in ('builders','sources'):self.assertEqual(prep['jobs'][j]['steps'][0]['with']['ref'],'${{ needs.freeze.outputs.candidate }}')
        self.assertEqual(uploads(qual),[('gate',temp+'/retained-source/native-source-kit.tar.gz'),('gate',temp+'/retained-source/source-index.json'),('gate',temp+'/retained-source/prepare-receipt.json'),('restore',temp+'/complete-carrier/')])
        self.assertEqual(qual['jobs']['restore']['needs'],'gate')
        self.assertEqual(qual['jobs']['canonical']['needs'],['gate','restore'])
        self.assertEqual(qual['jobs']['native']['needs'],['gate','canonical'])
        self.assertEqual(qual['jobs']['mutation']['needs'],'gate')
        self.assertEqual(canonical['jobs']['pack']['needs'],['general','retained'])
        self.assertEqual(canonical['jobs']['native-consumers']['needs'],'pack')
        for w,j,needle in [(prep,'builders',' strip '),(prep,'sources',' seal '),(qual,'gate',' restore-source '),(qual,'restore',' rehydrate '),(pack,'pack','source_delivery_stage.py')]:
            steps=w['jobs'][j]['steps'];k=next(i for i,s in enumerate(steps) if needle in s.get('run',''))
            self.assertNotIn('if',steps[k])
            for i,s in enumerate(steps):
                if s.get('uses','').startswith('actions/upload-artifact@'):
                    self.assertGreater(i,k);self.assertNotIn('if',s)
        self.assertIn('source-readback.zip',qual['jobs']['gate']['steps'][-1]['run'])

if __name__=='__main__':unittest.main()
