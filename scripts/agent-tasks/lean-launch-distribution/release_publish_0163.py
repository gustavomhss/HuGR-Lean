#!/usr/bin/env python3
"""Version-specific public release -> exact OIDC npm -> existing MCP dispatch.

All writes are isolated, ordered, and single-attempt. Existing draft controller,
candidate, staged assets, and public-readback contract remain unchanged.
"""
import argparse,base64,datetime,hashlib,json,os,pathlib,subprocess,time,urllib.error,zipfile
import release_control_0163 as m
from native_archive import require,write_json
from release_readback import parse_json,verify_release,anonymous_get
from source_first_contract import verify_immutable_policy,verify_public_receipt,verify_release_notes
from source_first_hydrate import live_immutable_policy,npm_absent
from source_delivery_stage import file_facts
P=pathlib.Path;ROOT=m.ROOT
DRAFT_HEAD='774e05b509ed3b7deca2c487bb70434865b30e7a'
DRAFT_RUN=52361740093;DRAFT_JOB=161955170239;DRAFT_ART=18077318947
DRAFT_ZIP_SHA='fc5c13c583a59e054ff3b59ecfcc5180fc18ca1a3ebc5dca25ea7a30d2f1f50c'
DRAFT_PROOF_SHA='ab12bbf8958ead9bf3ce8413141a3c1677cd6fdf3503f94cb7954ebf21b5200a'
RELEASE_ID=501318698;INTEGRATED='ad64d07f6b57fe78ffac888dd5270400e6206696'
REQUEST='docs/benchmark/lean-source-first-implementation/publication-publish.request.json'
CONTROL='scripts/agent-tasks/lean-launch-distribution/release_publish_0163.py'
PLAN_PATHS={m.WF,CONTROL}
REPO_URI='https://github.com/'+m.REPO
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def preflight(req):
    require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and os.environ.get('GITHUB_REPOSITORY')==m.REPO and os.environ.get('GITHUB_EVENT_NAME')=='push' and os.environ.get('GITHUB_REF')=='refs/heads/'+m.BRANCH and os.environ.get('GITHUB_RUN_ATTEMPT')=='1','Wrong exact release transition context')
    head=m.git('rev-parse','HEAD');plan=req['plan_commit']
    require(head==os.environ.get('GITHUB_SHA') and m.git('rev-parse','HEAD^')==plan and m.git('rev-parse',plan+'^')==DRAFT_HEAD,'Wrong draft and publish plan ancestry')
    required={'schema':1,'scope':'single-official-source-first-github-then-npm-then-mcp','candidate':m.CANDIDATE,'qualified_run':m.QUAL_RUN,'draft_run':DRAFT_RUN,'draft_proof_sha256':DRAFT_PROOF_SHA,'release_id':RELEASE_ID,'inventory_sha256':m.INVENTORY_SHA,'owner_authorization_sha256':m.OWNER_SHA,'owner_retention_receipt_sha256':m.RETENTION_SHA,'integrated_default':INTEGRATED,'plan_commit':plan,'plan_tree':m.git('rev-parse',plan+'^{tree}'),'external_legal_review_obtained':False,'owner_immutable_receipt':req['owner_immutable_receipt'],'owner_immutable_receipt_sha256':req['owner_immutable_receipt_sha256']}
    require(req==required,'Request scope or frozen identity differs')
    require(set(m.git('diff','--name-only',DRAFT_HEAD,plan).splitlines())==PLAN_PATHS and m.git('diff','--name-only',plan,head)==REQUEST and m.git('rev-parse',m.CANDIDATE+'^{tree}')==m.CANDIDATE_TREE,'Product or execution plan changed')
    ev=parse_json(P(os.environ['GITHUB_EVENT_PATH']).read_bytes())
    require(ev['before']==plan and ev['after']==head and ev['ref']=='refs/heads/'+m.BRANCH and ev['repository']['full_name']==m.REPO and not ev['created'] and not ev['deleted'] and not ev['forced'] and ev['sender']['login']==os.environ.get('GITHUB_ACTOR')==os.environ.get('GITHUB_TRIGGERING_ACTOR'),'Wrong exact request event')
    rr=m.jget('/actions/runs?branch=codex%2Flean-0163-release-control&event=push&per_page=100');require(rr['total_count']==len(rr['workflow_runs'])==2,'Expected exactly one draft run and current run; no repeat')
    by={r['id']:r for r in rr['workflow_runs']};old=by[DRAFT_RUN];cur=by[int(os.environ['GITHUB_RUN_ID'])]
    require(old['head_sha']==DRAFT_HEAD and old['run_attempt']==1 and old['status']=='completed' and old['conclusion']=='success' and old['path']==m.WF and cur['head_sha']==head and cur['run_attempt']==1 and cur['head_branch']==m.BRANCH and cur['path']==m.WF and cur['event']=='push','Wrong transition run identities')
    require(m.check_integrated()==INTEGRATED,'Integrated default changed')
    m.check_qual()
    m.cmd(['bash','scripts/release-assert-tag.sh',m.TAG,m.CANDIDATE],'Exact candidate release tag')
def draft_proof(out):
    run=m.jget('/actions/runs/'+str(DRAFT_RUN))
    require(run['head_sha']==DRAFT_HEAD and run['run_attempt']==1 and run['status']=='completed' and run['conclusion']=='success','Draft run not exact successful first attempt')
    jobs=m.jget('/actions/runs/'+str(DRAFT_RUN)+'/jobs?per_page=100')
    require(jobs['total_count']==len(jobs['jobs'])==1 and jobs['jobs'][0]['id']==DRAFT_JOB and jobs['jobs'][0]['conclusion']=='success','Draft job identity changed')
    arts=m.jget('/actions/runs/'+str(DRAFT_RUN)+'/artifacts?per_page=100')
    require(arts['total_count']==len(arts['artifacts'])==1 and arts['artifacts'][0]['id']==DRAFT_ART,'Draft proof missing or extra')
    a=m.jget('/actions/artifacts/'+str(DRAFT_ART))
    require(a['id']==DRAFT_ART and a['name']=='official-0163-draft-proof' and a['size_in_bytes']==1168 and a['digest']=='sha256:'+DRAFT_ZIP_SHA and a['expired'] is False and a['workflow_run']['id']==DRAFT_RUN and a['workflow_run']['head_sha']==DRAFT_HEAD,'Draft proof metadata differs')
    zpath=out/'draft-proof.zip';m.source.ghget(m.BASE_API+'/actions/artifacts/'+str(DRAFT_ART)+'/zip',zpath)
    require(file_facts(zpath)=={'bytes':1168,'sha256':DRAFT_ZIP_SHA},'Draft proof ZIP differs')
    with zipfile.ZipFile(zpath) as z:
        require(z.namelist()==['draft-proof.json'] and z.getinfo('draft-proof.json').file_size==3008,'Unexpected draft proof member')
        raw=z.read('draft-proof.json')
    require(m.sha(raw)==DRAFT_PROOF_SHA,'Draft proof body differs');p=parse_json(raw)
    require(p['candidate']==m.CANDIDATE and p['candidate_tree']==m.CANDIDATE_TREE and p['integrated_default']==INTEGRATED and p['integrated_tree']==m.INTEGRATED_TREE and p['control_head']==DRAFT_HEAD and p['qualified_run']==m.QUAL_RUN and p['inventory_sha256']==m.INVENTORY_SHA and p['owner_authorization_sha256']==m.OWNER_SHA and p['owner_retention_receipt_sha256']==m.RETENTION_SHA and p['version']==m.VERSION and p['tag']==m.TAG and p['release_id']==RELEASE_ID and p['draft'] is True and p['published'] is False and p['source_uploaded_before_binary'] is True and not p['external_legal_review_obtained'],'Draft source-first proof differs')
    return p
def notes(out):
    path=out/'notes.md';m.cmd(['node','scripts/release-tag.mjs',m.TAG,'--notes',str(path)],'Exact qualified release notes')
    return path.read_bytes()
def asset_ids(release,proof):
    actual={a['name']:{k:a[k] for k in ('id','size','digest')} for a in release['assets']}
    expected={n:{k:a[k] for k in ('id','size','digest')} for n,a in proof['assets'].items()}
    require(actual==expected,'Draft/published release asset IDs diverged')
def actual_public(out,stage,assets,receipt,inventory,proof,body):
    # All six attestation checks + anonymous exact five asset downloads and
    # tag metadata readback via the prequalified, unchanged verifier.
    actual=m.jget('/releases/'+str(RELEASE_ID));require(actual['id']==RELEASE_ID,'Wrong public release')
    verify_release(actual,m.VERSION,assets);verify_release_notes(actual,m.VERSION,body);asset_ids(actual,proof)
    dest=out/'actual-public-readback.json'
    m.cmd(['python3','-B',ROOT/'scripts/agent-tasks/lean-launch-distribution/release_readback.py','--mode','public-readback','--stage',stage,'--receipt',receipt,'--inventory',inventory,'--out',dest],'Actual anonymous GitHub assets and immutable release attestation',900)
    r=parse_json(dest.read_bytes());verify_public_receipt(r,m.CANDIDATE,m.VERSION,assets,file_facts(inventory),RELEASE_ID)
    again=m.jget('/releases/'+str(RELEASE_ID));verify_release(again,m.VERSION,assets);verify_release_notes(again,m.VERSION,body);asset_ids(again,proof)
    m.cmd(['bash','scripts/release-assert-tag.sh',m.TAG,m.CANDIDATE],'Final public tag identity')
    return r
def publish(out,req):
    preflight(req);p=draft_proof(out);stage,assets,receipt,inventory=m.restore(out/'restored');body=notes(out)
    actual=m.draft_metadata(RELEASE_ID,assets,body,set(assets));asset_ids(actual,p);npm_absent(m.VERSION)
    # Final exact ID/body/tag recheck immediately before irreversible mutation.
    require(m.check_integrated()==INTEGRATED,'Integrated default moved before publish')
    m.cmd(['bash','scripts/release-assert-tag.sh',m.TAG,m.CANDIDATE],'Tag before publication')
    current=m.draft_metadata(RELEASE_ID,assets,body,set(assets));asset_ids(current,p)
    npm_absent(m.VERSION)
    # Check policy LAST, at the publication boundary. Unknown API status
    # requires the exact <=15 minute owner observation for THIS draft ID.
    ext=req['owner_immutable_receipt'];raw=canonical(ext) if ext is not None else None
    policy=verify_immutable_policy(live_immutable_policy(),ext,raw,req['owner_immutable_receipt_sha256'],m.CANDIDATE,m.VERSION,RELEASE_ID,m.INVENTORY_SHA,m.OWNER_SHA,datetime.datetime.now(datetime.timezone.utc))
    write_json(out/'immutable-policy-check.json',policy)
    changed=parse_json(m.cmd(['gh','api','--method','PATCH',m.BASE_API+'/releases/'+str(RELEASE_ID),'-F','draft=false'],'Publish exact source-complete draft once'))
    require(changed['id']==RELEASE_ID and changed['tag_name']==m.TAG and changed['draft'] is False,'GitHub publish result ambiguous; stop and reconcile')
    print('GITHUB RELEASE PUBLISHED: ID',RELEASE_ID,'; verifying public access and immutable attestation before npm',flush=True)
    actual_public(out,stage,assets,receipt,inventory,p,body)
    npm_absent(m.VERSION)
    print('PUBLIC GITHUB RELEASE VERIFIED: exact tag, five anonymous asset byte streams and six attestation checks',flush=True)
def verify_certificate_identity(bundle,ref):
    # npm audit signatures separately verifies the Fulcio/Sigstore chain;
    # this identifies the verified provenance signer with the exact workflow
    # ref, rather than trusting self-reported SLSA predicate fields alone.
    material=bundle['verificationMaterial']
    cert=material.get('certificate') or material.get('x509CertificateChain',{}).get('certificates',[{}])[0]
    der=base64.b64decode(cert['rawBytes'],validate=True);require(0<len(der)<=32768,'Unexpected provenance certificate size')
    r=subprocess.run(['openssl','x509','-inform','DER','-noout','-ext','subjectAltName'],input=der,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=20)
    require(r.returncode==0,'Cannot decode provenance signing certificate')
    lines=r.stdout.decode('utf-8','strict').splitlines()
    require(len(lines)==2 and lines[0]=='X509v3 Subject Alternative Name: critical' and lines[1].strip()=='URI:'+REPO_URI+'/'+m.WF+'@'+ref,'Verified provenance certificate signer does not match exact control workflow ref')
    return REPO_URI+'/'+m.WF+'@'+ref
def provenance(meta,bundle,archive,head,run_id):
    # Real npm v0.16.2 provenance schema independently inspected. Verify the
    # CURRENT control ref/SHA, not a fabricated claim it ran on candidate tag.
    expected_subject=[{'name':'pkg:npm/hugr-lean@'+m.VERSION,'digest':{'sha512':hashlib.sha512(archive.read_bytes()).hexdigest()}}]
    metadata_url='https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@'+m.VERSION
    require(meta['attestations']['url']==metadata_url and meta['attestations']['provenance']['predicateType']=='https://slsa.dev/provenance/v1','Unexpected registry attestation metadata')
    rows=bundle['attestations'];require(len(rows)==2 and {a['predicateType'] for a in rows}=={'https://slsa.dev/provenance/v1','https://github.com/npm/attestation/tree/main/specs/publish/v0.1'},'Unexpected npm attestation envelope inventory')
    statements={};signer=None
    for a in rows:
        if a['predicateType']=='https://slsa.dev/provenance/v1':signer=verify_certificate_identity(a['bundle'],'refs/heads/'+m.BRANCH)
        e=a['bundle']['dsseEnvelope'];require(e['payloadType']=='application/vnd.in-toto+json','Unexpected provenance payload type')
        row=parse_json(base64.b64decode(e['payload'],validate=True));require(row['subject']==expected_subject and row['predicateType']==a['predicateType'],'npm attested subject/version digest differs');statements[a['predicateType']]=row['predicate']
    publish=statements['https://github.com/npm/attestation/tree/main/specs/publish/v0.1'];require(publish=={'name':'hugr-lean','version':m.VERSION,'registry':'https://registry.npmjs.org'},'npm publish attestation identity differs')
    slsa=statements['https://slsa.dev/provenance/v1'];b=slsa['buildDefinition'];r=slsa['runDetails'];ref='refs/heads/'+m.BRANCH
    require(b['buildType']=='https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1' and b['externalParameters']['workflow']=={'ref':ref,'repository':REPO_URI,'path':m.WF} and b['resolvedDependencies']==[{'uri':'git+'+REPO_URI+'@'+ref,'digest':{'gitCommit':head}}] and b['internalParameters']['github']['event_name']=='push' and b['internalParameters']['github']['repository_id']=='1409168048' and b['internalParameters']['github']['repository_owner_id']=='228147811','npm provenance workflow/ref/commit differs')
    require(r['builder']['id']=='https://github.com/actions/runner/github-hosted' and r['metadata']['invocationId']==REPO_URI+'/actions/runs/'+str(run_id)+'/attempts/1','npm provenance invocation/runner differs')
    return {'subject':expected_subject,'workflow':b['externalParameters']['workflow'],'control_commit':head,'qualified_candidate':m.CANDIDATE,'release_tag':m.TAG,'invocation':r['metadata']['invocationId'],'provenance_signer_uri':signer}
def registry_check(archive,out,run_id):
    m.cmd(['bash','scripts/npm-registry-readback.sh',m.VERSION,m.ARCHIVE_SHA,archive],'Exact npm registry package readback',900)
    registry=anonymous_get('https://registry.npmjs.org/hugr-lean/'+m.VERSION,{'registry.npmjs.org'},8*1024*1024,True)
    bundle=anonymous_get('https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@'+m.VERSION,{'registry.npmjs.org'},8*1024*1024,True)
    return provenance(registry['dist'],bundle,archive,os.environ['GITHUB_SHA'],run_id)
def npm_publish(out,req):
    preflight(req);proof=draft_proof(out);stage,assets,receipt,inventory=m.restore(out/'restored');body=notes(out)
    actual_public(out,stage,assets,receipt,inventory,proof,body)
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
    result=registry_check(stage/m.ARCHIVE,out,int(os.environ['GITHUB_RUN_ID']))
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
    signed_result=provenance({'attestations':signed['attestations']},{'attestations':signed['attestationBundles']},stage/m.ARCHIVE,os.environ['GITHUB_SHA'],int(os.environ['GITHUB_RUN_ID']))
    require(signed_result==result,'Cryptographically verified statements differ from actual public registry provenance')
    result.update({'npm_version':m.VERSION,'archive_sha256':m.ARCHIVE_SHA,'crypto_audit_exit_zero':True,'public_registry_readback_exact':True,'release_id':RELEASE_ID})
    write_json(out/'npm-public-proof.json',result)
    print('NPM VERIFIED: bytes, signatures, exact publisher workflow/ref/commit and public release tag mapping',flush=True)
def dispatch_mcp(out,req):
    preflight(req);proof=draft_proof(out);stage,assets,receipt,inventory=m.restore(out/'restored');body=notes(out)
    # Recheck official release + exact registry/provenance. Workflow dependency
    # requires successful cryptographic npm proof from previous job.
    actual_public(out,stage,assets,receipt,inventory,proof,body)
    prior=registry_check(stage/m.ARCHIVE,out,int(os.environ['GITHUB_RUN_ID']))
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
    p=argparse.ArgumentParser();p.add_argument('--phase',choices=['github','npm','mcp'],required=True);p.add_argument('--out',type=P,required=True);a=p.parse_args()
    require(a.out.absolute().is_relative_to(P(os.environ['RUNNER_TEMP']).resolve()) and not a.out.exists(),'Unsafe output directory');a.out.mkdir()
    r=parse_json((ROOT/REQUEST).read_bytes())
    {'github':publish,'npm':npm_publish,'mcp':dispatch_mcp}[a.phase](a.out,r)
