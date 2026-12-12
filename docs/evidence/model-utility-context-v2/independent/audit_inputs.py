"""Independent frozen-source, archive and package checks; standard library only."""
import hashlib
import io
import json
import re
import subprocess
import tarfile
import zipfile

PRODUCT = "bcf4b1f55cac321d2fc1f5cb48f9eea242947b3b"
AUDIT_SOURCE = "fc19ab2459ccaf0d40ac6f663a9174f25298563b"
BASE_CATALOG_SHA = "ceb4fb1956de65c87ff97d64706f70ef0f56343082692a8188b2b72fa88c129e"
CATALOG = "scripts/model-utility-context-v2/catalog.json"
PINS = {
    CATALOG: "6e1e763bacf57c4550b41aeafaab4aff7130958ac438d558a463c57f69494285",
    "scripts/model-utility-context-v2/prepare.mjs": "9555ab95fc958412011e77026fa7a512e6128f6a6f1df4039d8e45fb3628b82c",
    "scripts/model-utility-context-v2/run.py": "deafd3152c6bd880c3d5b528c3aef8dd9a1fbe76f1c012a75742728316c1f040",
    "scripts/model-utility-context-v2/reconcile.py": "cf77e4431ab15d6b76966e830e6175e68bb81b28c7dd9afc390ef25630bed8d3",
    "scripts/model-utility-context-v2/test_context.py": "2b2a470ff0c6aa9bdd88fe0c6f63c7a1d853afd5af54fe7e10a557f5ba0e9d26",
    "scripts/model-utility-fixes/run.py": "9f68aa96f4b885e0169e964c9f89eba6b65191def27754712c74e95e45fb9380",
    "scripts/model-utility-fixes/reconcile.py": "525e9dd5580853c42033ad9bce2c0635c241860bc44d48f8dd572682d9b096ab",
    ".github/workflows/model-utility-context-v2.yml": "5097c90634f25472caed87612cb4329e25928aefa7d9b098ed6492869f4a72e1",
}
SCRIPT_FIELDS = {"prepare.mjs": "preparerSha256", "run.py": "executorSha256",
                 "reconcile.py": "reconcilerSha256", "test_context.py": "harnessTestsSha256"}
HISTORY = [
    ("model-utility-fixes", "48881161840", 983474, "cfca97c448b3487484ee42bf97d0f315533b3c2e13eb292e69c062a336739b15", 7),
    ("model-utility-fixes", "48885173954", 2231797, "ab068f3dc8d7bb439baab04057794db3ba9aebaf880cd005c9b3a39672021c37", 75),
    ("model-utility-economy", "48893293253", 948752, "f964d3e31a20fe73199c4b00629ea568b63bd9c17d350c49e2b364b41b633497", 39),
    ("model-utility-context", "48902250965", 1443273, "17c8880578e9082c98d4e55b0fdcec6c849ec8a6d7b3a70e5e9a52fc5134a0b8", 42),
]


def digest(raw):
    return hashlib.sha256(raw.encode() if isinstance(raw, str) else raw).hexdigest()


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def strict_json(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError("duplicate JSON member")
            result[key] = value
        return result
    return json.loads(raw, object_pairs_hook=pairs,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite JSON")))


def git_bytes(repo, commit, path):
    if not re.fullmatch(r"[a-f0-9]{40}", commit) or not safe_path(path):
        raise ValueError("invalid source locator")
    return subprocess.check_output(["git", "-C", str(repo), "show", commit + ":" + path])


def safe_path(name):
    return (isinstance(name, str) and bool(name) and "\\" not in name and
            not name.startswith("/") and all(part not in ("", ".", "..") for part in name.rstrip("/").split("/")))


class Checks:
    def __init__(self):
        self.count, self.errors = 0, []

    def check(self, value, label):
        self.count += 1
        if not value:
            self.errors.append(label)
        return bool(value)

    def require(self, value, label):
        if not self.check(value, label):
            raise ValueError(label)


class Archive:
    def __init__(self, raw, checks):
        self.zip = zipfile.ZipFile(io.BytesIO(raw))
        infos = self.zip.infolist()
        checks.require(len(infos) < 10000, "archive member bound")
        names = [info.filename for info in infos]
        checks.require(len(names) == len(set(names)), "archive members unique")
        checks.require(all(safe_path(n) for n in names), "archive paths safe")
        checks.require(sum(x.file_size for x in infos) < 500_000_000, "archive total size bound")
        checks.require(all(x.file_size < 32_000_000 and not x.flag_bits & 1 for x in infos), "archive member size and plaintext")
        checks.require(all((x.external_attr >> 16) & 0o170000 != 0o120000 for x in infos), "archive has no symlinks")
        self.names = set(n for n in names if not n.endswith("/"))

    def raw(self, name):
        return self.zip.read(name)

    def json(self, name):
        return strict_json(self.raw(name))

    def text(self, name):
        return self.raw(name).decode("utf-8")


def historical(repo, checks):
    ids, rows, known_total = set(), [], 0
    for campaign, run, size, sha, expected in HISTORY:
        path = f"docs/evidence/{campaign}/raw/run-{run}.zip"
        raw = git_bytes(repo, PRODUCT, path)
        checks.require(len(raw) == size and digest(raw) == sha, "historical immutable ZIP " + run)
        archive = Archive(raw, checks)
        responses = sorted(n for n in archive.names if re.fullmatch(r"execution/tasks/[^/]+/[^/]+/call-[1-9]\d*/response.json", n))
        run_ids, total = [], 0
        for name in responses:
            response_raw = archive.raw(name)
            response = strict_json(response_raw)
            receipt = archive.json(name.removesuffix("response.json") + "receipt.json")
            ident, usage = response["id"], response["usage"]
            checks.require(ident == receipt["generationId"] and ident not in ids, "historical unique generation")
            checks.require(digest(response_raw) == receipt["responseSha256"], "historical raw response digest")
            checks.require(usage["prompt_tokens"] + usage["completion_tokens"] == usage["total_tokens"], "historical raw usage identity")
            checks.require(receipt["providerUsage"]["total"] == usage["total_tokens"], "historical receipt usage")
            ids.add(ident); run_ids.append(ident); total += usage["total_tokens"]
        checks.require(len(run_ids) == expected, "historical exact generation count " + run)
        rows.append({"run": run, "path": path, "bytes": size, "sha256": sha, "generations": len(run_ids), "ids": sorted(run_ids), "knownTokens": total})
        known_total += total
    checks.require(len(ids) == 163 and known_total == 620379, "complete historical ledger")
    return ids, {"uniqueGenerationIds": len(ids), "knownTokens": known_total, "archives": rows}


def source_catalog(repo, checks):
    for path, sha in PINS.items():
        checks.require(digest(git_bytes(repo, PRODUCT, path)) == sha, "frozen source " + path)
    catalog = strict_json(git_bytes(repo, PRODUCT, CATALOG))
    old_raw = git_bytes(repo, PRODUCT, "scripts/model-utility-context/catalog.json")
    checks.require(digest(old_raw) == BASE_CATALOG_SHA, "unchanged historical catalog")
    base = strict_json(old_raw)
    checks.require(catalog["cases"][:5] == base["cases"] and catalog["system"] == base["system"], "five unchanged questions and system")
    checks.require(len(catalog["cases"]) == 9 and len({c["id"] for c in catalog["cases"]}) == 9, "nine unique frozen cases")
    for case in catalog["cases"]:
        source = case["source"]
        raw = git_bytes(repo, source["commit"], source["path"])
        checks.require(digest(raw) == source["sha256"] and ("bytes" not in source or len(raw) == source["bytes"]), "whole source identity " + case["id"])
    return catalog


def original_observation(repo, frozen, checks):
    source, presentation = frozen["source"], frozen["presentation"]
    raw = git_bytes(repo, source["commit"], source["path"])
    original = raw.decode("utf-8")
    selection = source["selection"]
    selected, lines_info = original, None
    if selection["kind"] == "whole-step":
        lines = re.findall(r"[^\n]*\n|[^\n]+$", original)
        starts = [i for i, line in enumerate(lines) if selection["begin"] in line]
        checks.require(len(starts) == 1, "whole-step unique start")
        start = starts[0]
        end = next(i for i in range(start, len(lines)) if selection["end"] in lines[i])
        selected = "".join(lines[start:end + 1])
        checks.require(digest(selected) == selection["sha256"] and len(selected.encode()) == selection["bytes"], "complete named-step source")
        lines_info = {"first": start + 1, "last": end + 1}
    else:
        checks.require(selection["kind"] == "whole-file", "whole original source selection")
    if presentation["mode"] == "read":
        rows = selected.split("\n")
        if selected.endswith("\n"):
            rows.pop()
        body = "\n".join(f"{i + 1}: {line}" for i, line in enumerate(rows))
        native = f'<path>{presentation["path"]}</path>\n<type>file</type>\n<content>\n{body}\n(End of file - total {len(rows)} lines)\n</content>'
    else:
        native = selected
    return native, selected, lines_info


def fixture_inputs(archive, repo, catalog, checks):
    plan = archive.json("fixtures/plan.json")
    cases = archive.json("fixtures/cases.json")
    provenance = archive.json("fixtures/provenance.json")
    checks.require(archive.raw("fixtures/catalog.json") == git_bytes(repo, PRODUCT, CATALOG), "retained catalog is frozen Git object")
    checks.require(plan["source"] == plan["productSource"] == plan["executorSource"] == PRODUCT, "product and executor pin")
    checks.require(plan["auditSource"] == AUDIT_SOURCE and not plan["localPreparationOnly"] and not plan["pendingScripts"], "real source preparation")
    checks.require(plan["nativeActivationClaim"] is False and provenance["nativeActivationClaim"] is False, "controlled replay attribution")
    for path, field in [("cases.json", "casesSha256"), ("catalog.json", "catalogSha256"), ("provenance.json", "provenanceSha256"), ("recovery-manifest.json", "recoveryManifestSha256")]:
        checks.require(digest(archive.raw("fixtures/" + path)) == plan[field], "frozen input hash " + path)
    for name, field in SCRIPT_FIELDS.items():
        checks.require(plan[field] == PINS["scripts/model-utility-context-v2/" + name], "frozen executor component " + name)
    reused = {p: sha for p, sha in PINS.items() if p.startswith("scripts/model-utility-fixes/")}
    checks.require(plan["reusedModules"] == reused, "historical transport modules unchanged")
    checks.require(provenance["productSource"] == provenance["candidateSource"] == provenance["executorSource"] == PRODUCT, "package source provenance")
    checks.require(provenance["auditSource"] == AUDIT_SOURCE and provenance["catalogSha256"] == PINS[CATALOG], "audit and catalog provenance")
    checks.require([c["id"] for c in cases] == [c["id"] for c in catalog["cases"]], "retained case membership and order")
    for case, frozen in zip(cases, catalog["cases"]):
        for field in ["context", "question", "rubric", "family"]:
            checks.require(case[field] == frozen[field], "unchanged task field " + field)
        metadata = case["metadata"]
        checks.require(metadata["source"] == frozen["source"] and metadata["presentation"] == frozen["presentation"], "observation source selection")
        checks.require(metadata["productSource"] == metadata["executorSource"] == PRODUCT and metadata["nativeActivationObserved"] is False, "observation product attribution")
        native, selected, lines_info = original_observation(repo, frozen, checks)
        checks.require(case["native"] == native, "whole original observation reproduced")
        checks.require(metadata["selectedSourceSha256"] == digest(selected) and metadata["selectedSourceBytes"] == len(selected.encode()), "selected source exactness")
        if lines_info:
            checks.require(metadata["selection"]["physicalLines"] == lines_info, "whole-step physical coordinates")
        for field in ["context", "question", "native", "lean"]:
            checks.require(digest(case[field]) == metadata[field + "Sha256"], "prepared field digest " + field)
        checks.require(digest(compact(case["rubric"])) == metadata["rubricSha256"], "frozen rubric digest")
        checks.require(len(case["native"].encode()) == metadata["inputBytes"] and len(case["lean"].encode()) == metadata["outputBytes"], "observation byte sizes")
        checks.require(metadata["nativeAndLeanIdentical"] == (case["native"] == case["lean"]), "identity classification")
        replay = [row for row in provenance["replay"] if row["case"] == case["id"]]
        checks.require(len(replay) == 1 and all(metadata.get(k) == v for k, v in replay[0].items()), "presentation manifest association")
    package = provenance["packages"]["candidate"]
    raw = archive.raw("packages/candidate/hugr-lean-0.8.0.tgz")
    checks.require(package["kind"] == "exact-source-build" and package["source"] == PRODUCT, "exact source package kind")
    checks.require(digest(raw) == package["tarballSha256"] == plan["candidateTarballSha256"] and len(raw) == package["tarballBytes"], "measured tarball bytes")
    files, contents = [], {}
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tar:
        for member in tar.getmembers():
            checks.require(member.isfile() and member.name.startswith("package/") and safe_path(member.name), "plain package members")
            name = member.name.removeprefix("package/")
            checks.require(name not in contents, "package members unique")
            contents[name] = tar.extractfile(member).read()
            if name.startswith("dist/"):
                files.append({"path": name, "sha256": digest(contents[name])})
    files.sort(key=lambda entry: entry["path"])
    checks.require(files == package["files"], "installed distribution manifest equals archived package")
    checks.require(digest(compact(files)) == package["distributionSha256"] == plan["candidateDistributionSha256"], "independent distribution hash")
    checks.require(contents["package.json"] == git_bytes(repo, PRODUCT, "package.json"), "package manifest exact source bytes")
    checks.require(digest(contents["package.json"]) == package["packageManifestSha256"] and strict_json(contents["package.json"])["version"] == "0.8.0", "installed package metadata")
    records = archive.json("fixtures/recovery-manifest.json")
    by_case = {c["id"]: c for c in cases if c.get("recovery")}
    checks.require(len(records) == len(by_case) and {r["case"] for r in records} == set(by_case), "recovery record membership")
    for entry in records:
        checks.require(re.fullmatch(r"recovery/summarize-context/[a-f0-9]{32}\.json", entry["path"]), "recovery path admission")
        case = by_case[entry["case"]]; record = archive.json("fixtures/" + entry["path"])
        checks.require(digest(archive.raw("fixtures/" + entry["path"])) == entry["recordSha256"], "original raw record bytes")
        checks.require(record["id"] == entry["rawId"] == case["recovery"]["rawId"] and record["text"] == case["native"] == case["recovery"]["original"], "retained original exact")
        checks.require(digest(record["text"]) == entry["textSha256"] and entry["genuineRawStorePut"] is True, "raw provenance identity")
        checks.require(record["createdAt"] == entry["createdAt"] and record["expiresAt"] == entry["expiresAt"] and record["expiresAt"] > record["createdAt"], "record retention timestamps")
        base = "fixtures/preflight-recalls/" + record["id"] + "/"
        stdout, stderr = archive.raw(base + "stdout.bin"), archive.raw(base + "stderr.bin")
        checks.require(archive.json(base + "receipt.json") == {k: v for k, v in entry.items() if k != "case"}, "preflight receipt equality")
        checks.require(stdout == case["native"].encode() and not stderr and entry["exitCode"] == 0, "installed preflight original recall")
        checks.require(digest(stdout) == entry["stdoutSha256"] and digest(stderr) == entry["stderrSha256"] and len(stdout) == entry["bytes"], "preflight streams")
    result = {"tarballSha256": digest(raw), "tarballBytes": len(raw), "distributionSha256": digest(compact(files)), "distFiles": len(files), "packageFiles": len(contents), "retainedCases": len(cases), "recoveryRecords": len(records)}
    return plan, cases, result
