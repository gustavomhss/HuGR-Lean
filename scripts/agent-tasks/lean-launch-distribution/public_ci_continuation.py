#!/usr/bin/env python3
"""One request-only continuation of the exact failed source-first CI run.
No write API, no new native build, no override of tests or publication hold.
"""
import argparse, datetime, hashlib, json, os, pathlib, shutil, subprocess, zipfile, http.client, urllib.parse, re
import public_ci_source_first as source
from native_archive import require, write_json
from source_delivery_stage import file_facts
from release_readback import parse_json
P=pathlib.Path
ROOT=source.ROOT; REPO=source.REPO; DIR=source.DIR
BRANCH='codex/lean-0163-public-ci-log-transport'
FAILED_BRANCH='codex/lean-0163-public-ci-continuation'
FAILED_HEAD='ab6c365d89f666267ffc8f04b392f5f6621c5e66'
FAILED_RUN=52338286926
FAILED_JOB=161874675175
BASE='3e90a43e1412eff73bc267a578890113ce84b2c5'
CANDIDATE='59c4666d0effcfd79cfe9ae0a66be5c16c86d05b'
ORIGINAL_REQUEST=DIR+'/continuation.request.json';REQUEST=DIR+'/continuation.transport.request.json';CONTRACT=DIR+'/continuation.contract.json'
PLAN_PATHS={CONTRACT,'scripts/agent-tasks/lean-launch-distribution/public_ci_continuation.py',
            '.github/workflows/public-ci-continuation.yml','.github/workflows/public-ci-continuation-pack.yml'}
TRANSPORT_PATHS={'scripts/agent-tasks/lean-launch-distribution/public_ci_continuation.py','.github/workflows/public-ci-continuation.yml'}
def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args]).decode().strip()
def readjson(p):return parse_json(p.read_bytes())
def validate_context(request,contract):
    require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and os.environ.get('GITHUB_REPOSITORY')==REPO and os.environ.get('GITHUB_EVENT_NAME')=='push' and os.environ.get('GITHUB_REF')=='refs/heads/'+BRANCH and os.environ.get('GITHUB_RUN_ATTEMPT')=='1','Wrong one-attempt continuation context')
    head=git('rev-parse','HEAD');plan=request['plan_commit'];require(head==os.environ.get('GITHUB_SHA') and git('rev-parse','HEAD^')==plan and git('rev-parse',plan+'^')==FAILED_HEAD,'Request and plan ancestry differ')
    require(git('rev-parse',plan+'^{tree}')==request['plan_tree'] and set(git('diff','--name-only',FAILED_HEAD,plan).splitlines())==TRANSPORT_PATHS and git('diff','--name-only',plan,head)==REQUEST,'Unexpected workflow/request edits')
    require(set(request)=={'schema','plan_commit','plan_tree','contract_sha256','approval_sha256','scope'} and request['schema']==1 and request['scope']=='single-corrected-log-transport-continuation' and request['contract_sha256']==file_facts(ROOT/CONTRACT)['sha256'] and request['approval_sha256']==contract['owner_authorization_sha256'],'Request contract or owner authorization differs')
    require(contract['candidate']==CANDIDATE and contract['prior_head']==BASE and contract['prior_run']==52328008730 and contract['prior_attempt']==1,'Wrong prior campaign')
    require(set(git('diff','--name-only',CANDIDATE,head).splitlines())=={source.RESUME,*PLAN_PATHS,ORIGINAL_REQUEST,REQUEST},'Frozen candidate changed')
    r=readjson(ROOT/source.RESUME);require(r['candidate']==CANDIDATE and r['prepare_run_id']==52325751002 and r['retention_evidence_sha256']==contract['retention_evidence_sha256'] and r['approval_sha256']==contract['owner_authorization_sha256'] and r['source_kit']==contract['source_kit'] and r['source_index']==contract['source_index'] and r['prepare_receipt']==contract['prepare_receipt'],'Actual retained source request differs')
    source.text_terms()

def check_unique_run(rows,run_id,head):
    require(rows['total_count']==1 and len(rows['workflow_runs'])==1,'Already another continuation run exists; stop')
    row=rows['workflow_runs'][0]
    require(row['id']==run_id and row['run_attempt']==1 and row['head_sha']==head and row['head_branch']==BRANCH and row['path']=='.github/workflows/public-ci-continuation.yml' and row['event']=='push','Wrong or repeated continuation dispatch')

def check_failed_continuation(run,rows,artifacts,branch_runs):
    require(run['id']==FAILED_RUN and run['run_attempt']==1 and run['head_sha']==FAILED_HEAD and run['head_branch']==FAILED_BRANCH and run['path']=='.github/workflows/public-ci-continuation.yml' and run['event']=='push' and run['status']=='completed' and run['conclusion']=='failure' and run['repository']['full_name']==REPO,'Previous continuation identity differs')
    require(branch_runs['total_count']==1 and len(branch_runs['workflow_runs'])==1,'Previous continuation was dispatched again')
    old=branch_runs['workflow_runs'][0]
    require(old['id']==FAILED_RUN and old['run_attempt']==1 and old['head_sha']==FAILED_HEAD and old['status']=='completed' and old['conclusion']=='failure','Previous continuation dispatch changed')
    expected={161874675175:('gate','failure'),161874789456:('mac','skipped'),161874790765:('pack','skipped'),161874791647:('consumers','skipped'),161874792303:('native','skipped')}
    require(rows['total_count']==5 and len(rows['jobs'])==5 and {j['id']:(j['name'],j['conclusion']) for j in rows['jobs']}==expected and all(j['status']=='completed' for j in rows['jobs']),'Previous continuation job inventory changed')
    gate=next(j for j in rows['jobs'] if j['id']==FAILED_JOB)
    require([s['name'] for s in gate['steps'] if s['conclusion']=='failure']==['Verify exact prior failure, retained source and both existing source-complete carriers'],'Previous continuation failed at a different step')
    require([s['name'] for s in gate['steps'] if s['conclusion']=='skipped'].count('Run actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02')==4 and any(s['name']=='Source access before any executable artifact, same workflow run' and s['conclusion']=='skipped' for s in gate['steps']),'Previous continuation upload/readback state differs')
    require(artifacts['total_count']==0 and artifacts['artifacts']==[],'Previous continuation produced artifacts')

def check_run(row,c):
    require(row['id']==c['prior_run'] and row['run_attempt']==1 and row['head_sha']==BASE and row['head_branch']==c['prior_branch'] and row['path']=='.github/workflows/public-ci-source-first-qualify.yml' and row['event']=='push' and row['status']=='completed' and row['conclusion']=='failure' and row['repository']['full_name']==REPO,'Not exact prior failed qualification')
def check_jobs(rows,c):
    require(rows['total_count']==17 and len(rows['jobs'])==17,'Prior job inventory differs')
    wanted={x['id']:x for x in c['expected_jobs']};require(len(wanted)==17,'Invalid prior expected inventory')
    actual={x['id']:{k:x[k] for k in ('id','name','conclusion')} for x in rows['jobs']}
    require(actual==wanted and all(x['status']=='completed' for x in rows['jobs']),'Prior job status/name/ID differs')
    require(sum(x['conclusion']=='success' for x in actual.values())==13 and sum(x['conclusion']=='failure' for x in actual.values())==1 and sum(x['conclusion']=='skipped' for x in actual.values())==3,'Prior outcome mix differs')
    mac=next(x for x in rows['jobs'] if x['id']==c['failure_job'])
    require(mac['name']=='canonical / general (macos-15-intel)' and mac['conclusion']=='failure' and [x['name'] for x in mac['steps'] if x['conclusion']=='failure']==['Run node scripts/ci-test-partition.mjs general'],'Different failed step')
# Official REST job-log download returns a short-lived 302 redirect; consume
# inert bounded bytes, never render terminal control sequences or relax gh CLI.
# Baseline from actual connector-decoded UTF-8 (no replacement characters).
# If raw server bytes differ even by formatting, fail closed.
LOG_JOB=161840839033
LOG_BYTES=1350622
LOG_SHA256='c0f9cbaf3cc32d106ea93844d3b3deae490ac27252813ed9c36748f7684a5a05'
def log_redirect(location):
    require(isinstance(location,str) and all(32<ord(c)<127 for c in location),'Unsafe job-log redirect')
    u=urllib.parse.urlsplit(location)
    require(u.scheme=='https' and u.username is None and u.password is None and u.port in (None,443) and not u.fragment and u.path.startswith('/') and bool(u.query),'Unsafe job-log redirect')
    host=u.hostname or ''
    require(host=='results-receiver.actions.githubusercontent.com' or re.fullmatch(r'[a-z0-9-]+\.blob\.core\.windows\.net',host),'Unexpected job-log storage host')
    return host,u.path+'?'+u.query

def read_job_log_bytes(token,connection_factory=http.client.HTTPSConnection,expected_bytes=LOG_BYTES):
    # Only the fixed public job GET, no generic URL or job parameter. The
    # bearer is sent to api.github.com only; second connection is separate.
    require(isinstance(token,str) and token and not any(c in token for c in '\r\n'),'Missing or invalid Actions read credential')
    a=b=None
    try:
        a=connection_factory('api.github.com',timeout=30)
        a.request('GET',f'/repos/{REPO}/actions/jobs/{LOG_JOB}/logs',headers={'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'HuGR-Lean-fixed-log-proof','Authorization':'Bearer '+token})
        r=a.getresponse();require(r.status==302,'Job-log API did not return expected redirect')
        locs=[v for k,v in r.getheaders() if k.lower()=='location'];require(len(locs)==1,'Ambiguous job-log redirect')
        host,path=log_redirect(locs[0]);r.close();a.close();a=None
        b=connection_factory(host,timeout=90)
        b.request('GET',path,headers={'User-Agent':'HuGR-Lean-fixed-log-proof','Accept-Encoding':'identity'})
        r=b.getresponse();require(r.status==200 and r.getheader('Content-Encoding','identity')=='identity','Job-log byte download not exact HTTP 200')
        supplied=r.getheader('Content-Length');require(supplied is None or (supplied.isdecimal() and int(supplied)==expected_bytes),'Job-log length header differs')
        data=r.read(expected_bytes+1);require(len(data)==expected_bytes,'Job-log actual byte length differs');r.close();return data
    except (OSError,http.client.HTTPException,ValueError,TypeError):
        # Never expose bearer, signed URL, response headers/body or raw ANSI.
        raise ValueError('Fixed job-log byte download refused; no log rendered') from None
    finally:
        if a is not None:a.close()
        if b is not None:b.close()

def sanitize_fixed_log(data,expected_bytes=LOG_BYTES,expected_sha=LOG_SHA256,expected_sgr=10):
    require(len(data)==expected_bytes and hashlib.sha256(data).hexdigest()==expected_sha,'Fixed original job-log bytes differ')
    try:log=data.decode('utf-8','strict')
    except UnicodeError:raise ValueError('Invalid original job-log UTF-8') from None
    # Exact observed harmless display-only SGR forms, never arbitrary ANSI
    # stripping. Any other control (incl OSC/CSI/cursor or C1) fails closed.
    seqs=('\x1b[36;1m','\x1b[0m');require(sum(log.count(x) for x in seqs)==expected_sgr,'Unexpected original SGR count')
    for seq in seqs:log=log.replace(seq,'')
    require(not any((ord(c)<32 and c not in '\t\n') or 127<=ord(c)<=159 for c in log),'Unexpected log control sequence')
    return log

def check_log(log):
    required=('not ok 653 - private capture bounds and invalid UTF8 keep fixed errors without publishing content','spawnSync python3 ETIMEDOUT','tests/gh-actions-codex-terminal-topology.test.ts:138:16','# pass 3239','# fail 1','# skipped 59')
    require(all(x in log for x in required) and log.count('not ok ')==1,'Not the diagnosed isolated Mac fixture timeout')
def check_artifact(a,expected,c):
    require(a['id']==expected['id'] and a['name']==expected['name'] and a['size_in_bytes']==expected['bytes'] and a['digest']=='sha256:'+expected['sha256'] and a['created_at']==expected['created_at'] and a['expired'] is False and a['workflow_run']['id']==c['prior_run'] and a['workflow_run']['head_sha']==BASE,'Prior artifact identity changed')
    require(datetime.datetime.fromisoformat(a['expires_at'].replace('Z','+00:00'))>datetime.datetime.now(datetime.timezone.utc),'Prior artifact expired')
def unpack(zpath,dest,expected):
    require(file_facts(zpath)=={'bytes':expected['bytes'],'sha256':expected['sha256']},'Prior artifact ZIP differs')
    dest.mkdir()
    with zipfile.ZipFile(zpath) as z:
        rows=z.infolist()
        require(len(rows)==len(set(z.namelist())) and all(not m.is_dir() and all(x not in ('','.','..') for x in m.filename.split('/')) and not ((m.external_attr>>16)&0o170000)==0o120000 for m in rows) and sum(m.file_size for m in rows)<=200*1024*1024,'Unsafe artifact ZIP')
        for m in rows:
            p=dest/m.filename;p.parent.mkdir(parents=True,exist_ok=True)
            with z.open(m) as f,p.open('xb') as g:shutil.copyfileobj(f,g)
def gate(out):
    c=readjson(ROOT/CONTRACT);r=readjson(ROOT/REQUEST);validate_context(r,c)
    check_unique_run(source.ghget(f'repos/{REPO}/actions/runs?branch=codex%2Flean-0163-public-ci-log-transport&event=push&per_page=100'),int(os.environ['GITHUB_RUN_ID']),os.environ['GITHUB_SHA'])
    check_failed_continuation(source.ghget(f'repos/{REPO}/actions/runs/{FAILED_RUN}'),source.ghget(f'repos/{REPO}/actions/runs/{FAILED_RUN}/jobs?per_page=100'),source.ghget(f'repos/{REPO}/actions/runs/{FAILED_RUN}/artifacts?per_page=100'),source.ghget(f'repos/{REPO}/actions/runs?branch=codex%2Flean-0163-public-ci-continuation&event=push&per_page=100'))
    run=source.ghget(f'repos/{REPO}/actions/runs/{c["prior_run"]}');check_run(run,c)
    jobs=source.ghget(f'repos/{REPO}/actions/runs/{c["prior_run"]}/jobs?per_page=100');check_jobs(jobs,c)
    require(c['failure_job']==LOG_JOB,'Wrong fixed log job');check_log(sanitize_fixed_log(read_job_log_bytes(os.environ.get('GH_TOKEN',''))))
    inventory=source.ghget(f'repos/{REPO}/actions/runs/{c["prior_run"]}/artifacts?per_page=100')
    require(inventory['total_count']==5 and len(inventory['artifacts'])==5 and {a['id'] for a in inventory['artifacts']}=={a['id'] for a in c['artifacts']},'Original artifact inventory differs')
    print('LOG PROOF: exact original job bytes, hash, inert SGR cleanup and six timeout assertions verified; previous failed continuation has no artifacts')
    # The actual last source-only retention remains independently verified.
    prior_source=source.ghget(f'repos/{REPO}/actions/artifacts/18063526657')
    require(prior_source['digest']=='sha256:e800c9dc9459c3747ca2b92ed29548e19d900084f7d506b8e8b30c43d853d895' and prior_source['workflow_run']['head_sha']==CANDIDATE and prior_source['expired'] is False,'Exact prior source-only artifact unavailable')
    out.mkdir();work=out/'verified-inputs';work.mkdir();parts={}
    for a in c['artifacts']:
        meta=source.ghget(f'repos/{REPO}/actions/artifacts/{a["id"]}');check_artifact(meta,a,c)
        path=work/(a['name']+'.zip');source.ghget(f'repos/{REPO}/actions/artifacts/{a["id"]}/zip',path);dest=work/a['name'];unpack(path,dest,a);parts[a['name']]=dest
    kit=parts['native-launch-source-kit-1']/'native-source-kit.tar.gz';idx=parts['native-launch-source-index-1']/'source-index.json';rec=parts['retained-source-proof-1']/'prepare-receipt.json'
    require(file_facts(kit)==c['source_kit'] and file_facts(idx)==c['source_index'] and file_facts(rec)==c['prepare_receipt'],'Same retained source materials required')
    require({p.name for p in kit.parent.iterdir()}=={kit.name} and {p.name for p in idx.parent.iterdir()}=={idx.name} and {p.name for p in rec.parent.iterdir()}=={rec.name},'Unexpected source artifact member')
    source.kit_audit(kit,readjson(idx),CANDIDATE)
    for arch in source.ARCHES:source.check_carrier(parts['public-native-carrier-'+arch+'-1'],kit,idx,arch,CANDIDATE)
    retained=out/'retained-source';retained.mkdir()
    for p in (kit,idx,rec):shutil.copyfile(p,retained/p.name)
    write_json(retained/'continuation-gate.json',{'candidate':CANDIDATE,'prior_run':c['prior_run'],'prior_head':BASE,'prior_jobs_exact':True,'failed_transport_run':FAILED_RUN,'failed_transport_head':FAILED_HEAD,'failed_transport_no_artifacts':True,'original_log':{'job':LOG_JOB,'bytes':LOG_BYTES,'sha256':LOG_SHA256,'exact':True},'single_timeout_observed':True,'same_source_kit':file_facts(kit),'both_existing_carriers_verified':True,'no_new_carrier_upload':True,'owner_retention_digest':c['retention_evidence_sha256'],'legal_review_approved':False,'publication_blocked':True})
    # Only the four source/JSON files will be uploaded. No helper in output path.
    require(set(p.name for p in retained.iterdir())=={'native-source-kit.tar.gz','source-index.json','prepare-receipt.json','continuation-gate.json'},'Unexpected export')
    shutil.rmtree(work)
    print('CONTINUATION GATE: exact prior failed fixture, retained sources and both source-complete carriers verified; no new helper upload')
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('candidate='+CANDIDATE+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=P,required=True);gate(p.parse_args().out)
