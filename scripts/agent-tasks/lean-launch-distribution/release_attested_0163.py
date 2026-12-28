#!/usr/bin/env python3
"""PRIVATE PREPARATION: alternative verifiable integrity policy for 0.16.3.

The original 52369027506 immutable-release gate failed correctly. This new
policy requires separate explicit owner authorization before activation.
It certifies observed exact bytes via a custom *verification* attestation,
never claims that the release is immutable or that it was built in this run.
No release/tag/edit/delete/republish operations exist in this file.
"""
import argparse,datetime,hashlib,json,os,pathlib,subprocess,time,urllib.error,re
import release_publish_0163 as q
from native_archive import require,write_json
from source_delivery_stage import file_facts
from release_readback import parse_json,anonymous_get,verify_tag,measure_assets,asset_url,ASSET_HOSTS,API
from source_first_contract import verify_release_notes
from source_first_hydrate import npm_absent
m=q.m;P=pathlib.Path;ROOT=m.ROOT
FAILED_RUN=52369027506;FAILED_HEAD='2dc9822ef7241ec984ced4ea2e875a247534905a'
FAILED_JOBS={161980135632:('github','failure'),161980554722:('npm','skipped'),161980555435:('mcp','skipped')}
REVISED_OWNER_SHA='a5b82155c0e0c594eda6171c9222876505995d49bfbe9f1b4a9c505988fd695d'
SIGN_RUN=52374651242;SIGN_HEAD='5a3a836012f8c9b0f52a8b95f9d5fb9acbec3650'
SIGN_JOBS={161999449324:('attest','failure'),161999990857:('npm','skipped'),161999991776:('mcp','skipped')}
BUNDLE_SHA='6cc756ceac8d53c2f9c0d0fb06fe24fe908384b48206094f07e2f02b385262d5'
REQUEST='docs/benchmark/lean-source-first-implementation/publication-attested-continuation.request.json'
CONTROL='scripts/agent-tasks/lean-launch-distribution/release_attested_0163.py'
PLAN_PATHS={m.WF,CONTROL}
PREDICATE_TYPE='https://github.com/gustavomhss/HuGR-Lean/attestations/release-byte-verification/v1'
def preflight(req):
    require(re.fullmatch('[a-f0-9]{64}',REVISED_OWNER_SHA),'No exact revised owner authorization; hold')
    require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and os.environ.get('GITHUB_REPOSITORY')==m.REPO and os.environ.get('GITHUB_EVENT_NAME')=='push' and os.environ.get('GITHUB_REF')=='refs/heads/'+m.BRANCH and os.environ.get('GITHUB_RUN_ATTEMPT')=='1','Wrong one-shot revised transition context')
    head=m.git('rev-parse','HEAD');plan=req['plan_commit']
    require(head==os.environ.get('GITHUB_SHA') and m.git('rev-parse','HEAD^')==plan and m.git('rev-parse',plan+'^')==SIGN_HEAD,'Wrong preserved failed run / revised plan ancestry')
    expected={'schema':1,'scope':'explicit-mutable-release-signed-byte-verification-then-npm-then-mcp','candidate':m.CANDIDATE,'qualified_run':m.QUAL_RUN,'draft_run':q.DRAFT_RUN,'failed_publication_run':FAILED_RUN,'failed_publication_head':FAILED_HEAD,'release_id':q.RELEASE_ID,'inventory_sha256':m.INVENTORY_SHA,'original_owner_authorization_sha256':m.OWNER_SHA,'revised_owner_authorization_sha256':REVISED_OWNER_SHA,'owner_retention_receipt_sha256':m.RETENTION_SHA,'integrated_default':q.INTEGRATED,'plan_commit':plan,'plan_tree':m.git('rev-parse',plan+'^{tree}'),'external_legal_review_obtained':False,'immutability_claimed':False,'attestation_kind':'post-publication-byte-verification','existing_signed_run':SIGN_RUN,'existing_signed_head':SIGN_HEAD,'existing_bundle_canonical_sha256':BUNDLE_SHA}
    require(req==expected,'Wrong exact revised owner request')
    require(set(m.git('diff','--name-only',SIGN_HEAD,plan).splitlines())==PLAN_PATHS and m.git('diff','--name-only',plan,head)==REQUEST and m.git('rev-parse',m.CANDIDATE+'^{tree}')==m.CANDIDATE_TREE,'Product or plan changed')
    ev=parse_json(P(os.environ['GITHUB_EVENT_PATH']).read_bytes());require(ev['before']==plan and ev['after']==head and ev['ref']=='refs/heads/'+m.BRANCH and ev['repository']['full_name']==m.REPO and not ev['created'] and not ev['deleted'] and not ev['forced'] and ev['sender']['login']==os.environ.get('GITHUB_ACTOR')==os.environ.get('GITHUB_TRIGGERING_ACTOR'),'Wrong single request push')
    rr=m.jget('/actions/runs?branch=codex%2Flean-0163-release-control&event=push&per_page=100');require(rr['total_count']==len(rr['workflow_runs'])==4,'Expected exactly draft, immutable failure, prior signed run and current continuation; no repeat')
    by={a['id']:a for a in rr['workflow_runs']};old=by[q.DRAFT_RUN];bad=by[FAILED_RUN];signed=by[SIGN_RUN];cur=by[int(os.environ['GITHUB_RUN_ID'])]
    require(old['head_sha']==q.DRAFT_HEAD and old['run_attempt']==1 and old['status']=='completed' and old['conclusion']=='success' and bad['head_sha']==FAILED_HEAD and bad['run_attempt']==1 and bad['status']=='completed' and bad['conclusion']=='failure' and cur['head_sha']==head and cur['run_attempt']==1 and cur['head_branch']==m.BRANCH and cur['path']==m.WF and cur['event']=='push','Prior release execution identities differ')
    jobs=m.jget('/actions/runs/'+str(FAILED_RUN)+'/jobs?per_page=100');require(jobs['total_count']==len(jobs['jobs'])==3 and {j['id']:(j['name'],j['conclusion']) for j in jobs['jobs']}==FAILED_JOBS and all(j['status']=='completed' for j in jobs['jobs']),'Prior failure/skipped state changed')
    arts=m.jget('/actions/runs/'+str(FAILED_RUN)+'/artifacts?per_page=100');require(arts['total_count']==0 and arts['artifacts']==[],'Prior failed write run artifacts differ')
    require(signed['head_sha']==SIGN_HEAD and signed['run_attempt']==1 and signed['status']=='completed' and signed['conclusion']=='failure' and signed['path']==m.WF and signed['event']=='push' and signed['run_started_at']=='2026-12-28T20:02:32Z' and signed['updated_at']=='2026-12-28T20:03:27Z','Earlier signed run identity changed')
    sj=m.jget('/actions/runs/'+str(SIGN_RUN)+'/jobs?per_page=100')
    require(sj['total_count']==len(sj['jobs'])==3 and {j['id']:(j['name'],j['conclusion']) for j in sj['jobs']}==SIGN_JOBS and all(j['status']=='completed' for j in sj['jobs']),'Earlier signed run job inventory changed')
    steps={x['name']:x['conclusion'] for j in sj['jobs'] if j['id']==161999449324 for x in j['steps']}
    require(steps.get('Verify actual public exact corresponding source, package, manifest and checksums')=='success' and steps.get('Sign custom post-publication byte-verification claim (not build or immutable release)')=='success' and steps.get('Verify all five signed subjects, exact signer/workflow/commit and fresh actual public bytes')=='failure','Earlier signing/verification steps differ')
    sa=m.jget('/actions/runs/'+str(SIGN_RUN)+'/artifacts?per_page=100');require(sa['total_count']==0 and sa['artifacts']==[],'Prior signed run was unexpectedly modified')
    require(m.check_integrated()==q.INTEGRATED,'Integrated default changed');m.check_qual()
    m.cmd(['bash','scripts/release-assert-tag.sh',m.TAG,m.CANDIDATE],'Exact existing candidate release tag')
def verify_mutable_metadata(release,assets,proof,notes):
    # This is an intentionally DIFFERENT policy, only under the explicit
    # revised authorization. Never fake immutable=true or native release attestation.
    require(release.get('id')==q.RELEASE_ID and release.get('tag_name')==m.TAG and release.get('draft') is False and release.get('prerelease') is False and release.get('immutable') is False and release.get('published_at')=='2026-12-28T19:30:37Z' and release.get('html_url')==q.REPO_URI+'/releases/tag/'+m.TAG,'Not the same actual published mutable release')
    verify_release_notes(release,m.VERSION,notes)
    rows=release.get('assets');require(isinstance(rows,list) and len(rows)==5==len(assets),'Wrong five-asset release inventory')
    names=set();ids=set()
    for a in rows:
        n=a['name'];i=a['id'];require(n in assets and n not in names and type(i) is int and i>0 and i not in ids and a['state']=='uploaded' and a['size']==assets[n]['bytes'] and a['digest']=='sha256:'+assets[n]['sha256'] and a['browser_download_url']==asset_url(m.VERSION,n),'Actual release asset differs')
        names.add(n);ids.add(i)
    require(names==set(assets),'Missing release asset')
    q.asset_ids(release,proof)
def read_public(stage,assets,proof,body):
    get=lambda u:anonymous_get(u,{'api.github.com'},4*1024*1024,True)
    actual=m.jget('/releases/'+str(q.RELEASE_ID));verify_mutable_metadata(actual,assets,proof,body)
    anon=get(API+'/releases/tags/'+m.TAG);verify_mutable_metadata(anon,assets,proof,body);verify_tag(get,m.VERSION,m.CANDIDATE)
    got=measure_assets(m.VERSION,assets,lambda u,n,nbytes:anonymous_get(u,ASSET_HOSTS,nbytes))
    require(got==assets and {n:file_facts(stage/n) for n in assets}==assets,'Verified five public/local byte identities differ')
    again=get(API+'/releases/tags/'+m.TAG);verify_mutable_metadata(again,assets,proof,body);verify_tag(get,m.VERSION,m.CANDIDATE)
    current=m.jget('/releases/'+str(q.RELEASE_ID));verify_mutable_metadata(current,assets,proof,body)
    m.cmd(['bash','scripts/release-assert-tag.sh',m.TAG,m.CANDIDATE],'Check exact mutable tag after public asset readback')
    return got
def expected_predicate(assets,proof,body,head,run_id):
    require(len(assets)==5 and set(assets)==set(proof['assets']),'Wrong subject inventory')
    return {'schema':1,'kind':'post-publication-exact-byte-verification','candidate':m.CANDIDATE,'candidate_tree':m.CANDIDATE_TREE,'qualified_run':m.QUAL_RUN,'draft_run':q.DRAFT_RUN,'failed_immutable_gate_run':FAILED_RUN,'release_id':q.RELEASE_ID,'release_tag':m.TAG,'release_published_utc':'2026-12-28T19:30:37Z','release_immutable':False,'native_release_attestation_claimed':False,'build_provenance_claimed':False,'version':m.VERSION,'frozen_inventory_sha256':m.INVENTORY_SHA,'release_notes_sha256':hashlib.sha256(body).hexdigest(),'subjects':{n:{'asset_id':proof['assets'][n]['id'],'bytes':a['bytes'],'sha256':a['sha256']} for n,a in sorted(assets.items())},'public_unauthenticated_exact_byte_readback':True,'owner_revised_authorization_sha256':REVISED_OWNER_SHA,'owner_retention_receipt_sha256':m.RETENTION_SHA,'attester_control_commit':head,'attester_run':run_id}
def verify_statement(response,assets,predicate,run_started,now):
    # gh performs Sigstore signature, issuer, cert/ref/commit/predicate policy
    # checks; this binds the exact verified statement, all five subjects and
    # the actual deterministic verification claim delivered by that run.
    require(isinstance(response,list) and len(response)==1,'Ambiguous/no verified attestation')
    require(hashlib.sha256(q.canonical(response[0]['attestation']['bundle'])).hexdigest()==BUNDLE_SHA,'Not the exact already-issued bundle')
    result=response[0]['verificationResult'];statement=result['statement']
    require(statement['predicateType']==PREDICATE_TYPE and statement['predicate']==predicate,'Signed byte-verification predicate differs')
    subjects=statement['subject'];require(len(subjects)==5 and len({x['name'] for x in subjects})==5 and {x['name']:x['digest'] for x in subjects}=={n:{'sha256':a['sha256']} for n,a in assets.items()},'Attested five exact subject names/digests differ')
    signed=result['signature']['certificate'] # Actual verified gh 2.108.0 / public bundle schema; never consume unverified payload
    head=predicate['attester_control_commit'];ref='refs/heads/'+m.BRANCH;run_id=predicate['attester_run'];signer=q.REPO_URI+'/'+m.WF+'@'+ref
    require(signed['runInvocationURI']==q.REPO_URI+'/actions/runs/'+str(run_id)+'/attempts/1' and signed['sourceRepositoryURI']==q.REPO_URI and signed['sourceRepositoryDigest']==head and signed['sourceRepositoryRef']==ref and signed['buildConfigURI']==signer and signed['buildConfigDigest']==head and signed['buildTrigger']=='push' and signed['runnerEnvironment']=='github-hosted' and signed['subjectAlternativeName']==signer and signed['issuer']=='https://token.actions.githubusercontent.com','Trusted attestation certificate run, repository, ref or digest differs')
    stamps=result.get('verifiedTimestamps');require(isinstance(stamps,list) and stamps,'No verified transparency/timestamp evidence')
    times=[datetime.datetime.fromisoformat(t['timestamp'].replace('Z','+00:00')) for t in stamps]
    published=datetime.datetime.fromisoformat('2026-12-28T19:30:37+00:00')
    require(run_started.tzinfo is not None and now.tzinfo is not None and all(t.tzinfo is not None and max(published,run_started)<=t<=now+datetime.timedelta(seconds=30) for t in times),'Trusted attestation timestamp not in actual post-publication invocation')
    return {'run_invocation':signed['runInvocationURI'],'source_repository_digest':signed['sourceRepositoryDigest'],'verified_timestamps':stamps}
def verify_signed(out,stage,assets,proof,body):
    head=SIGN_HEAD;run_id=SIGN_RUN;pred=expected_predicate(assets,proof,body,head,run_id)
    signer=q.REPO_URI+'/'+m.WF+'@refs/heads/'+m.BRANCH
    actual=m.jget('/actions/runs/'+str(run_id));require(actual['id']==run_id and actual['head_sha']==head and actual['head_branch']==m.BRANCH and actual['run_attempt']==1 and actual['event']=='push' and actual['status']=='completed' and actual['conclusion']=='failure','Actual attester run identity differs')
    run_started=datetime.datetime.fromisoformat(actual['run_started_at'].replace('Z','+00:00'));trusted={}
    for n in sorted(assets):
        raw=m.cmd(['gh','attestation','verify',str(stage/n),'--repo',m.REPO,'--predicate-type',PREDICATE_TYPE,'--cert-identity',signer,'--cert-oidc-issuer','https://token.actions.githubusercontent.com','--source-ref','refs/heads/'+m.BRANCH,'--source-digest',head,'--signer-digest',head,'--deny-self-hosted-runners','--format','json'],'Verify exact signed byte claim for '+n,180)
        require(len(raw)<=8*1024*1024,'Oversized attestation verification')
        trusted[n]=verify_statement(parse_json(raw),assets,pred,run_started,datetime.datetime.fromisoformat(actual['updated_at'].replace('Z','+00:00')))
    write_json(out/'verified-integrity-attestation.json',{'predicate_type':PREDICATE_TYPE,'predicate':pred,'five_verified_subjects':True,'sigstore_verified':True,'release_immutable':False,'native_release_attestation_claimed':False,'build_provenance_claimed':False,'signer_identity':signer,'verified_source_ref':'refs/heads/'+m.BRANCH,'verified_source_digest':head,'trusted_certificate_and_timestamps':trusted})
def confirm(out,req):
    # Fresh independent public readback after action signing, then verify
    # signed contents. No OIDC npm publishing in this job.
    preflight(req);proof=q.draft_proof(out);stage,assets,receipt,inventory=m.restore(out/'restored');body=q.notes(out)
    npm_absent(m.VERSION);verify_signed(out,stage,assets,proof,body);read_public(stage,assets,proof,body)
    print('SIGNED BYTE-VERIFICATION ATTESTATION VERIFIED: five exact subjects and explicit mutable state',flush=True)
def verified_public(out,stage,assets,receipt,inventory,proof,body):
    verify_signed(out,stage,assets,proof,body);read_public(stage,assets,proof,body)
def npm_publish(out,req):
    preflight(req);proof=q.draft_proof(out);stage,assets,receipt,inventory=m.restore(out/'restored');body=q.notes(out)
    verified_public(out,stage,assets,receipt,inventory,proof,body)
    npm_absent(m.VERSION)
    require(file_facts(stage/m.ARCHIVE)=={'bytes':2582683,'sha256':m.ARCHIVE_SHA},'Exact binary differs at publish boundary')
    m.cmd(['bash','scripts/release-assert-tag.sh',m.TAG,m.CANDIDATE],'Tag before npm')
    # OIDC actual runner receives no alternate publish token. The GitHub
    # REST credential is unnecessary for npm and not passed to npm process.
    env={k:v for k,v in os.environ.items() if not k.lower().startswith('npm_config_') and k not in ('GH_TOKEN','GITHUB_TOKEN')}
    userconfig=out/'npm-user-config';globalconfig=out/'npm-global-config';userconfig.write_text('');globalconfig.write_text('')
    env.update(NPM_CONFIG_USERCONFIG=str(userconfig),NPM_CONFIG_GLOBALCONFIG=str(globalconfig),NPM_CONFIG_REGISTRY='https://registry.npmjs.org',NPM_CONFIG_FETCH_RETRIES='0')
    require(env.get('ACTIONS_ID_TOKEN_REQUEST_URL') and env.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN'),'OIDC runner credentials absent')
    require(not any(env.get(k) for k in ('NODE_AUTH_TOKEN','NPM_TOKEN','NPM_AUTH_TOKEN','NPM_ID_TOKEN','SIGSTORE_ID_TOKEN')),'Unexpected npm token, refuse non-OIDC publish')
    try:
        proc=subprocess.run(['npm','publish','./'+m.ARCHIVE,'--ignore-scripts','--provenance','--access','public','--registry=https://registry.npmjs.org','--fetch-retries=0'],cwd=stage,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=300)
        failed=proc.returncode!=0
    except subprocess.TimeoutExpired:failed=True
    if failed:
        # No retry; next action must be read-only reconciliation of exact version.
        try:npm_absent(m.VERSION);print('npm publish returned nonzero; version absent on current authoritative read',flush=True)
        except Exception:print('npm publish returned nonzero; exact registry state not proven absent, reconcile; no retry',flush=True)
        raise ValueError('npm OIDC publish failed or ambiguous; no retry')
    print('NPM PUBLISH ACCEPTED; verifying exact public registry bytes and provenance',flush=True)
    result=q.registry_check(stage/m.ARCHIVE,out,int(os.environ['GITHUB_RUN_ID']))
    consumer=out/'consumer';consumer.mkdir()
    m.cmd(['npm','init','-y'],'Prepare exact registry verifier',cwd=consumer)
    m.cmd(['npm','install','--ignore-scripts','--no-audit','--no-fund','--save-exact','--registry=https://registry.npmjs.org','hugr-lean@'+m.VERSION],'Install released exact version for signature verification',300,cwd=consumer)
    raw=m.cmd(['npm','audit','signatures','--json','--include-attestations','--registry=https://registry.npmjs.org'],'Verify npm cryptographic signatures and attestations',300,cwd=consumer)
    verified=parse_json(raw)
    # npm CLI's --include-attestations JSON contains the exact cryptographically
    # verified package entry and bundles (verify-signatures / pacote). Bind
    # those signed statements, not just command exit or unrelated package.
    require(isinstance(verified,dict) and verified.get('invalid')==[] and verified.get('missing')==[] and len(verified.get('verified',[]))==1,'Missing exact verified npm signature and attestation entry')
    signed=verified['verified'][0]
    require(signed['name']=='hugr-lean' and signed['version']==m.VERSION and signed['registry'] in ('https://registry.npmjs.org/','https://registry.npmjs.org'),'Verified npm package identity differs')
    signed_result=q.provenance({'attestations':signed['attestations']},{'attestations':signed['attestationBundles']},stage/m.ARCHIVE,os.environ['GITHUB_SHA'],int(os.environ['GITHUB_RUN_ID']))
    require(signed_result==result,'Cryptographically verified statements differ from actual public registry provenance')
    result.update({'npm_version':m.VERSION,'archive_sha256':m.ARCHIVE_SHA,'crypto_audit_exit_zero':True,'public_registry_readback_exact':True,'release_id':q.RELEASE_ID,'integrity_policy':'signed-byte-verification-mutable-release','release_immutable':False})
    write_json(out/'npm-public-proof.json',result)
    print('NPM VERIFIED: bytes, signatures, exact publisher workflow/ref/commit and public release tag mapping',flush=True)
def dispatch_mcp(out,req):
    preflight(req);proof=q.draft_proof(out);stage,assets,receipt,inventory=m.restore(out/'restored');body=q.notes(out)
    # Recheck official release + exact registry/provenance. Workflow dependency
    # requires successful cryptographic npm proof from previous job.
    verified_public(out,stage,assets,receipt,inventory,proof,body)
    prior=q.registry_check(stage/m.ARCHIVE,out,int(os.environ['GITHUB_RUN_ID']))
    require(prior['qualified_candidate']==m.CANDIDATE,'Wrong npm candidate mapping')
    mcp_url='https://registry.modelcontextprotocol.io/v0.1/servers/io.github.gustavomhss%2Fhugr-lean/versions/'+m.VERSION
    try:anonymous_get(mcp_url,{'registry.modelcontextprotocol.io'},4*1024*1024,True)
    except urllib.error.HTTPError as e:require(e.code==404,'MCP registry version absence unknown')
    else:raise ValueError('MCP version already exists, reconcile; no repeated publish')
    path='/actions/workflows/mcp-registry.yml/runs?head_sha='+m.CANDIDATE+'&event=workflow_dispatch&per_page=100'
    rows=m.jget(path);require(rows['total_count']==0 and rows['workflow_runs']==[],'MCP tag workflow already exists; do not dispatch twice')
    m.cmd(['gh','api','--method','POST',m.BASE_API+'/actions/workflows/mcp-registry.yml/dispatches','-f','ref='+m.TAG],'Dispatch existing official MCP workflow on exact tag once')
    print('MCP REGISTRY DISPATCH ACCEPTED; awaiting exact workflow observation',flush=True)
    for _ in range(12):
        rows=m.jget(path)
        if rows['total_count']==0:time.sleep(5);continue
        require(rows['total_count']==1 and len(rows['workflow_runs'])==1,'Ambiguous MCP dispatch inventory')
        r=rows['workflow_runs'][0]
        require(r['head_sha']==m.CANDIDATE and r['head_branch']==m.TAG and r['run_attempt']==1 and r['event']=='workflow_dispatch' and r['path']=='.github/workflows/mcp-registry.yml','Wrong MCP dispatch identity')
        write_json(out/'mcp-dispatch-proof.json',{'run_id':r['id'],'head_sha':r['head_sha'],'tag':m.TAG,'status':r['status'],'conclusion':r['conclusion'],'official_registry_publication_verified':False})
        print('MCP WORKFLOW RUN ID',r['id'],'; actual registry result pending',flush=True);return
    raise ValueError('MCP dispatch accepted but run not visible; reconcile, no repeat')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--phase',choices=['confirm','npm','mcp'],required=True);p.add_argument('--out',type=P,required=True);a=p.parse_args()
    require(a.out.absolute().is_relative_to(P(os.environ['RUNNER_TEMP']).resolve()) and not a.out.exists(),'Unsafe output directory');a.out.mkdir()
    req=parse_json((ROOT/REQUEST).read_bytes())
    {'confirm':confirm,'npm':npm_publish,'mcp':dispatch_mcp}[a.phase](a.out,req)
