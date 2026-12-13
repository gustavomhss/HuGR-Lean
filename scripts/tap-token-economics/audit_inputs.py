"""Independent archive, frozen-input and exact-source recovery checks; no execution."""
import hashlib
import json
from pathlib import Path
import re
import tarfile


def sha(data):
    return hashlib.sha256(data if isinstance(data, bytes) else data.encode()).hexdigest()


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"


def normalize(value, raw_id):
    if isinstance(value, str):
        return value.replace(raw_id, "<RAW_ID>")
    if isinstance(value, list):
        return [normalize(item, raw_id) for item in value]
    if isinstance(value, dict):
        return {k: normalize(v, raw_id) for k, v in value.items()}
    return value


def exact_recovery(data, original, params):
    """Check returned source content without executing/importing package code."""
    try:
        if "lines" in params:
            start, end = map(int, params["lines"].split("-"))
            return data == "\n".join(original.split("\n")[start - 1:end]).encode()
        if "find" not in params:
            return data == original.encode()
        value = json.loads(data)
        rows = re.findall(r"[^\n]*\n|[^\n]+$", original)
        matching = [i + 1 for i, row in enumerate(rows) if params["find"] in row]
        ranges = value["ranges"]
        if not (value["totalLines"] == len(rows) and value["matchedLines"] == len(matching)
                and value["contextLines"] == 2 and len(ranges) <= 10 and len(data) <= 8192):
            return False
        previous = 0
        for block in ranges:
            start, end = block["startLine"], block["endLine"]
            if not (type(start) is int and type(end) is int and previous < start <= end <= len(rows)
                    and block["text"] == "".join(rows[start - 1:end])):
                return False
            previous = end
        returned = sum(any(block["startLine"] <= line <= block["endLine"] for block in ranges) for line in matching)
        if value["returnedMatchedLines"] != returned:
            return False
        if value["status"] == "complete":
            return bool(matching) and returned == len(matching) and value["truncated"] is False and value["limit"] == "none"
        if value["status"] == "no_match":
            return not matching and not ranges and value["truncated"] is False and value["limit"] == "none"
        return (value["status"] in ("truncated", "oversized") and value["truncated"] is True
                and value["limit"] in ("bytes", "ranges") and returned < len(matching))
    except (ValueError, TypeError, KeyError, UnicodeError):
        return False


def package_inventory(archive):
    files, manifest, names = [], None, set()
    with tarfile.open(archive, "r:gz") as packed:
        for member in packed:
            if member.name in names or not member.name.startswith("package/") or not (member.isfile() or member.isdir()):
                raise ValueError("unsafe/duplicate archive entry")
            names.add(member.name)
            if member.isfile() and (member.name.startswith("package/dist/") or member.name == "package/package.json"):
                content = packed.extractfile(member).read()
                if member.name == "package/package.json":
                    manifest = sha(content)
                else:
                    files.append({"path": member.name.removeprefix("package/dist/"), "bytes": len(content), "sha256": sha(content)})
    files.sort(key=lambda row: row["path"])
    return manifest, sha(json.dumps(files, ensure_ascii=False, separators=(",", ":"))), files


def validate_prepared(audit, policy):
    base = audit.prepared
    cases, plan, provenance, frozen, templates = [audit.read(base / name) for name in
        ("cases.json", "plan.json", "provenance.json", "freeze.json", "request-templates.json")]
    if not (isinstance(cases, list) and len(cases) == 1 and isinstance(cases[0], dict)
            and all(isinstance(v, dict) for v in (plan, provenance, frozen, templates))):
        raise ValueError("one case, plan, provenance, freeze and templates required")
    case = cases[0]
    if case.get("id") != "tap-mixed-triage" or not all(isinstance(case.get(k), str) for k in ("context", "question", *policy["arms"])):
        raise ValueError("frozen case identities/text missing")
    for key, value in policy.items():
        if key != "schema":
            audit.check(plan.get(key) == value, "prepared_policy_differs_" + key, base / "plan.json")
    checks = {"schema": "hugr-lean/tap-token-economics-plan/v1", "candidateSource": frozen.get("candidateSource"),
        "casesSha256": sha((base / "cases.json").read_bytes()), "freezeSha256": sha((base / "freeze.json").read_bytes()),
        "provenanceSha256": sha((base / "provenance.json").read_bytes()),
        "requestTemplatesSha256": sha((base / "request-templates.json").read_bytes()), "systemSha256": sha(policy["system"])}
    for key, value in checks.items():
        audit.check(plan.get(key) == value, "prepared_plan_differs_" + key, base / "plan.json")
    audit.check(frozen.get("policy") == policy and frozen.get("policySha256") == sha((Path(__file__).parent / "policy.json").read_bytes()),
                "frozen_policy_differs", base / "freeze.json")
    raw_id = case["recovery"]["rawId"]
    audit.check(bool(re.fullmatch(r"[a-f0-9]{32}", raw_id)), "invalid_raw_id", base)
    audit.check(frozen.get("reviewedCasesSha256") == sha(dump(normalize(cases, raw_id))), "reviewed_case_differs", base)
    audit.check(frozen.get("requestTemplatesSha256") == sha(dump(normalize(templates, raw_id))), "reviewed_template_differs", base)
    audit.check(case["original"] == case["candidate"] and sha(case["original"]) == policy["rawSha256"], "identity_control_differs", base)
    audit.check(case["presentation"]["published"]["status"] == "summarized" and case["presentation"]["published"]["productReceipt"] is True,
                "published_not_real_summary", base)
    audit.check(case["presentation"]["candidate"]["status"] == "unchanged" and case["presentation"]["candidate"]["productReceipt"] is False,
                "unchanged_candidate_has_receipt", base)
    audit.check(templates["original"] == templates["candidate"], "identity_initial_requests_differ", base)
    record = audit.read(base / "recovery/tap-mixed-triage" / (raw_id + ".json"))
    audit.check(record and record.get("id") == raw_id and record.get("text") == case["original"], "stored_original_differs", base)
    for arm in ("published", "candidate"):
        expected = frozen["packages"][arm]
        archive = base / "packages" / (arm + ".tgz")
        audit.check(archive.is_file() and sha(archive.read_bytes()) == expected["archiveSha256"], "archive_SHA_differs_" + arm, archive)
        if archive.is_file():
            manifest, distribution, files = package_inventory(archive)
            audit.check(manifest == expected["manifestSha256"] and distribution == expected["distributionSha256"]
                        and files == expected["distribution"], "archive_distribution_differs_" + arm, archive)
        audit.check(provenance["packages"][arm] == plan["packages"][arm] == expected, "package_provenance_differs_" + arm, base)
        for kind, params in (("full", {}), ("range", {"lines": "220-243"}), ("literal", {"find": "ok 4"})):
            folder = base / "preflight" / arm / kind
            receipt = audit.read(folder / "receipt.json")
            data = audit.read(folder / "stdout.bin", json_value=False)
            err = audit.read(folder / "stderr.bin", json_value=False)
            audit.check(receipt and data is not None and receipt.get("stdoutSha256") == sha(data)
                        and receipt.get("bytes") == len(data) and receipt.get("exitCode") == 0 and err == b""
                        and exact_recovery(data, case["original"], params), "preflight_recovery_differs_" + arm + "_" + kind, folder)
    return cases, plan
