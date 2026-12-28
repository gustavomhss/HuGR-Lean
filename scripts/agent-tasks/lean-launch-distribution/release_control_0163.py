#!/usr/bin/env python3
"""Exact version source-first draft operation for owner-approved 0.16.3.

A separate control commit is NOT the qualified source tag. Existing release
contract/template and product are unchanged. This stage cannot publish,
obtain OIDC, change repository settings, update an existing tag, or retry.
"""
import argparse, hashlib, http.client, json, os, pathlib, re, shutil, subprocess, tarfile, urllib.parse, zipfile
from native_archive import require, write_json, verify_archive
from source_delivery_stage import file_facts, audit_kit, verify_stage
from release_readback import parse_json, exact_assets, frozen_inventory, asset_url, verify_tag
from source_first_contract import verify_frozen, verify_release_notes, strict_id
from source_first_hydrate import gh_json, npm_absent, live_immutable_policy
import public_ci_source_first as source
P=pathlib.Path
ROOT=source.ROOT;REPO=source.REPO
CANDIDATE='59c4666d0effcfd79cfe9ae0a66be5c16c86d05b'
CANDIDATE_TREE='70a2cd1b7b1180d83b686b979bc1818621a5bf04'
INTEGRATED_TREE='6370e38143d17cf80787faf8b55d6243a4d85840'
VERSION='0.16.3';TAG='v'+VERSION
BRANCH='codex/lean-0163-release-control'
QUAL_RUN=52347567061;QUAL_HEAD='0b34276647678d64d5116c1fb3eb5d3de95add41'
OWNER_SHA='3a7fc8e3c5082a069b978005a4ef633cf40e1423d083285a60b03a64e492e34e'
RETENTION_SHA='53e85ba1544515789653609a2139d30964201240fbf7f6dec14fd1d0b8f86bc4'
NOTICE_SHA='87e297c7e9042cc2f873421b0e7e329bfd6bd2d0951f503ddea8f6ff7c19b6d6'
README_SHA='7b672383ece0a8dd66607909e9ebd3f5c2bb5ff5ee8b9e652cdff55538b5bd8d'
ARCHIVE='hugr-lean-0.16.3.tgz';KIT='hugr-lean-0.16.3-native-source-kit.tar.gz'
ARCHIVE_SHA='ecc7b122312ef6f65dd018c262f03cce1708a64addb5ecba62498c63cba6002f'
KIT_SHA='afc1bf20f1291bb47758f78f0d5c54573d6ffd35d2aad278ecef98660d61f212'
INVENTORY_SHA='6561b1ed048c2ec621a4bbcf6939101a6ea00a01ffde50e3cce1fe4b4450f608'
REQUEST='docs/benchmark/lean-source-first-implementation/publication-draft.request.json'
CONTROL='scripts/agent-tasks/lean-launch-distribution/release_control_0163.py'
WF='.github/workflows/release.yml'
PLAN_PATHS={CONTROL,WF}
BASE_API='repos/'+REPO
ARTIFACTS={
 'archive':(18075850579,'lean-release-'+CANDIDATE+'-1',2581226,'0bc0ed0cea0549c5933fca3c7f34e59b38d48a5cb4b11d61c92422099226fe40',{'hugr-lean-0.16.3.tgz','pack.json','hugr-lean-0.16.3.tgz.sha256','source-commit.txt'}),
 'kit':(18071277614,'native-launch-source-kit-1',140632288,'4dbe100e68c0959bc252465c6ccccc251c383eac1065129b163a53a3560e7123',{'native-source-kit.tar.gz'}),
 'index':(18072555779,'native-launch-source-index-1',1510,'ee0b9b21e664c64448d0a8c061b080584f9703ec7e7124a4c9003b7f113668aa',{'source-index.json'}),
 'freeze':(18075845524,'public-source-first-frozen-proof-1',2656,'923a0c0477ca97e7de2d1502823d4e96cc90d190943060a8b824732d0f8af9ce',{'staging.json','frozen-inventory.json','readback-rehearsal.json'}),
 'gate':(18071537160,'continuation-gate-proof-1',662,'61821c19e4473e82f4fe60762c6da294d95a146a2c80cb4a72805c48e7d56041',{'continuation-gate.json'}),
}
QUAL_JOBS={161906525451,161906905294,161931319851,161931914422,161931914470,161931914532,161931914536,161931914561,161931914593,161935448130,161935448207,161935448287,161935448305,161935448339,161935448347,161935448362,161935448452}
def cmd(argv,label,timeout=180,cwd=ROOT):
    r=subprocess.run([str(x) for x in argv],cwd=cwd,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout)
    require(r.returncode==0,label+' failed; do not retry a write')
    return r.stdout
def git(*args):return cmd(['git','-C',str(ROOT),*args],'Git identity check').decode().strip()
def jget(path):return gh_json(BASE_API+path)
def sha(data):return hashlib.sha256(data).hexdigest()
def check_context(req):
    require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and os.environ.get('GITHUB_REPOSITORY')==REPO and os.environ.get('GITHUB_EVENT_NAME')=='push' and os.environ.get('GITHUB_REF')=='refs/heads/'+BRANCH and os.environ.get('GITHUB_RUN_ATTEMPT')=='1','Wrong one-shot release control context')
    head=git('rev-parse','HEAD');plan=req['plan_commit']
    require(head==os.environ.get('GITHUB_SHA') and git('rev-parse','HEAD^')==plan and git('rev-parse',plan+'^')==CANDIDATE,'Wrong frozen control plan ancestry')
    expected={'schema':1,'scope':'create-one-exact-source-complete-draft-no-publish','candidate':CANDIDATE,'owner_authorization_sha256':OWNER_SHA,'retention_receipt_sha256':RETENTION_SHA,'plan_commit':plan,'plan_tree':git('rev-parse',plan+'^{tree}'),'integrated_tree':INTEGRATED_TREE,'qualified_run':QUAL_RUN,'inventory_sha256':INVENTORY_SHA,'external_legal_review_obtained':False}
    require(req==expected,'Wrong exact owner-authorized draft request')
    event=parse_json(P(os.environ['GITHUB_EVENT_PATH']).read_bytes())
    require(event['before']==plan and event['after']==head and event['ref']=='refs/heads/'+BRANCH and event['repository']['full_name']==REPO and not event['created'] and not event['deleted'] and not event['forced'] and event['sender']['login']==os.environ.get('GITHUB_ACTOR')==os.environ.get('GITHUB_TRIGGERING_ACTOR'),'Wrong exact initial request push event')
    require(set(git('diff','--name-only',CANDIDATE,plan).splitlines())==PLAN_PATHS and git('diff','--name-only',plan,head)==REQUEST and git('rev-parse',CANDIDATE+'^{tree}')==CANDIDATE_TREE,'Unexpected product, workflow or request changes')
    rows=jget('/actions/runs?branch=codex%2Flean-0163-release-control&event=push&per_page=100')
    require(rows['total_count']==1 and len(rows['workflow_runs'])==1,'Prior release-control run exists; no reroll')
    r=rows['workflow_runs'][0]
    require(r['id']==int(os.environ['GITHUB_RUN_ID']) and r['head_sha']==head and r['head_branch']==BRANCH and r['run_attempt']==1 and r['path']==WF and r['event']=='push','Wrong control dispatch')
    require(file_facts(ROOT/'NOTICE')['sha256']==NOTICE_SHA and file_facts(ROOT/'README.md')['sha256']==README_SHA,'Qualified terms differ')
def check_integrated():
    ref=git('ls-remote','--heads','origin','refs/heads/delivery/github-ready')
    fields=ref.split();require(len(fields)==2 and fields[1]=='refs/heads/delivery/github-ready','Default ref unavailable')
    cmd(['git','fetch','--no-tags','origin','refs/heads/delivery/github-ready'],'Fetch integrated default')
    merged=git('rev-parse','FETCH_HEAD');require(merged==fields[0] and git('rev-parse','FETCH_HEAD^{tree}')==INTEGRATED_TREE,'Default does not equal exact reviewed integration tree')
    cmd(['git','merge-base','--is-ancestor',CANDIDATE,merged],'Qualified source must be ancestor of integrated default')
    require(set(git('diff','--name-only',CANDIDATE,merged).splitlines())=={'README.md','docs/images/demo.gif'},'Unrelated integrated source changes')
    return merged
def check_qual():
    r=jget('/actions/runs/'+str(QUAL_RUN))
    require(r['id']==QUAL_RUN and r['run_attempt']==1 and r['head_sha']==QUAL_HEAD and r['head_branch']=='codex/lean-0163-public-ci-log-transport' and r['path']=='.github/workflows/public-ci-continuation.yml' and r['event']=='push' and r['status']=='completed' and r['conclusion']=='success' and r['repository']['full_name']==REPO,'Exact final qualification missing')
    rows=jget('/actions/runs/'+str(QUAL_RUN)+'/jobs?per_page=100')
    require(rows['total_count']==17 and len(rows['jobs'])==17 and {j['id'] for j in rows['jobs']}==QUAL_JOBS and all(j['status']=='completed' and j['conclusion']=='success' for j in rows['jobs']),'Final qualification inventory differs')
    for id,success,failed,skipped in [(52325751002,4,0,0),(52328008730,13,1,3),(52338286926,0,1,4)]:
        rows=jget('/actions/runs/'+str(id)+'/jobs?per_page=100')
        require(rows['total_count']==len(rows['jobs'])==success+failed+skipped and all(j['status']=='completed' for j in rows['jobs']) and sum(j['conclusion']=='success' for j in rows['jobs'])==success and sum(j['conclusion']=='failure' for j in rows['jobs'])==failed and sum(j['conclusion']=='skipped' for j in rows['jobs'])==skipped,'Prior source/qualification/failure inventory differs')
    artifacts=jget('/actions/runs/'+str(QUAL_RUN)+'/artifacts?per_page=100')
    require(artifacts['total_count']==len(artifacts['artifacts'])==20,'Final artifact inventory differs')
    require({v[0] for v in ARTIFACTS.values()}<={a['id'] for a in artifacts['artifacts']},'Exact release inputs missing')
def restore(out):
    out.mkdir();parts={}
    for k,(id,name,size,digest,members) in ARTIFACTS.items():
        a=jget('/actions/artifacts/'+str(id))
        require(a['id']==id and a['name']==name and a['size_in_bytes']==size and a['digest']=='sha256:'+digest and a['expired'] is False and a['workflow_run']['id']==QUAL_RUN and a['workflow_run']['head_sha']==QUAL_HEAD,'Prior artifact metadata differs')
        zpath=out/(k+'.zip');source.ghget(BASE_API+'/actions/artifacts/'+str(id)+'/zip',zpath)
        require(file_facts(zpath)=={'bytes':size,'sha256':digest},'Prior artifact ZIP differs')
        dest=out/k;dest.mkdir()
        with zipfile.ZipFile(zpath) as z:
            rows=z.infolist();require(len(rows)==len(members) and set(z.namelist())==members and all(not m.is_dir() and not ((m.external_attr>>16)&0o170000)==0o120000 for m in rows) and sum(m.file_size for m in rows)<=200*1024*1024,'Unexpected archive contents')
            for n in members:
                with z.open(n) as f,(dest/n).open('xb') as g:shutil.copyfileobj(f,g)
        parts[k]=dest
    evidence=parse_json((parts['gate']/'continuation-gate.json').read_bytes())
    require(evidence['candidate']==CANDIDATE and evidence['same_source_kit']=={'bytes':140632126,'sha256':KIT_SHA} and evidence['owner_retention_digest']==RETENTION_SHA and evidence['both_existing_carriers_verified'] is True and evidence['no_new_carrier_upload'] is True and evidence['original_log']['exact'] is True and evidence['publication_blocked'] is True,'Prior source-first gate differs')
    f=parts['freeze']/'frozen-inventory.json';s=parts['freeze']/'staging.json'
    fb=f.read_bytes();sb=s.read_bytes();inv=parse_json(fb);receipt=parse_json(sb)
    assets=verify_frozen(inv,fb,INVENTORY_SHA,receipt,sb,CANDIDATE,VERSION)
    archive=parts['archive']/ARCHIVE;kit=parts['kit']/'native-source-kit.tar.gz';index=parse_json((parts['index']/'source-index.json').read_bytes())
    require(file_facts(archive)=={'bytes':2582683,'sha256':ARCHIVE_SHA} and file_facts(kit)=={'bytes':140632126,'sha256':KIT_SHA} and (parts['archive']/'source-commit.txt').read_text().strip()==CANDIDATE,'Qualified archive or source differs')
    verify_archive(archive,CANDIDATE);source.kit_audit(kit,index,CANDIDATE);require(audit_kit(kit,index,archive)==receipt['kit_audit'],'Corresponding source and exact archive no longer match')
    stage=out/'stage';stage.mkdir()
    shutil.copyfile(archive,stage/ARCHIVE);shutil.copyfile(kit,stage/KIT);shutil.copyfile(parts['archive']/(ARCHIVE+'.sha256'),stage/(ARCHIVE+'.sha256'))
    (stage/(KIT+'.sha256')).write_text(KIT_SHA+'  '+KIT+'\n')
    with tarfile.open(archive,'r:gz') as t:
        require(sha(t.extractfile('package/NOTICE').read())==NOTICE_SHA and sha(t.extractfile('package/README.md').read())==README_SHA,'Packaged approved terms differ')
        (stage/'source-delivery.json').write_bytes(t.extractfile('package/licenses/native-launch/source-delivery.json').read())
    require(exact_assets(stage,receipt)==(CANDIDATE,VERSION,assets) and frozen_inventory(CANDIDATE,VERSION,assets,s)==inv,'Frozen five-asset bytes differ')
    return stage,assets,s,f
def require_absent():
    require(not git('ls-remote','--tags','origin','refs/tags/'+TAG,'refs/tags/'+TAG+'^{}'),'Version tag exists; reconcile, no repeat')
    pages=gh_json(BASE_API+'/releases?per_page=100',True)
    require(isinstance(pages,list) and all(isinstance(page,list) for page in pages) and not any(r.get('tag_name')==TAG for page in pages for r in page),'Version release/draft exists; reconcile, no repeat')
    npm_absent(VERSION)
def draft_metadata(id,assets,notes,expected_names):
    r=jget('/releases/'+str(id))
    # Draft URL can use GitHub's untagged-<hex> UI slug even for an existing
    # tag (github.com/cli/cli/issues/11589). ID, tag, repo, upload endpoint,
    # exact title/body and asset IDs/digests remain mandatory. Public canonical
    # version URL is required later by unchanged release_readback.verify_release.
    prefix='https://github.com/'+REPO+'/releases/'
    html=r['html_url'];slug=html.removeprefix(prefix+'tag/')
    require(html in (prefix+'tag/'+TAG,prefix+'edit/'+TAG) or (html==prefix+'tag/'+slug and re.fullmatch(r'untagged-[a-f0-9]{20,64}',slug)),'Unexpected draft UI URL')
    download_slugs={TAG}
    if slug.startswith('untagged-'):download_slugs.add(slug)
    require(strict_id(id) and r['id']==id and r['tag_name']==TAG and r['draft'] is True and r['prerelease'] is False and r.get('immutable') is not True and r['url']=='https://api.github.com/'+BASE_API+'/releases/'+str(id) and r['upload_url']=='https://uploads.github.com/'+BASE_API+'/releases/'+str(id)+'/assets{?name,label}','Wrong exact private draft identity')
    verify_release_notes(r,VERSION,notes)
    rows=r['assets'];require(len(rows)==len(expected_names) and {a['name'] for a in rows}==expected_names and len({a['id'] for a in rows})==len(rows),'Unexpected draft asset inventory')
    for a in rows:
        n=a['name'];p=assets[n];aid=a['id']
        require(strict_id(aid) and a['state']=='uploaded' and a['size']==p['bytes'] and a['digest']=='sha256:'+p['sha256'] and a['url']=='https://api.github.com/'+BASE_API+'/releases/assets/'+str(aid) and a['browser_download_url'] in {prefix+'download/'+v+'/'+n for v in download_slugs},'Draft asset identity differs')
    return r
def upload_asset(id,path,expected,connection_factory=http.client.HTTPSConnection):
    # Official Releases Assets API, exact release ID, HTTPS only, no redirect
    # or retry. Send the Actions token only to uploads.github.com and never
    # log request headers, URL parameters or response bodies.
    require(strict_id(id) and path.name in {KIT,KIT+'.sha256','source-delivery.json',ARCHIVE,ARCHIVE+'.sha256'} and file_facts(path)==expected,'Unexpected asset export')
    token=os.environ.get('GH_TOKEN','');require(token and not any(ord(x)<33 or ord(x)>126 for x in token),'Missing Actions upload credential')
    conn=None
    try:
        conn=connection_factory('uploads.github.com',timeout=180)
        endpoint='/'+BASE_API+'/releases/'+str(id)+'/assets?'+urllib.parse.urlencode({'name':path.name})
        with path.open('rb') as body:
            conn.request('POST',endpoint,body=body,headers={'Authorization':'Bearer '+token,'User-Agent':'HuGR-Lean-source-first-release','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/octet-stream','Content-Length':str(expected['bytes'])})
            response=conn.getresponse();require(response.status==201,'Asset upload failed; reconcile exact draft, no retry')
            raw=response.read(65537);require(len(raw)<=65536,'Unexpected upload response')
        a=parse_json(raw);aid=a['id']
        require(strict_id(aid) and a['name']==path.name and a['state']=='uploaded' and a['size']==expected['bytes'] and a['digest']=='sha256:'+expected['sha256'] and a['url']=='https://api.github.com/'+BASE_API+'/releases/assets/'+str(aid),'Upload response asset digest/ID differs')
        return aid
    except (OSError,http.client.HTTPException,ValueError,TypeError,KeyError):
        raise ValueError('Exact asset upload not verified; stop without retries') from None
    finally:
        if conn is not None:conn.close()
def create_draft(out,request):
    check_context(request);merged=check_integrated();check_qual()
    stage,assets,_,_=restore(out/'restored')
    require_absent()
    # Prove the later required attestation commands exist, before any write.
    require(b'Verify that a GitHub Release' in cmd(['gh','release','verify','--help'],'Release attestation command availability') and b'Verify that a given asset file' in cmd(['gh','release','verify-asset','--help'],'Asset attestation command availability'),'Release attestation commands unavailable')
    policy=live_immutable_policy()
    require(policy.get('http_status') in (200,403,404) and (policy['http_status']!=200 or policy.get('enabled') is True),'Immutable release policy explicitly disabled or invalid')
    notes_path=out/'notes.md';cmd(['node','scripts/release-tag.mjs',TAG,'--notes',str(notes_path)],'Exact candidate release notes')
    notes=notes_path.read_bytes();require(notes,'Missing tagged notes')
    # Last recheck immediately before the first mutation.
    require_absent();require(check_integrated()==merged,'Integrated default changed before tag')
    tagged=parse_json(cmd(['gh','api','--method','POST',BASE_API+'/git/refs','-f','ref=refs/tags/'+TAG,'-f','sha='+CANDIDATE],'Create exact tag once'))
    require(tagged['ref']=='refs/tags/'+TAG and tagged['object']['type']=='commit' and tagged['object']['sha']==CANDIDATE,'Tag write identity differs')
    cmd(['bash','scripts/release-assert-tag.sh',TAG,CANDIDATE],'Read back new tag')
    # Direct REST POST binds the returned draft numeric ID immediately, rather
    # than searching by tag/temporary URL following a possibly lagged index.
    payload=out/'draft-request.json';write_json(payload,{'tag_name':TAG,'target_commitish':CANDIDATE,'name':'HuGR-Lean '+VERSION,'body':notes.decode('utf-8','strict'),'draft':True,'prerelease':False})
    created=parse_json(cmd(['gh','api','--method','POST',BASE_API+'/releases','--input',str(payload)],'Create exact private draft once'))
    id=created['id'];require(strict_id(id) and created['tag_name']==TAG and created['draft'] is True,'Ambiguous draft create response')
    print('PRIVATE DRAFT CREATED: release ID',id,'; no published release',flush=True)
    draft_metadata(id,assets,notes,set())
    source_names={KIT,KIT+'.sha256','source-delivery.json'}
    uploaded={}
    def preupload():
        cmd(['bash','scripts/release-assert-tag.sh',TAG,CANDIDATE],'Recheck exact tag before asset upload')
        confirmed=draft_metadata(id,assets,notes,set(uploaded))
        require({a['name']:a['id'] for a in confirmed['assets']}==uploaded,'Draft asset IDs changed before upload')
    for name in sorted(source_names):
        preupload()
        uploaded[name]=upload_asset(id,stage/name,assets[name])
        confirmed=draft_metadata(id,assets,notes,set(uploaded))
        require({a['name']:a['id'] for a in confirmed['assets']}==uploaded,'Source asset IDs changed')
    # All three source materials are attached and have exact digests before
    # any package export. The release remains a private draft.
    source_checkpoint={a['name']:{k:a[k] for k in ('id','size','digest','updated_at')} for a in confirmed['assets']}
    for name in (ARCHIVE,ARCHIVE+'.sha256'):
        preupload()
        uploaded[name]=upload_asset(id,stage/name,assets[name])
        actual=draft_metadata(id,assets,notes,set(uploaded))
        require({a['name']:a['id'] for a in actual['assets']}==uploaded,'Draft asset IDs changed')
    require({a['name']:{k:a[k] for k in ('id','size','digest','updated_at')} for a in actual['assets'] if a['name'] in source_names}==source_checkpoint,'Source-only checkpoint differs after binary upload')
    cmd(['bash','scripts/release-assert-tag.sh',TAG,CANDIDATE],'Final draft tag readback')
    npm_absent(VERSION)
    result={'schema':1,'candidate':CANDIDATE,'candidate_tree':CANDIDATE_TREE,'integrated_default':merged,'integrated_tree':INTEGRATED_TREE,'control_head':os.environ['GITHUB_SHA'],'control_ref':os.environ['GITHUB_REF'],'qualified_run':QUAL_RUN,'owner_authorization_sha256':OWNER_SHA,'owner_retention_receipt_sha256':RETENTION_SHA,'inventory_sha256':INVENTORY_SHA,'version':VERSION,'release_id':id,'tag':TAG,'draft':True,'published':False,'source_uploaded_before_binary':True,'source_only_checkpoint':source_checkpoint,'assets':{x['name']:{'id':x['id'],'size':x['size'],'digest':x['digest'],'updated_at':x['updated_at']} for x in actual['assets']},'immutable_policy_before_draft':policy,'external_legal_review_obtained':False,'public_access_verified':False,'release_attestation_verified':False,'npm_published':False,'mcp_published':False}
    write_json(out/'draft-proof.json',result)
    print('DRAFT PROOF: exact source-complete private release ID',id,'; publication still blocked',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=P,required=True);a=p.parse_args()
    require(a.out.absolute().is_relative_to(P(os.environ['RUNNER_TEMP']).resolve()) and not a.out.exists(),'Unsafe output directory')
    a.out.mkdir()
    create_draft(a.out,parse_json((ROOT/REQUEST).read_bytes()))
