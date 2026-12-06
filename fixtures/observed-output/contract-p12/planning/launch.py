"""Launch one separately authorized P12 campaign; --check has no credential/model access.

Method reuse: the unchanged HuGR-Lean P11 runner and qualified lifecycle remain
responsible for all native work. This file verifies only the new campaign bindings.
"""
import argparse
from datetime import datetime, timezone
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys

CAMPAIGN_ID = "P12-20261206-contract-replication-1"
PLANNING = "fixtures/observed-output/contract-p12/planning"
ADMISSION = "fixtures/observed-output/contract-p12/admission/source-3ca6ca31"
NEW_OUTPUT = "/tmp/louis100-p12-execution-20261206"
NEW_LAUNCHER = "/tmp/louis100-p12-launch-20261206"
HEX64 = re.compile(r"[0-9a-f]{64}")
HEX40 = re.compile(r"[0-9a-f]{40}")
EXCEPTION_STOP_GRACE_SECONDS = 15
FORCED_EXIT_WAIT_SECONDS = 5


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_json(file, expected=None):
    raw = file.read_bytes()
    if expected is not None:
        require(HEX64.fullmatch(expected) and digest(raw) == expected, "Changed reviewed file: " + str(file))
    return json.loads(raw), raw


def check_git(root, expected_head):
    head = subprocess.check_output(["git", "-C", str(root), "rev-parse", "HEAD"], text=True).strip()
    require(head == expected_head, "Checkout is not the supplied published campaign HEAD")
    subprocess.run(["git", "-C", str(root), "diff", "--exit-code", "HEAD"], check=True, stdout=subprocess.DEVNULL)
    return head


def published_file(root, head, file):
    file = file.resolve()
    require(file.is_relative_to(root), "Published campaign file escapes the checkout")
    relative = file.relative_to(root).as_posix()
    committed = subprocess.check_output(["git", "-C", str(root), "show", head + ":" + relative])
    require(committed == file.read_bytes(), "Campaign file is not the exact published bytes: " + relative)


def stop_owned_child(child, requested_signal=signal.SIGTERM):
    receipt = {"childStarted": child is not None, "requestedSignal": None, "forcedKill": False,
        "graceSeconds": EXCEPTION_STOP_GRACE_SECONDS, "exitCode": None, "exitObserved": False,
        "qualifiedCleanup": False, "meaning": "Launcher exception stop only; native lifecycle receipts determine actual cleanup qualification.", "relaunchAttempted": False}
    if child is None:
        return receipt
    receipt["pid"] = child.pid
    try:
        if child.poll() is None:
            receipt["requestedSignal"] = signal.Signals(requested_signal).name
            child.send_signal(requested_signal)
        try:
            receipt["exitCode"] = child.wait(timeout=EXCEPTION_STOP_GRACE_SECONDS)
            receipt["exitObserved"] = True
        except subprocess.TimeoutExpired:
            receipt["forcedKill"] = True
            # This process group was created for this one Popen child only.
            try:
                os.killpg(child.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            try:
                receipt["exitCode"] = child.wait(timeout=FORCED_EXIT_WAIT_SECONDS)
                receipt["exitObserved"] = True
            except subprocess.TimeoutExpired:
                receipt["stopFailure"] = "Child exit remained unproved after forced group termination"
    except BaseException as error:
        receipt["stopFailureClass"] = type(error).__name__
    return receipt


ENGINE_CHECK = r"""
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {validateBundle} from './scripts/observed-output/contract-v11/bundle.mjs';
import {validateAdmission} from './scripts/observed-output/contract-v11/admission-evidence.mjs';
import {validateNativeDependencies} from './scripts/observed-output/utility-client-dependencies.mjs';
import {hash,validateCurrentNode,validateNativeDependencySource} from './scripts/observed-output/contract-v11/plan.mjs';
const p=JSON.parse(await readFile(process.argv[1]));
const c=JSON.parse(await readFile('fixtures/observed-output/contract-p12/planning/campaign.json'));
await validateCurrentNode();
const root=path.resolve(c.admissionDirectory),bundle=path.join(root,'prepared');
const checked=await validateBundle(bundle,p.manifestSHA256,p.pinsSHA256);
const raw=await readFile(p.newAdmissionFile);
const result=await validateAdmission({raw,sha256:p.newAdmissionSHA256,manifest:checked.manifest,pins:checked.pins,
 output:p.newRunDirectory,qualification:checked.qualification,qualificationBytes:checked.files.get('qualification.json'),root});
const expected={campaignID:c.campaignID,campaignProtocol:12,engineProtocol:11,campaignPlanSHA256:p.campaignPlanSHA256,
 authorizationSHA256:p.authorizationSHA256,protocolDocumentSHA256:p.protocolDocumentSHA256,
 priorP11LedgerSHA256:c.priorP11.ledgerSHA256,launcherSHA256:c.launcher.sha256};
for(const [key,value] of Object.entries(expected))assert.deepEqual(result.admission[key],value,'Admission campaign binding differs: '+key);
for(const review of result.admission.reviews){
 const receipt=JSON.parse(await readFile(path.join(root,review.receipt.file)));
 for(const [key,value] of Object.entries(expected))assert.deepEqual(receipt[key],value,'Review campaign binding differs: '+key);
}
assert.equal(hash(await readFile(p.runtime.opencodeExecutable)),checked.manifest.client.binarySHA256);
const dependencies=await validateNativeDependencies({dependenciesRoot:p.runtime.nativeDependenciesRoot});
validateNativeDependencySource(checked.pins,checked.localInstallation,dependencies,p.runtime.nativeDependenciesRoot);
console.log(JSON.stringify({qualified:true,campaignID:c.campaignID,methodSourceSHA:checked.pins.candidateSHA,
manifestSHA256:p.manifestSHA256,admissionSHA256:p.newAdmissionSHA256,archiveMembers:result.verification.archive.members,
reviewers:result.admission.reviews.map(x=>x.reviewer),modelCalls:0,credentialRead:false}));
"""


def validate(root, args):
    require(HEX40.fullmatch(args.expected_head) is not None, "Expected published HEAD must be a full commit SHA")
    require(HEX64.fullmatch(args.plan_sha) is not None, "Expected execution-plan SHA-256 is required")
    plan_path = Path(args.plan).resolve()
    require(plan_path.is_relative_to(root / PLANNING), "Resolved execution plan must be in this campaign planning directory")
    plan, plan_raw = read_json(plan_path, args.plan_sha)
    require(plan.get("schema") == "contract-p12-resolved-execution-plan-1", "A prospectively published resolved P12 plan is required")
    require(plan.get("newAdmissionSHA256") and HEX64.fullmatch(plan["newAdmissionSHA256"]), "New admission digest is unresolved")
    head = check_git(root, args.expected_head)
    method = root / "scripts/observed-output/contract-v11/runner.mjs"
    campaign, campaign_raw = read_json(root / PLANNING / "campaign.json", plan["campaignPlanSHA256"])
    authorization, authorization_raw = read_json(root / PLANNING / "authorization.json", plan["authorizationSHA256"])
    require(plan["campaignID"] == campaign["campaignID"] == authorization["campaignID"] == CAMPAIGN_ID, "Campaign identity differs")
    require(plan["campaignProtocol"] == campaign["campaignProtocol"] == 12 and plan["engineProtocol"] == campaign["engineProtocol"] == 11, "Campaign and engine protocols differ")
    require(plan["methodSourceSHA"] == campaign["methodSourceSHA"] == "3ca6ca31fd295cd8d313da84e31062392cf8b7be", "Qualified method source differs")
    for key in ("manifestSHA256", "pinsSHA256"):
        require(plan[key] == campaign["inputs"][key], "Frozen input binding differs: " + key)
    require(campaign["authorization"]["sha256"] == plan["authorizationSHA256"], "Campaign authorization differs")
    require(authorization["answer"] == "Autorizar a nova rodada de 32 testes", "Exact end-user answer is required")
    scope = authorization["scope"]
    require(scope["newCampaignOnly"] is True and scope["plannedNativeWorkflows"] == 32, "Authorization budget differs")
    require(scope["destinationServices"] == ["OpenRouter", "NVIDIA"] and scope["model"] == "nvidia/nemotron-3-ultra-550b-a55b:free", "Authorization destination/model differs")
    require(scope["route"] == "NVIDIA only, zero price, no fallback" and scope["existingTemporaryCredentialAuthorized"] is True, "Authorization route/credential scope differs")
    require(scope["credentialIncludedInReceipt"] is False and scope["preserveInterruptedP11"] is True and scope["priorUnknownUsageRemainsUnknown"] is True, "Authorization retention scope differs")
    protocol = root / campaign["protocolDocument"]["repositoryPath"]
    require(digest(protocol.read_bytes()) == campaign["protocolDocument"]["sha256"] == plan["protocolDocumentSHA256"], "Protocol document changed")
    require(digest(Path(__file__).read_bytes()) == campaign["launcher"]["sha256"] == plan["launcherSHA256"], "Launcher source changed")
    for key in ("decision", "ledger", "accounting"):
        require(digest((root / campaign["priorP11"][key + "Path"]).read_bytes()) == campaign["priorP11"][key + "SHA256"], "Prior P11 closure changed")
    budget = campaign["budget"]
    require(budget["plannedNativeWorkflows"] == budget["maxNativeWorkflowSubmissions"] == 32, "Campaign workflow budget differs")
    require(all(budget[k] == 0 for k in ("operatorRetries", "modelRepairs", "availabilityModelProbes", "replacementSlots")), "Unapproved retry/probe allowance")
    require(plan["newRunDirectory"] == campaign["outputDirectory"] == NEW_OUTPUT, "Fresh output binding differs")
    require(plan["newLauncherDirectory"] == campaign["launcherDirectory"] == NEW_LAUNCHER, "Fresh launcher binding differs")
    require(not Path(NEW_OUTPUT).exists() and not Path(NEW_LAUNCHER).exists(), "A reserved output or launcher directory already exists")
    require(Path(plan["workingDirectory"]).resolve() == root, "Working directory differs")
    require(Path(plan["newAdmissionFile"]).resolve() == root / ADMISSION / "admission.json", "New admission path differs")
    runtime = plan["runtime"]
    require(digest(Path(runtime["nodeExecutable"]).read_bytes()) == "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01", "Official Node executable differs")
    expected_command = [runtime["nodeExecutable"], "--import", "tsx", str(method.relative_to(root)), "--run", "--bundle", str(root / ADMISSION / "prepared"),
        "--manifest-sha", plan["manifestSHA256"], "--pins-sha", plan["pinsSHA256"], "--admission", plan["newAdmissionFile"], "--admission-sha", plan["newAdmissionSHA256"],
        "--native-dependencies-root", runtime["nativeDependenciesRoot"], "--opencode", runtime["opencodeExecutable"], "--out", NEW_OUTPUT]
    require(plan["command"] == expected_command, "Command differs from the single frozen engine invocation")
    admission, _ = read_json(Path(plan["newAdmissionFile"]), plan["newAdmissionSHA256"])
    published = [plan_path, root / PLANNING / "campaign.json", root / PLANNING / "authorization.json", protocol, Path(__file__), Path(plan["newAdmissionFile"])]
    published.extend(root / ADMISSION / name for name in ("pins.json", "manifest.json", "qualification.json", "prepared.zip", "prepared-index.json", "ci-proof.zip", "ci-index.json", "ci-run.json", "artifact.json"))
    published.extend(root / ADMISSION / review["receipt"]["file"] for review in admission["reviews"])
    for file in published:
        published_file(root, head, file)
    clean_env = {"PATH": str(Path(runtime["nodeExecutable"]).parent) + ":/usr/bin:/bin", "LANG": "C.UTF-8"}
    proof = subprocess.run([runtime["nodeExecutable"], "--import", "tsx", "--input-type=module", "--eval", ENGINE_CHECK, str(plan_path)],
        cwd=root, env=clean_env, check=True, text=True, capture_output=True, timeout=60)
    checked = json.loads(proof.stdout)
    require(checked["qualified"] is True and checked["modelCalls"] == 0, "Offline engine validation failed")
    return plan, head, checked, {str(plan_path): digest(plan_raw), str(root / PLANNING / "campaign.json"): digest(campaign_raw),
        str(root / PLANNING / "authorization.json"): digest(authorization_raw), str(protocol): digest(protocol.read_bytes()), str(Path(__file__)): digest(Path(__file__).read_bytes())}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--expected-head", required=True)
    parser.add_argument("--plan", required=True)
    parser.add_argument("--plan-sha", required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[4]
    plan, head, checked, fingerprints = validate(root, args)
    if args.check:
        print(json.dumps({"checked": True, "freezeCommit": head, "executionPlanSHA256": args.plan_sha, **checked}))
        return 0
    evidence = Path(NEW_LAUNCHER)
    evidence.mkdir()  # Exclusive single-launch reservation; there is no retry loop.
    record = {"schema": "contract-p12-launch-receipt-1", "campaignID": CAMPAIGN_ID, "campaignProtocol": 12, "engineProtocol": 11,
        "freezeCommit": head, "methodSourceSHA": plan["methodSourceSHA"], "executionPlanSHA256": args.plan_sha,
        "campaignPlanSHA256": plan["campaignPlanSHA256"], "authorizationSHA256": plan["authorizationSHA256"],
        "startedAt": datetime.now(timezone.utc).isoformat(), "status": "awaiting credential; no native child started",
        "command": plan["command"], "cwd": str(root), "credentialPersisted": False, "requestedSignals": [], "offlineCheck": checked}
    def save():
        (evidence / "launcher.json").write_text(json.dumps(record, indent=2) + "\n")
    save()
    child = None
    credential = None
    environment = None
    try:
        credential = getpass.getpass("Credencial temporária: ")
        require(re.fullmatch(r"sk-or-v1-[0-9a-f]{64}", credential) is not None, "Unexpected credential format")
        check_git(root, args.expected_head)
        for file, expected in fingerprints.items():
            require(digest(Path(file).read_bytes()) == expected, "Reviewed launch input changed after validation")
        require(not Path(NEW_OUTPUT).exists(), "Output appeared after validation")
        environment = os.environ.copy()
        environment["OPENROUTER_API_KEY"] = credential
        with (evidence / "stdout.log").open("xb") as stdout, (evidence / "stderr.log").open("xb") as stderr:
            child = subprocess.Popen(plan["command"], cwd=root, env=environment, stdin=subprocess.DEVNULL,
                stdout=stdout, stderr=stderr, start_new_session=True)
            del credential
            environment.pop("OPENROUTER_API_KEY", None)
            record.update(pid=child.pid, status="running")
            stop_in_progress = False
            def forward(signum, frame):
                nonlocal stop_in_progress
                record["requestedSignals"].append(signum)
                if stop_in_progress:
                    return
                stop_in_progress = True
                try:
                    record["signalStop"] = stop_owned_child(child, signal.SIGTERM if signum == signal.SIGHUP else signum)
                    save()
                finally:
                    stop_in_progress = False
            for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
                signal.signal(sig, forward)
            save()
            print(json.dumps({"started": True, "campaignID": CAMPAIGN_ID, "pid": child.pid, "runDirectory": NEW_OUTPUT}), flush=True)
            result = child.wait()
        record.update(status="finished", exitCode=result, finishedAt=datetime.now(timezone.utc).isoformat())
        save()
        print(json.dumps({"finished": True, "exitCode": result, "evidence": str(evidence)}), flush=True)
        return result if result >= 0 else 1
    except BaseException:
        stop = stop_owned_child(child)
        record.update(status="launcher exception; inspect native evidence before any conclusion", finishedAt=datetime.now(timezone.utc).isoformat())
        record["exceptionStop"] = stop
        try:
            save()
        except BaseException:
            # Attempt a separate receipt if the ordinary status write itself failed.
            try:
                with (evidence / "exception-stop.json").open("x") as stream:
                    stream.write(json.dumps(stop, indent=2) + "\n")
            except BaseException:
                pass
        raise
    finally:
        credential = None
        if environment is not None:
            environment.pop("OPENROUTER_API_KEY", None)


if __name__ == "__main__":
    sys.exit(main())
