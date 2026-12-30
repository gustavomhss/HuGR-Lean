#!/usr/bin/env python3
"""Public-CI source-first qualification only. No write API or publish capability.

Phase 1 admits source/relink objects, never linked helpers. Phase 2 requires
an independently retained exact source-only artifact, then relinks and uploads
helpers with the *same* complete corresponding materials. Human authorization
and durable retention are external facts; a digest binds, not proves, them.
"""
import argparse, hashlib, json, os, pathlib, re, shutil, struct, subprocess, tarfile, zipfile, tempfile, datetime
from native_archive import ARCHES,NAMES,validate_builder,validate_security,validate_source_index,regular_inventory,read,require,write_json,facts,Q2_NATIVE
from delivery_contract import SHA,CANDIDATE
from release_readback import parse_json
from source_delivery_stage import file_facts,stream
P=pathlib.Path
ROOT=P(__file__).resolve().parents[3]
REPO='gustavomhss/HuGR-Lean'
BRANCH='codex/lean-0164-public-ci'
DIR='docs/benchmark/lean-public-ci-0164'
PREPARE=DIR+'/prepare.request.json'
RESUME=DIR+'/resume.request.json'
PREP_WORKFLOW='.github/workflows/public-ci-source-first-prepare-0164.yml'
SOURCE_FILES=('bridge.c','bridge.o','bridge.map')
VERSION='0.16.4'

def readjson(p):return parse_json(read(p))
def digest(x):return isinstance(x,str) and SHA.fullmatch(x) and x!='0'*64
def positive(x):return type(x) is int and x>0
def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args]).decode().strip()
def text_terms():
    notice=read(ROOT/'NOTICE');license=read(ROOT/'LICENSE')
    require(notice and license and read(ROOT/'README.md'), 'Missing source distribution terms')
    return notice,license

def source_builder(root,arch,candidate):
    inv=regular_inventory(root); proof=readjson(root/'build-provenance.json')
    require(proof.get('schema')==1 and proof.get('candidate')==candidate and proof.get('arch')==arch and proof.get('libc')=='glibc 2.39' and proof['relink']['exact'] is True,'Wrong actual fresh builder')
    validate_security(proof,arch)
    bridge=proof['bridge_files'];require(set(bridge)=={'bridge',*SOURCE_FILES},'Incomplete relink input list')
    manifest=proof['manifest'];require(manifest=={'schema':2,'arch':arch,'libc':{'family':'glibc','version':'2.39'},**bridge['bridge']},'Missing original link identity')
    require(digest(manifest['sha256']) and positive(manifest['bytes']),'Invalid original executable identity')
    for name in SOURCE_FILES:require(facts(read(root/'relink'/name))==bridge[name],'Source/relink input differs: '+name)
    obj=read(root/'relink/bridge.o');require(len(obj)>=64 and obj[:6]==b'\x7fELF\x02\x01' and struct.unpack_from('<HH',obj,16)==(1,ARCHES[arch]),'Only matching relocatable ELF object allowed')
    notes=proof['notices'];names=set()
    for row in notes:
        name=row['file'];require(re.fullmatch(r'[A-Za-z0-9_.+-]+',name) and name not in names,'Unsafe/duplicate notice')
        names.add(name);require(facts(read(root/'notices'/name))=={'bytes':row['bytes'],'sha256':row['sha256']},'Notice differs')
    require({'common-LGPL-2.1','common-GPL-2','common-GPL-3'}<=names,'License copies absent')
    gcc=[read(root/'notices'/n) for n in names if 'gcc' in n and n.endswith('.copyright')]
    markers=(b'GCC RUNTIME LIBRARY EXCEPTION',b'Version 3.1, 31 March 2009',b'Eligible Compilation Process',b'No Weakening of GCC Copyleft')
    require(gcc and all(all(m in x for m in markers) for x in gcc),'Missing GCC exception')
    require(set(inv)=={'build-provenance.json',*('relink/'+n for n in SOURCE_FILES),*('notices/'+n for n in names)},'Source-only inventory includes executable or unexpected file')
    return proof

def strip_builder(builder,arch,candidate,out,recipe):
    proof=validate_builder(builder,arch,candidate);r=readjson(recipe)
    require(r['candidate']==candidate and r['arch']==arch and r['original_helper']==proof['bridge_files']['bridge'] and all(r.get(k) is True for k in ('original_relink_exact','modified_member_linked','standalone_recipe_exercised','original_system_libc_unchanged')),'Actual original/modified relink proof absent')
    out.mkdir();src=out/('native-launch-helper-'+arch);src.mkdir();(src/'relink').mkdir()
    shutil.copyfile(builder/'build-provenance.json',src/'build-provenance.json')
    for name in SOURCE_FILES:shutil.copyfile(builder/'relink'/name,src/'relink'/name)
    shutil.copytree(builder/'notices',src/'notices');shutil.copyfile(recipe,out/'relink-recipe.json')
    source_builder(src,arch,candidate)
    notice,license=text_terms();(out/'NOTICE').write_bytes(notice);(out/'LICENSE').write_bytes(license)
    require(set(regular_inventory(out))=={'NOTICE','LICENSE','relink-recipe.json',*((src.name+'/'+n) for n in regular_inventory(src))},'Unexpected output')

def kit_audit(kit,index,candidate,terms=None,restore=None):
    notice,license=terms or text_terms();require(index.get('schema')==2 and index.get('kit_format')=='source-only-v1' and index.get('native_build_candidate')==candidate and index.get('candidate')==candidate,'Not the fresh source-only kit')
    require(index['notice_sha256']==facts(notice)['sha256'] and index['license_sha256']==facts(license)['sha256'],'Kit terms identity differs')
    require(file_facts(kit)=={'bytes':index['kit_bytes'],'sha256':index['kit_sha256']},'Source-only kit identity differs')
    expected={};proofs=[]
    with tarfile.open(kit,'r:gz') as t:
        members=t.getmembers();by={m.name:m for m in members}
        require(len(by)==len(members) and all(m.isfile() and all(x not in ('','.','..') for x in m.name.split('/')) for m in members),'Unsafe or duplicate source kit member')
        for arch in ARCHES:
            base='builders/'+arch+'/';p=t.extractfile(by[base+'build-provenance.json']).read();proof=parse_json(p);proofs.append(proof)
            require(proof['arch']==arch and proof['candidate']==candidate,'Wrong original fresh build')
            expected[base+'build-provenance.json']=facts(p)
            for name in SOURCE_FILES:expected[base+'relink/'+name]=proof['bridge_files'][name]
            for n in proof['notices']:expected[base+'notices/'+n['file']]={'bytes':n['bytes'],'sha256':n['sha256']}
            validate_security(proof,arch)
            obj=t.extractfile(by[base+'relink/bridge.o']).read();require(len(obj)>=64 and obj[:6]==b'\x7fELF\x02\x01' and struct.unpack_from('<HH',obj,16)==(1,ARCHES[arch]),'Compiled executable not allowed in source-only kit')
        validate_source_index(index,proofs,candidate)
        for src in index['sources']:
            for row in src['file_inventory']:expected['sources/blobs/'+row['sha256']]={'sha256':row['sha256'],'bytes':row['bytes']}
        require(len([n for n in expected if n.startswith('sources/blobs/')])==index['unique_source_files'],'Source blob inventory differs')
        for n,key in [('README.md','kit_readme_sha256'),('materialize_sources.py','materialize_sha256'),('relink-helper.py','relink_helper_sha256')]:
            require(digest(index[key]),'Missing exact recipe identity');expected[n]={'sha256':index[key],'bytes':by[n].size}
        expected['NOTICE']=facts(notice);expected['LICENSE']=facts(license)
        source_record=t.extractfile(by['sources.json']).read();require(parse_json(source_record)=={'candidate':candidate,'sources':index['sources']},'Source identities differ');expected['sources.json']=facts(source_record)
        require(set(by)==set(expected),'Unexpected kit member (including compiled helper)')
        require(index['relink_helper_sha256']==facts(read(P(__file__).with_name('user_relink.py')))['sha256'],'Recipe identity differs')
        for n,m in by.items():
            with t.extractfile(m) as body:require(stream(body)==expected[n],'Source kit member differs: '+n)
        if restore:
            arch,out=restore;out.mkdir();base='builders/'+arch+'/'
            for n,m in by.items():
                if n.startswith(base):
                    dest=out/n[len(base):];dest.parent.mkdir(parents=True,exist_ok=True)
                    with t.extractfile(m) as f,dest.open('xb') as g:shutil.copyfileobj(f,g)
            source_builder(out,arch,candidate)
    return {'verified_members':len(expected),'source_blobs':index['unique_source_files'],'no_native_executable':True}

def prepare_request(raw):
    r=parse_json(raw)
    require(set(r)=={'schema','status','version','candidate','candidate_tree','notice_sha256','readme_sha256','approval_sha256','scope'} and r['schema']==2 and r['version']==VERSION and r['status']=='owner-authorized-public-ci' and r['scope']=='source-first-public-ci-disclosure-and-conditional-distribution-no-release' and all(digest(r[k]) for k in ('approval_sha256','notice_sha256','readme_sha256')) and all(CANDIDATE.fullmatch(r[k]) for k in ('candidate','candidate_tree')),'Explicit actual owner approval and exact release candidate identity required')
    return r

def verify_prepare(r,control,root=ROOT):
    def g(*args):return subprocess.check_output(['git','-C',str(root),*args]).decode().strip()
    candidate=r['candidate']
    require(g('rev-parse','HEAD')==control and g('rev-list','--parents','-n','1',control)==control+' '+candidate,'Prepare control must have the sole candidate parent')
    require(g('rev-parse',candidate+'^{tree}')==r['candidate_tree'],'Candidate tree differs from owner-reviewed exact bytes')
    require(g('diff','--name-status',candidate,control)=='A\t'+PREPARE,'Prepare control may add only request')
    require(not (root/RESUME).exists(),'No resume request allowed in source-only phase')
    require(file_facts(root/'NOTICE')['sha256']==r['notice_sha256'] and file_facts(root/'README.md')['sha256']==r['readme_sha256'],'Exact approved terms changed')
    require(json.loads((root/'package.json').read_bytes())['version']==VERSION,'Wrong candidate package version')

def require_context():
    require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and os.environ.get('GITHUB_REPOSITORY')==REPO and os.environ.get('GITHUB_EVENT_NAME')=='push' and os.environ.get('GITHUB_REF')=='refs/heads/'+BRANCH and os.environ.get('GITHUB_RUN_ATTEMPT')=='1','Wrong public CI context')

def seal(kit,index,receipt,candidate,approval):
    require(digest(approval),'Owner decision digest absent');idx=readjson(index);a=kit_audit(kit,idx,candidate)
    write_json(receipt,{'schema':1,'candidate':candidate,'version':VERSION,'approval_sha256':approval,'source_kit':file_facts(kit),'source_index':file_facts(index),'audit':a,'publication_blocked':True,'legal_review_approved':False})

def resume_request(r,prior,artifact,candidate,receipt,zip_facts,inner):
    require(set(r)=={'schema','candidate','version','prepare_control','prepare_run_id','prepare_attempt','artifact_id','artifact_zip','source_kit','source_index','prepare_receipt','approval_sha256','retention_evidence_sha256','retained_copy_sha256','retention_basis'} and r['schema']==2 and CANDIDATE.fullmatch(r['prepare_control']) and r['candidate']==candidate and r['version']==VERSION and positive(r['prepare_run_id']) and r['prepare_attempt']==1 and positive(r['artifact_id']),'Bad resume identity')
    require(prior['id']==r['prepare_run_id'] and prior['run_attempt']==1 and prior['status']=='completed' and prior['conclusion']=='success' and prior['event']=='push' and prior['head_sha']==r['prepare_control'] and prior['head_branch']==BRANCH and prior['path']==PREP_WORKFLOW and prior['repository']['full_name']==REPO,'Prior source-only run not exact and successful')
    require(artifact['id']==r['artifact_id'] and artifact['name']==f"public-source-kit-{r['prepare_run_id']}-1" and artifact['expired'] is False and artifact['workflow_run']['id']==r['prepare_run_id'] and artifact['workflow_run']['head_sha']==r['prepare_control'],'Prior source-only artifact identity mismatch')
    now=datetime.datetime.now(datetime.timezone.utc);exp=datetime.datetime.fromisoformat(artifact['expires_at'].replace('Z','+00:00'));require(exp>now,'Source artifact expired')
    require(r['artifact_zip']==zip_facts and artifact['digest']=='sha256:'+zip_facts['sha256'] and artifact['size_in_bytes']==zip_facts['bytes'],'Actual source artifact ZIP differs')
    require(r['retained_copy_sha256']==zip_facts['sha256'] and digest(r['retention_evidence_sha256']) and r['retention_basis']=='owner-controlled-durable-copy-readback-verified','Actual owner retention receipt required; external attestation, not machine proof')
    require(r['approval_sha256']==receipt['approval_sha256'] and digest(r['approval_sha256']) and receipt['candidate']==candidate and receipt['version']==VERSION and receipt['publication_blocked'] is True and receipt['legal_review_approved'] is False and receipt['audit']['no_native_executable'] is True,'Prior approval/source receipt differs')
    require(r['source_kit']==receipt['source_kit']==inner['native-source-kit.tar.gz'] and r['source_index']==receipt['source_index']==inner['source-index.json'] and r['prepare_receipt']==inner['prepare-receipt.json'],'Source/index/receipt digest differs')

def ghget(path,out=None):
    require(path.startswith('repos/'+REPO+'/actions/'),'Read-only Actions API only')
    cmd=['gh','api','--method','GET',path]
    if out:
        with out.open('xb') as f:subprocess.run(cmd,stdout=f,check=True,timeout=300)
    else:return parse_json(subprocess.check_output(cmd,timeout=60))

def restore_source(request,out):
    require_context();r=readjson(request);candidate=r['candidate'];require(CANDIDATE.fullmatch(candidate) and git('rev-parse','HEAD')==os.environ.get('GITHUB_SHA'),'Bad candidate or request commit')
    control=r['prepare_control'];require(CANDIDATE.fullmatch(control),'Bad prepare control identity')
    head=git('rev-parse','HEAD')
    require(git('rev-list','--parents','-n','1',head)==head+' '+control and git('rev-list','--parents','-n','1',control)==control+' '+candidate,'Exact candidate -> prepare -> resume ancestry required')
    require(git('diff','--name-status',candidate,control)=='A\t'+PREPARE and git('diff','--name-status',control,head)=='A\t'+RESUME,'Only request-control commits allowed')
    approved=prepare_request((ROOT/PREPARE).read_bytes());require(approved['approval_sha256']==r['approval_sha256'] and approved['candidate']==candidate and git('rev-parse',candidate+'^{tree}')==approved['candidate_tree'] and file_facts(ROOT/'NOTICE')['sha256']==approved['notice_sha256'] and file_facts(ROOT/'README.md')['sha256']==approved['readme_sha256'],'Approval or reviewed source binding differs')
    require(positive(r['artifact_id']) and positive(r['prepare_run_id']),'Bad source API IDs')
    prior=ghget(f'repos/{REPO}/actions/runs/{r["prepare_run_id"]}');artifact=ghget(f'repos/{REPO}/actions/artifacts/{r["artifact_id"]}')
    require(positive(artifact.get('size_in_bytes')) and artifact['size_in_bytes']<=200*1024*1024,'Source artifact bound exceeded')
    out.mkdir();archive=out/'source-artifact.zip';ghget(f'repos/{REPO}/actions/artifacts/{r["artifact_id"]}/zip',archive);zfacts=file_facts(archive)
    with zipfile.ZipFile(archive) as z:
        names={'native-source-kit.tar.gz','source-index.json','prepare-receipt.json'};require(len(z.infolist())==3 and set(z.namelist())==names and all(not m.is_dir() and not ((m.external_attr>>16)&0o170000)==0o120000 for m in z.infolist()),'Unsafe/extra source artifact member')
        require(sum(m.file_size for m in z.infolist())<=200*1024*1024,'Unbounded source artifact expansion')
        for n in names:
            with z.open(n) as f,(out/n).open('xb') as g:shutil.copyfileobj(f,g)
    archive.unlink();inner={n:file_facts(out/n) for n in names};receipt=readjson(out/'prepare-receipt.json');resume_request(r,prior,artifact,candidate,receipt,zfacts,inner)
    kit_audit(out/'native-source-kit.tar.gz',readjson(out/'source-index.json'),candidate)
    print('SOURCE FIRST RETENTION GATE: exact owner-attested source artifact verified; no release authorized')
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('candidate='+candidate+'\n')

def rehydrate(kit,index,arch,candidate,work,carrier):
    idx=readjson(index);builder=work/('native-launch-helper-'+arch);work.mkdir();kit_audit(kit,idx,candidate,restore=(arch,builder))
    result=work/'relinked';subprocess.run(['python3',str(P(__file__).with_name('user_relink.py')),'--builder',str(builder),'--output',str(result)],check=True,timeout=180)
    shutil.copyfile(result/'bridge',builder/'relink/bridge');native=builder/'native'/arch;native.mkdir(parents=True)
    shutil.copyfile(result/'manifest.json',native/'manifest.json')
    for n in NAMES:
        (native/n).mkdir();dest=native/n/n;shutil.copyfile(result/'bridge',dest);dest.chmod(0o755)
    validate_builder(builder,arch,candidate)
    carrier.mkdir();shutil.copytree(builder,carrier/'builder');shutil.copyfile(kit,carrier/'native-source-kit.tar.gz');shutil.copyfile(index,carrier/'source-index.json')
    notice,license=text_terms();(carrier/'NOTICE').write_bytes(notice);(carrier/'LICENSE').write_bytes(license)
    write_json(carrier/'carrier.json',{'candidate':candidate,'arch':arch,'source_kit':file_facts(kit),'source_index':file_facts(index),'notice':facts(notice),'license':facts(license),'builder_files':{n:file_facts(p) for n,p in regular_inventory(builder).items()}})
    check_carrier(carrier,kit,index,arch,candidate)

def check_carrier(carrier,kit,index,arch,candidate,out=None):
    require({p.name for p in carrier.iterdir()}=={'builder','native-source-kit.tar.gz','source-index.json','NOTICE','LICENSE','carrier.json'},'Unexpected or incomplete source-complete carrier')
    notice,license=text_terms();require(read(carrier/'NOTICE')==notice and read(carrier/'LICENSE')==license,'Carrier lacks actual terms')
    require(file_facts(carrier/'native-source-kit.tar.gz')==file_facts(kit) and file_facts(carrier/'source-index.json')==file_facts(index),'Carrier source bytes differ from preserved first source')
    builder=carrier/'builder';validate_builder(builder,arch,candidate)
    expected={'candidate':candidate,'arch':arch,'source_kit':file_facts(kit),'source_index':file_facts(index),'notice':facts(notice),'license':facts(license),'builder_files':{n:file_facts(p) for n,p in regular_inventory(builder).items()}}
    require(readjson(carrier/'carrier.json')==expected,'Carrier manifest differs')
    kit_audit(kit,readjson(index),candidate)
    with tarfile.open(kit,'r:gz') as t:
        for n in ('build-provenance.json',*('relink/'+m for m in SOURCE_FILES),*(x for x in regular_inventory(builder) if x.startswith('notices/'))):
            with t.extractfile('builders/'+arch+'/'+n) as f:require(stream(f)==file_facts(builder/n),'Carrier builder/retained source differs: '+n)
    if out:shutil.copytree(builder,out)

def main():
    p=argparse.ArgumentParser();s=p.add_subparsers(dest='mode',required=True)
    def cmd(name,fields):
        q=s.add_parser(name)
        for n in fields.split():q.add_argument('--'+n,required=True,type=P if n in ('builder','out','recipe','kit','index','receipt','request','work','carrier') else str)
        return q
    cmd('prepare-check','request candidate');cmd('strip','builder arch candidate out recipe');cmd('seal','kit index receipt candidate approval');cmd('restore-source','request out');cmd('rehydrate','kit index arch candidate work carrier');cmd('unwrap','carrier kit index arch candidate out')
    a=p.parse_args()
    if a.mode=='prepare-check':
        require_context();require(git('rev-parse','HEAD')==a.candidate==os.environ.get('GITHUB_SHA'),'Exact prepare control required');r=prepare_request(a.request.read_bytes());verify_prepare(r,a.candidate);print('Authorized prepare manifest valid; source-only phase')
        with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('candidate='+r['candidate']+'\n'+'approval='+r['approval_sha256']+'\n')
    elif a.mode=='strip':strip_builder(a.builder,a.arch,a.candidate,a.out,a.recipe)
    elif a.mode=='seal':seal(a.kit,a.index,a.receipt,a.candidate,a.approval)
    elif a.mode=='restore-source':restore_source(a.request,a.out)
    elif a.mode=='rehydrate':rehydrate(a.kit,a.index,a.arch,a.candidate,a.work,a.carrier)
    elif a.mode=='unwrap':check_carrier(a.carrier,a.kit,a.index,a.arch,a.candidate,a.out)
if __name__=='__main__':main()
