#!/usr/bin/env python3
"""Deterministic synthetic contract cases plus exact already-qualified Q2 receipts.
No network, write privilege or actual publication is used by these tests.
"""
import argparse, copy, hashlib, json, pathlib, subprocess, unittest
import yaml
from source_first_contract import *
from release_readback import synthetic_release
P=pathlib.Path
ROOT=P(__file__).resolve().parents[3]
BASE=ROOT/"docs/benchmark/lean-source-publication/evidence"
TEMPLATE=ROOT/"docs/benchmark/lean-source-first-implementation/release.yml.inactive"
EXAMPLE=ROOT/"docs/benchmark/lean-source-first-implementation/approval-record.example.json"
def facts(b):return {"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()}
def immutable_fixture(candidate,version,assets,inventory):
    # Explicit synthetic contract fixture, never a real attestation or release.
    return {"candidate":candidate,"version":version,"publication_blocked":True,
            "rehearsal":False,"synthetic_release_metadata":False,
            "public_access_verified":True,"release_attestation_verified":True,"release_id":321,
            "asset_inventory":assets,"public_assets":copy.deepcopy(assets),"inventory_receipt":facts(inventory),
            "attestation":{"release_verified":True,"assets_verified":5,"commands":6}}
class SourceFirst(unittest.TestCase):
    def setUp(self):
        self.frozen_raw=(BASE/"frozen-inventory.json").read_bytes();self.frozen=parse_json(self.frozen_raw)
        self.stage_raw=(BASE/"staging.json").read_bytes();self.stage=parse_json(self.stage_raw)
        self.candidate=self.frozen["candidate"];self.version=self.frozen["version"];self.tag="v"+self.version
        self.sha=hash_bytes(self.frozen_raw);self.assets=self.frozen["asset_inventory"]
        self.ctx={"repository":REPO,"repository_owner":"gustavomhss","actor":"gustavomhss",
                  "triggering_actor":"gustavomhss","event":"workflow_dispatch","ref":"refs/tags/"+self.tag,
                  "sha":self.candidate,"run_attempt":"1"}
        source=asset_url(self.version,f"hugr-lean-{self.version}-native-source-kit.tar.gz")
        self.notice=("SYNTHETIC TEST ONLY Example Distributor maintainer@example.invalid "+source+" "+source+".sha256").encode()
        self.readme=("SYNTHETIC TEST ONLY "+source).encode()
        self.approval={"schema":1,"status":"approved-final-terms","version":self.version,
                   "source_route":"github-same-release-plus-npm-written-offer",
                   "npm_publisher_mode":"existing-direct-oidc","owner_immutable_policy_confirmed":True,
                   "free_digital_fulfillment":True,"retention_years":3,
                   "legal_review_digest":"1"*64,"owner_approval_digest":"2"*64,"retention_plan_digest":"3"*64,
                   "notice_sha256":hash_bytes(self.notice),"readme_sha256":hash_bytes(self.readme),
                   "distributor":"Example Distributor","public_fulfillment_contact":"maintainer@example.invalid"}
    def reject_edits(self,base,edits,func):
        for name,edit in edits.items():
            with self.subTest(name=name):
                r=copy.deepcopy(base);edit(r)
                with self.assertRaises((ValueError,KeyError,TypeError)):func(r)
    def test_owner_dispatch_context(self):
        for phase in PHASES:verify_context(self.ctx,phase,self.tag,self.candidate)
        self.reject_edits(self.ctx,{
            "other-repository":lambda x:x.update(repository="another/repo"),"other-actor":lambda x:x.update(actor="other"),
            "other-triggering-actor":lambda x:x.update(triggering_actor="other"),"not-owner":lambda x:x.update(repository_owner="other"),
            "tag-push":lambda x:x.update(event="push"),"branch":lambda x:x.update(ref="refs/heads/main"),
            "other-sha":lambda x:x.update(sha="f"*40),"rerun":lambda x:x.update(run_attempt="2")
        },lambda x:verify_context(x,"npm-publish",self.tag,self.candidate))
        with self.assertRaises(ValueError):verify_context(self.ctx,"npm-publish","v0.0.0",self.candidate)
    def test_approval_bindings_not_real_authority(self):
        def check(r):
            b=json.dumps(r).encode();return verify_approval(r,hash_bytes(b),b,self.notice,self.readme,self.tag)
        check(self.approval)
        self.reject_edits(self.approval,{
            "pending":lambda x:x.update(status="pending"),"no-legal-review":lambda x:x.update(legal_review_digest=None),
            "no-owner-review":lambda x:x.update(owner_approval_digest=None),"no-retention-plan":lambda x:x.update(retention_plan_digest=None),
            "wrong-channel":lambda x:x.update(source_route="link-alone"),
            "no-immutable-confirmation":lambda x:x.update(owner_immutable_policy_confirmed=False),
            "different-npm-mode":lambda x:x.update(npm_publisher_mode="new-token"),
            "too-short":lambda x:x.update(retention_years=2),"charged":lambda x:x.update(free_digital_fulfillment=False),
            "missing-distributor":lambda x:x.update(distributor=""),"placeholder":lambda x:x.update(distributor="[NAME]"),
            "bad-contact":lambda x:x.update(public_fulfillment_contact="name@example"),
            "contact-not-in-shipped-bytes":lambda x:x.update(public_fulfillment_contact="other@example.invalid"),
            "wrong-notice":lambda x:x.update(notice_sha256="0"*64),"wrong-readme":lambda x:x.update(readme_sha256="0"*64),
            "wrong-version":lambda x:x.update(version="0.0.0")
        },check)
        with self.assertRaises(ValueError):check(parse_json(EXAMPLE.read_bytes()))
        raw=json.dumps(self.approval).encode()
        with self.assertRaises(ValueError):verify_approval(self.approval,"0"*64,raw,self.notice,self.readme,self.tag)
        with self.assertRaises(ValueError):verify_approval(self.approval,hash_bytes(raw),raw,self.notice+b" ",self.readme,self.tag)
    def test_prepare_run_and_artifact_identity(self):
        run={"id":17,"run_attempt":1,"event":"workflow_dispatch","status":"completed","conclusion":"success",
             "head_sha":self.candidate,"head_branch":self.tag,"path":WORKFLOW,
             "repository":{"full_name":REPO},"head_repository":{"full_name":REPO}}
        verify_prepare_run(run,17,self.candidate,self.tag,1)
        self.reject_edits(run,{
            "wrong-id":lambda x:x.update(id=18),"wrong-attempt":lambda x:x.update(run_attempt=2),
            "wrong-event":lambda x:x.update(event="push"),"red":lambda x:x.update(conclusion="failure"),
            "pending":lambda x:x.update(status="in_progress"),"wrong-candidate":lambda x:x.update(head_sha="a"*40),
            "wrong-ref":lambda x:x.update(head_branch="main"),"wrong-workflow":lambda x:x.update(path=".github/workflows/other.yml"),
            "fork":lambda x:x.update(head_repository={"full_name":"other/repo"})
        },lambda x:verify_prepare_run(x,17,self.candidate,self.tag,1))
        names=prepare_names(self.candidate,1)
        data={"total_count":4,"artifacts":[{"name":n,"id":i+1,"size_in_bytes":1024,"expired":False,"digest":"sha256:"+"b"*64,
            "expires_at":"synthetic","workflow_run":{"head_sha":self.candidate}} for i,n in enumerate(names.values())]}
        self.assertEqual(set(verify_artifacts(data,names,self.candidate)),set(names))
        self.reject_edits(data,{
            "pagination":lambda x:x.update(total_count=5),"duplicate-name":lambda x:x["artifacts"][1].update(name=x["artifacts"][0]["name"]),
            "duplicate-id":lambda x:x["artifacts"][1].update(id=x["artifacts"][0]["id"]),
            "expired":lambda x:x["artifacts"][0].update(expired=True),"missing":lambda x:x["artifacts"].pop(),
            "no-digest":lambda x:x["artifacts"][0].update(digest=None),"wrong-head":lambda x:x["artifacts"][0]["workflow_run"].update(head_sha="c"*40)
        },lambda x:verify_artifacts(x,names,self.candidate))
    def test_frozen_q2_and_prepare_record(self):
        self.assertEqual(verify_frozen(self.frozen,self.frozen_raw,self.sha,self.stage,self.stage_raw,self.candidate,self.version),self.assets)
        for bad in ["0"*64,None]:
            with self.assertRaises(ValueError):verify_frozen(self.frozen,self.frozen_raw,bad,self.stage,self.stage_raw,self.candidate,self.version)
        stage=copy.deepcopy(self.stage);stage["public_access_verified"]=True
        with self.assertRaises(ValueError):verify_frozen(self.frozen,self.frozen_raw,self.sha,stage,self.stage_raw,self.candidate,self.version)
        record={"schema":1,"candidate":self.candidate,"version":self.version,"tag":self.tag,
                "prepare_run_id":17,"prepare_run_attempt":1,"approval_sha256":"d"*64,"frozen_inventory_sha256":self.sha,
                "publication_blocked":True}
        verify_prepare_record(record,self.candidate,self.version,17,1,"d"*64,self.sha)
        self.reject_edits(record,{
            "swapped-approval":lambda x:x.update(approval_sha256="e"*64),"swapped-inventory":lambda x:x.update(frozen_inventory_sha256="e"*64),
            "other-run":lambda x:x.update(prepare_run_id=18),"false-ready":lambda x:x.update(publication_blocked=False),
        },lambda x:verify_prepare_record(x,self.candidate,self.version,17,1,"d"*64,self.sha))
    def test_exact_draft_only(self):
        notes=b"SYNTHETIC tagged notes\n"
        d=synthetic_release(self.version,self.assets);d.update(draft=True,immutable=False,published_at=None,name=f"HuGR-Lean {self.version}",body=notes.decode())
        verify_draft(d,1,self.version,self.assets,notes)
        self.reject_edits(d,{
            "published-already":lambda x:x.update(draft=False),"wrong-id":lambda x:x.update(id=2),
            "wrong-tag":lambda x:x.update(tag_name="v0.0.0"),"missing-source":lambda x:x["assets"].pop(),
            "wrong-digest":lambda x:x["assets"][0].update(digest="sha256:"+"0"*64),
            "duplicate":lambda x:x["assets"][1].update(name=x["assets"][0]["name"]),
            "changed-title":lambda x:x.update(name="Different title"),"changed-notes":lambda x:x.update(body="Modified")
        },lambda x:verify_draft(x,1,self.version,self.assets,notes))
    def test_public_gate_rejects_actual_q2_rehearsal(self):
        old=parse_json((BASE/"rehearsal.json").read_bytes())
        with self.assertRaises(ValueError):verify_public_receipt(old,self.candidate,self.version,self.assets,facts(self.frozen_raw),321)
        simulated=immutable_fixture(self.candidate,self.version,self.assets,self.frozen_raw)
        verify_public_receipt(simulated,self.candidate,self.version,self.assets,facts(self.frozen_raw),321)
        self.reject_edits(simulated,{
            "rehearsal":lambda x:x.update(rehearsal=True),"synthetic-marked":lambda x:x.update(synthetic_release_metadata=True),
            "no-public-bytes":lambda x:x.update(public_access_verified=False),"no-release-attestation":lambda x:x.update(release_attestation_verified=False),
            "missing-asset-attestation":lambda x:x["attestation"].update(assets_verified=4),
            "wrong-public-bytes":lambda x:x["public_assets"].pop("source-delivery.json"),
            "wrong-inventory":lambda x:x["inventory_receipt"].update(sha256="0"*64),
            "false-authority":lambda x:x.update(publication_blocked=False),"wrong-release":lambda x:x.update(release_id=322),"invalid-release":lambda x:x.update(release_id=0)
        },lambda x:verify_public_receipt(x,self.candidate,self.version,self.assets,facts(self.frozen_raw),321))
    def test_prepublication_immutable_policy(self):
        now=datetime.datetime(2026,12,28,1,0,0,tzinfo=datetime.timezone.utc)
        expected=dict(candidate=self.candidate,version=self.version,release_id=321,
                      inventory_sha=self.sha,approval_sha="d"*64,now=now)
        live={"http_status":200,"enabled":True}
        self.assertTrue(verify_immutable_policy(live,None,None,None,**expected)["machine_verified"])
        for invalid in [{"http_status":200,"enabled":False},{"http_status":429,"enabled":None},{"http_status":403,"enabled":None}]:
            with self.assertRaises(ValueError):verify_immutable_policy(invalid,None,None,None,**expected)
        ext={"schema":1,"source":"owner-authoritative-settings-read","phase":"github-publish","repo":REPO,
             "owner":"gustavomhss","enabled":True,"candidate":self.candidate,"version":self.version,"tag":self.tag,
             "release_id":321,"inventory_sha256":self.sha,"approval_sha256":"d"*64,
             "private_observation_evidence_sha256":"e"*64,"checked_utc":"2026-12-28T00:55:00Z"}
        def check(x,code=403):
            b=json.dumps(x).encode();return verify_immutable_policy({"http_status":code,"enabled":None},x,b,hash_bytes(b),**expected)
        self.assertFalse(check(ext)["machine_verified"]);self.assertEqual(check(ext,404)["basis"],"fresh-owner-external-read")
        self.reject_edits(ext,{
            "disabled":lambda x:x.update(enabled=False),"wrong-owner":lambda x:x.update(owner="other"),
            "wrong-repo":lambda x:x.update(repo="other/repo"),"wrong-phase":lambda x:x.update(phase="npm-publish"),
            "wrong-candidate":lambda x:x.update(candidate="a"*40),"wrong-release":lambda x:x.update(release_id=322),
            "wrong-tag":lambda x:x.update(tag="v0.0.0"),"wrong-version":lambda x:x.update(version="0.0.0"),
            "wrong-inventory":lambda x:x.update(inventory_sha256="0"*64),"wrong-approval":lambda x:x.update(approval_sha256="0"*64),
            "missing-evidence":lambda x:x.update(private_observation_evidence_sha256=None),
            "stale":lambda x:x.update(checked_utc="2026-12-28T00:44:59Z"),
            "future":lambda x:x.update(checked_utc="2026-12-28T01:00:31Z"),
            "bad-time":lambda x:x.update(checked_utc="not a timestamp"),
            "non-utc":lambda x:x.update(checked_utc="2026-12-28T01:55:00+01:00")
        },check)
        b=json.dumps(ext).encode()
        with self.assertRaises(ValueError):verify_immutable_policy({"http_status":403},ext,b,"0"*64,**expected)
        with self.assertRaises(ValueError):verify_immutable_policy({"http_status":200,"enabled":False},ext,b,hash_bytes(b),**expected)
    def test_inactive_workflow_structure_and_shell_syntax(self):
        t=yaml.load(TEMPLATE.read_text(),Loader=yaml.BaseLoader);jobs=t["jobs"]
        self.assertEqual(set(t["on"]),{"workflow_dispatch"})
        self.assertEqual(t["permissions"],{"contents":"read","actions":"read"})
        self.assertIn("exit 1",jobs["resolve"]["steps"][1]["run"])
        self.assertEqual(set(jobs["freeze"]["needs"]),{"resolve","canonical","native","mutation"})
        for name in ("github-draft","github-publish","npm-publish"):
            self.assertTrue(jobs[name]["if"].startswith("${{ false &&"))
            self.assertEqual(jobs[name]["needs"],"resolve")
        for name,row in jobs.items():
            pr=row.get("permissions",{})
            if name not in ("github-draft","github-publish"):self.assertNotEqual(pr.get("contents"),"write")
            if name!="npm-publish":self.assertNotEqual(pr.get("id-token"),"write")
            for step in row.get("steps",[]):
                b=step.get("run")
                if b:
                    with self.subTest(job=name,step=step.get("name","unnamed")):
                        r=subprocess.run(["bash","-n"],input=b.encode(),stdout=subprocess.PIPE,stderr=subprocess.PIPE)
                        self.assertEqual(r.returncode,0,r.stderr.decode())
        npm="\n".join(x.get("run","") for x in jobs["npm-publish"]["steps"])
        self.assertLess(npm.index("--phase public --before-npm"),npm.index('npm publish "./hugr-lean-'))
        self.assertEqual(npm.count('npm publish "./hugr-lean-'),1)
        publish="\n".join(x.get("run","") for x in jobs["github-publish"]["steps"])
        self.assertLess(publish.index("--phase publish-draft"),publish.index("gh api --method PATCH"))
        self.assertIn('--release-id "$RELEASE_ID" --notes "$RUNNER_TEMP/notes.md"',npm)
        self.assertNotIn("npm stage publish",npm)
        self.assertIn("release.yml",WORKFLOW)
        self.assertFalse((ROOT/".github/native-source-release-approval.json").exists())
        self.assertIn("Separate reviewed durable delivery is required before any publication.",
                      (ROOT/".github/workflows/release.yml").read_text())
if __name__=="__main__":unittest.main(verbosity=2)
