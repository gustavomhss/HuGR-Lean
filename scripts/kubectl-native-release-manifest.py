#!/usr/bin/env python3
"""Prospective release admission without changing immutable historical codec evidence."""
import copy
import hashlib
import json
from pathlib import Path
import re
import subprocess

MANIFESTS = frozenset(("package.json", "package-lock.json"))
HISTORICAL = "31ec4d88b5fcc3fda1934fd143bd13136ebda609"
REVIEWED_TEST_SCRIPTS = {
    "test": "node scripts/ci-test-partition.mjs general",
    "test:research": "node scripts/ci-test-partition.mjs research",
}

def digest(body):
    return hashlib.sha256(body).hexdigest()

# Exact prospective metadata for the reviewed native static candidate.
# The original MIT source/codec and all dependency/configuration pins remain.
NATIVE_NOTICE_VERSION = "0.16.4"
NATIVE_NOTICE_LICENSE = "SEE LICENSE IN NOTICE"
NATIVE_NOTICE_SHA256 = "49f96cda6e2cb25f74f1f03f93073d4d3092246856bd1b5a072fbef15fd54512"

def compare_manifests(historical, current, installed, notice=None):
    """Admit version identities, reviewed test scripts and the fixed MCP ownership marker."""
    assert installed == current["package.json"], "installed manifest differs from candidate"
    old = json.loads(historical["package.json"])
    new = json.loads(current["package.json"])
    old_lock = json.loads(historical["package-lock.json"])
    new_lock = json.loads(current["package-lock.json"])
    assert old["name"] == new["name"] == "hugr-lean"
    assert old["type"] == new["type"] == "module"
    version = new["version"]
    assert isinstance(version, str) and re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version)
    expected = copy.deepcopy(old)
    expected["version"] = version
    script_mode = "historical"
    if new["scripts"] != old["scripts"]:
        expected["scripts"].update(REVIEWED_TEST_SCRIPTS)
        script_mode = "reviewed partition"
    if "mcpName" in new:
        expected["mcpName"] = "io.github.gustavomhss/hugr-lean"
    license_mode = "historical"
    if new.get("license") == NATIVE_NOTICE_LICENSE:
        assert version == NATIVE_NOTICE_VERSION and notice is not None and digest(notice) == NATIVE_NOTICE_SHA256, "native license metadata requires exact candidate version and notice"
        expected["license"] = NATIVE_NOTICE_LICENSE
        license_mode = "exact native notice candidate"
    assert new == expected, "manifest changed outside release version / reviewed test entrypoints / MCP name / exact native notice"
    assert old_lock["version"] == old_lock["packages"][""]["version"] == old["version"]
    assert old_lock["name"] == old_lock["packages"][""]["name"] == old["name"]
    expected_lock = copy.deepcopy(old_lock)
    expected_lock["version"] = version
    expected_lock["packages"][""]["version"] = version
    if license_mode == "exact native notice candidate":
        expected_lock["packages"][""]["license"] = NATIVE_NOTICE_LICENSE
    assert new_lock == expected_lock, "lockfile changed outside root version identities / exact native notice"
    return {"historicalVersion":old["version"], "candidateVersion":version,
            "testScriptMode":script_mode, "licenseMode":license_mode, "installedManifestMatchesCandidate":True,
            "historicalHashes":{k:digest(v) for k,v in historical.items()},
            "candidateHashes":{k:digest(v) for k,v in current.items()},
            "scope":"prospective packaging metadata only; no transfer of historical model qualification"}

def verify_release_manifests(repository, freeze, installed_manifest):
    assert freeze["frozenCodecSha"] == HISTORICAL
    historical = {}
    current = {}
    for name in sorted(MANIFESTS):
        body = subprocess.check_output(["git","show",HISTORICAL+":"+name],cwd=repository)
        assert digest(body) == freeze["sourceHashes"][name], "historical manifest identity differs: "+name
        historical[name] = body
        current[name] = (Path(repository)/name).read_bytes()
    notice = None
    if json.loads(current["package.json"]).get("license") == NATIVE_NOTICE_LICENSE:
        notice = (Path(repository)/"NOTICE").read_bytes()
        assert (Path(installed_manifest).parent/"NOTICE").read_bytes() == notice, "installed native notice differs"
    return compare_manifests(historical,current,Path(installed_manifest).read_bytes(),notice)

# Independently reviewed, exact two-hunk CLI delta in #217 candidate 28c54590.
# The default historical proof still admits only all 17 exact original hashes.
CLI_ENTRY = "src/cli/index.ts"
GH_RECALL_HELPER = "src/cli/gh-actions-recovery.ts"
GH_RECALL_ENTRY_BLOB = "667abe09e136052682c8a9c1878de7a5d6bbc84e"
GH_RECALL_HELPER_BLOB = "20b568a1f3e465ab52322a6b447c1660505b905f"
CLI_IMPORT = b'import { RawStore, defaultRawDirectory, recallLines } from "../raw/index.js";\n'
CLI_RECALL = b'  const text = await new RawStore(typeof directory === "string" ? { directory } : {}).get(id);\n'
GH_IMPORT = b'import { ghActionsRawDirectory, ghActionsRecallId } from "./gh-actions-recovery.js";\n'
GH_RECALL = (b'  const ghId = ghActionsRecallId(id);\n'
             b'  const selectedDirectory = typeof directory === "string" ? directory : ghId ? ghActionsRawDirectory() : undefined;\n'
             b'  const text = await new RawStore(selectedDirectory === undefined ? {} : { directory: selectedDirectory }).get(ghId ?? id);\n')

# Exact bounded recall-find delta reviewed from #255 candidate 84aea245.
# Reconstruct from the historical entry plus the already reviewed GH delta;
# never derive an expected entry or dependency pin from the candidate checkout.
RECALL_FIND_ENTRY_BLOB = "885e0c1d7a9bb0c87a4b1f33764cbc53654d2736"
RAW_ENTRY = "src/raw/index.ts"
RAW_RECALL_ENTRY_BLOB = "2e81ff88ba1ad74b87fb613ff60dc22f9d0542a4"
# Reviewed #255 integration: exact GraphQL raw entry from 81995cf plus the
# two-line recall-find re-export. Neither identity is derived from the checkout.
RAW_GRAPHQL_RECALL_ENTRY_BLOB = "cb99a43f7a73fc5d2fc8ada0a3858b4d7682dc74"
RECALL_FIND_HELPER = "src/raw/recall-find.ts"
RECALL_FIND_HELPER_BLOB = "9129d03260bbe6fdf8b16b3c3d52036a1a04da78"
RECALL_FIND_HUNKS = (
    (CLI_IMPORT, b'import { RawStore, defaultRawDirectory, recallFind, recallLines } from "../raw/index.js";\n'),
    (b'      if (value === undefined || value === "" || value.startsWith("--")) throw new Error(`Missing value for ${name}`);\n',
     b'      if (value === undefined || value === "" || (name !== "--find" && value.startsWith("--"))) throw new Error(`Missing value for ${name}`);\n'),
    (b'/** Prints the exact original behind `[full output: hugr-lean recall <id>]`, optionally one line range. */\n'
     b'async function recall(args: string[]): Promise<void> {\n'
     b'  const id = args.shift();\n'
     b'  if (id === undefined || id.startsWith("--")) throw new Error("Usage: hugr-lean recall ID [--lines A-B] [--directory path]");\n'
     b'  const options = flags(args, ["--lines", "--directory"]);\n'
     b'  const directory = options.get("--directory"), lines = options.get("--lines");\n'
     + GH_RECALL +
     b'  if (text === undefined) { process.exitCode = 2; process.stderr.write("unavailable\\n"); }\n'
     b'  else await write(recallLines(text, typeof lines === "string" ? lines : undefined));\n'
     b'}\n',
     b'/** Exact original/line range, or bounded literal-search JSON over the same authorized record. */\n'
     b'async function recall(args: string[]): Promise<void> {\n'
     b'  const id = args.shift();\n'
     b'  if (id === undefined || id.startsWith("--")) throw new Error("Usage: hugr-lean recall ID [--lines A-B | --find TEXT] [--directory path]; find: literal, case-sensitive, 2 context lines, 10 ranges, 8192-byte JSON");\n'
     b'  const options = flags(args, ["--lines", "--find", "--directory"]);\n'
     b'  const directory = options.get("--directory"), lines = options.get("--lines"), find = options.get("--find");\n'
     b'  if (lines !== undefined && find !== undefined) throw new Error("--find and --lines are mutually exclusive");\n'
     + GH_RECALL +
     b'  if (text === undefined) { process.exitCode = 2; process.stderr.write("unavailable\\n"); }\n'
     b'  else await write(typeof find === "string" ? recallFind(text, find) : recallLines(text, typeof lines === "string" ? lines : undefined));\n'
     b'}\n'),
    (b'|recall ID [--lines A-B] [--directory path]");\n',
     b'|recall ID [--lines A-B | --find TEXT] [--directory path]");\n'),
)

# #281 at 12f39ba5. Reconstruct only the doctor branch, activation hint
# and usage text on top of the reviewed recall entry. Pin the new helper
# and both modules whose exports changed in the diagnostic release.
AGENT_ENTRY_BLOB = "b7e71f7a150d35f1072e80e1fefe62019a39eebc"
AGENT_DEPENDENCIES = {
    "src/cli/agent-check.ts": "d1cba1bea083e2a741af5200b705c3a38935715f",
    "src/cli/global.ts": "812ccb271fed3a3c39cd3ea0e44c0fabea75a98b",
    "src/cli/launch.ts": "33eacbd36ada1076ae84767cf152800eca57204f",
}
AGENT_HUNKS = (
    (b'  if (command === "--version" || command === "version" || command === "doctor") {\n',
     b'  if (command === "doctor" && args[0] === "--agent") {\n'
     b'    if (args.length > 2 || args.length === 2 && args[1] !== "--json") throw new Error("Usage: hugr-lean doctor --agent [--json]");\n'
     b'    const { diagnoseAgent, describeAgent } = await import("./agent-check.js");\n'
     b'    const report = await diagnoseAgent();\n'
     b'    await write((args[1] ? JSON.stringify(report) : describeAgent(report)) + "\\n");\n'
     b'  } else if (command === "--version" || command === "version" || command === "doctor") {\n'),
    (b'    await write(`${await globalActivation(command, args)}\\n`);\n',
     b'    const state = await globalActivation(command, args);\n'
     b'    await write(`${state}\\n`);\n'
     b'    if (state === "on" && process.env.NODE_OPTIONS) {\n'
     b'      process.stderr.write("hugr-lean: NODE_OPTIONS is set. Direct commands like rg keep their original output in this shell. Try the demo in a shell without NODE_OPTIONS.\\n");\n'
     b'    }\n'),
    (b'|version|doctor|on ', b'|version|doctor [--agent [--json]]|on '),
)

# The prospective 0.14.0 CLI is a separate, indivisible composition. Pin
# the entry, raw implementation, changed execution modules and prior launcher
# at 884e8c9e3d622133e1c8c5fd24021583ee73f568. No version-based admission.
SCOPED_CLI_SHA256 = "ecc0a61afc036346f2be2d112251c4872a91564ab1cebc6433e2006b9fef3e7f"
SCOPED_RAW_SHA256 = "b919155b16a0cc485c32548d7b9b6f123b37c72f61adfb549a107c47e3b6c4ef"
SCOPED_DEPENDENCIES = {
    "src/cli/activation-scope.ts": "419102803e4146596da7a95f52fceabc7caffddd6fe617003dfa3cccf0553ad2",
    "src/cli/agent-check.ts": "aeb91be3dace0543f605560df848282e3358f0b8e3fe0139cb1ed9f9be86ea1b",
    "src/cli/foreground-terminal.ts": "aa631411a93a0912b62828bf91b8359ed8356847634f199d9d4f8c2f91853fa3",
    "src/cli/gh-actions.ts": "c30da6d8def38acda2482a4ad3b44807cb52f23094b72c29ca7dbdd2e295b502",
    "src/cli/global-run.ts": "86f2b6bcd2291157eeeafdbf254ea6abcb0101c048b3a0acd9635d7c59fefce1",
    "src/cli/global.ts": "859852d9e3e6bf7d2c20e6483108c979b87058dfd9530f204621a41e617653ba",
    "src/cli/graphql.ts": "d04491c494741bf43a4f700d72fb7eaa39894cd51a4f422f053cbc08011a5df7",
    "src/cli/installation.ts": "20b4158a330fd9e44d6b469d65c2eacf59abd7049c19a3ffb9d74dec05f4d415",
    "src/cli/kubectl-native.ts": "8e2599e2756ae3a48977723988703d2e8b1797f1fd63bd136e89d2085680cb21",
    "src/cli/launch.ts": "2a31259587e2db2273c21009c9d40a58700decbf5826e516116ef41c687d9c3b",
    "src/cli/session-output.ts": "316a535b45856eedb68191e8cc21c144d7bcd80616230d19950906b6f90eddf7",
    "src/cli/session.ts": "539929e12f8205ae68e2c23067ea0465216010ab37d1c858bbd93b6a2be16588",
    "src/cli/shell-relay.ts": "85b195f4c079cfed6484fcecd466472b48da3b7e2c4eedd86139a891667605cd",
    "src/cli/uninstall.ts": "75619cd8561ceb560897b3af496e96520573f2d64604810a14d040335df64059",
    "src/core/structured-render.ts": "a991d1e6e5200257bd9befc8de6c614968f54df9716d29f7857c4800fed79ff4"
}

# Optional CLI command. The standalone manifest still has no runtime packages.
# Freeze only Lean sources. No executor release or registry receipt is needed.
OPTIONAL_CLI_SHA256 = "a4de95f57b1e875aec028d093e425321d8e96318fdea0b0b5aab8ca30af215c1"
OPTIONAL_DEPENDENCIES = {
    **SCOPED_DEPENDENCIES,
    "src/cli/kubectl-bootstrap.ts": "53a7c99ba9bd3a207df332301aca434f74bbd1b7157103bea4a61114846266df",
    "src/cli/omni-executor.ts": "88df90fe649f157cdebe76532acb776b6659396800f18f721d28a187e14a1eb7",
    "src/cli/omni.d.ts": "1754bf336d76654d1db3b3da6b2b8d97be6cd15bce14b7c9124035fdc6323d14",
}

# Selective recall uses the same executor and record format, but the CLI,
# query implementation and bounded JSON renderer must match as a unit.
QUERY_CLI_SHA256 = "56e4624f08900f1c8f76550635ae78472d6c23065b0b3810fc7a4ab679b4d21f"
QUERY_FIND_BLOB = "3999d11f1aec984b5ea5b6448a522de626389201"
QUERY_DEPENDENCIES = {
    **OPTIONAL_DEPENDENCIES,
    "src/raw/recall-query.ts": "be4562606afc88eb4b893288aa6e8a742282145c3886c43342152f8f2ba88f30",
}

# Explicit stdio recall is a separate command. Keep all previous pins intact.
MCP_CLI_SHA256 = "de458cdcacad97d21bdc1db8b872446801950c623f4acf61a0e705185b54c375"
MCP_DEPENDENCIES = {
    **QUERY_DEPENDENCIES,
    "src/cli/mcp.ts": "a46d999b19b0a0326b9844ffc23bc050249ac6d63fb101ceeff4aaf7da5209bb",
    "src/cli/mcp-recall.ts": "7017643ef305f5738407997995f689d1cfb501cedffe8c438484e40a89dfda8a",
}

# Prospective native-launch preservation (#336, #337). The MCP CLI
# entry is byte-identical to the previous release. The three revised
# dependencies below are the exact sealed #337 blobs, not current-checkout
# values. All other pins and all historical compositions remain unchanged.
NATIVE_LAUNCH_DEPENDENCIES = {
    **MCP_DEPENDENCIES,
    "src/cli/agent-check.ts": "dff8a95b6f1c9551d8efd05d08e8f02ffd15a7697814086fd30c3e1090638eb4",
    "src/cli/launch.ts": "70bbaba3ce97793127a3ad87fd390edb92990849b786076a97a84ecc88a929fe",
    "src/cli/kubectl-bootstrap.ts": "19954fab4e46da20c562fea5b756a9567797062c1a38d28c3a0a8c421cdaaea0",
}
NATIVE_LAUNCH_MODE = "optional-mcp-recall-native-launch-preservation"

# The reviewed modern MCP handshake at 8d5514e3a3e4b6946874e8e6d8782f7f2fe2e936
# is a separate composition: only mcp.ts differs from the sealed native-launch
# variant. Retain old admissions.
MODERN_MCP_DEPENDENCIES = {
    **NATIVE_LAUNCH_DEPENDENCIES,
    "src/cli/mcp.ts": "c2d59f6e09b16c9ccd06f0dedd651a13e015028dc9f24226075546d750c8c83d",
}
MODERN_MCP_MODE = "optional-modern-mcp-recall-native-launch-preservation"

def git_blob(body):
    return hashlib.sha1(b"blob "+str(len(body)).encode()+b"\0"+body).hexdigest()

def expected_gh_recall_cli(historical):
    assert historical.count(CLI_IMPORT) == historical.count(CLI_RECALL) == 1
    return historical.replace(CLI_IMPORT,CLI_IMPORT+GH_IMPORT).replace(CLI_RECALL,GH_RECALL)

def expected_recall_find_cli(historical):
    expected = expected_gh_recall_cli(historical)
    assert git_blob(expected) == GH_RECALL_ENTRY_BLOB, "reviewed GH base CLI differs"
    for before, after in RECALL_FIND_HUNKS:
        assert expected.count(before) == 1, "reviewed recall-find hunk differs"
        expected = expected.replace(before, after)
    assert git_blob(expected) == RECALL_FIND_ENTRY_BLOB, "reviewed recall-find CLI reconstruction differs"
    return expected

def expected_agent_cli(historical):
    expected = expected_recall_find_cli(historical)
    for before, after in AGENT_HUNKS:
        assert expected.count(before) == 1, "reviewed agent hunk differs"
        expected = expected.replace(before, after)
    assert git_blob(expected) == AGENT_ENTRY_BLOB, "reviewed agent reconstruction differs"
    return expected

def compare_cli(historical, current, recovery_helper, raw_entry=None, find_helper=None, agent_sources=None):
    mode = "historical-exact"
    receipt = {"historicalSha256":digest(historical), "candidateSha256":digest(current)}
    candidate = receipt["candidateSha256"]
    compositions = {
        MCP_CLI_SHA256: (MCP_DEPENDENCIES, QUERY_FIND_BLOB, "optional-mcp-recall"),
        QUERY_CLI_SHA256: (QUERY_DEPENDENCIES, QUERY_FIND_BLOB, "optional-command-and-selective-recall"),
        OPTIONAL_CLI_SHA256: (OPTIONAL_DEPENDENCIES, RECALL_FIND_HELPER_BLOB, "optional-command-and-verified-recovery"),
        SCOPED_CLI_SHA256: (SCOPED_DEPENDENCIES, RECALL_FIND_HELPER_BLOB, "scoped-activation-and-verified-recovery"),
    }
    if candidate in compositions:
        required, renderer, mode = compositions[candidate]
        assert raw_entry is not None and digest(raw_entry) == SCOPED_RAW_SHA256, "scoped raw implementation differs"
        assert agent_sources is not None, "missing scoped dependencies"
        hashes = {k:digest(v) for k,v in agent_sources.items()}
        if candidate == MCP_CLI_SHA256 and hashes == NATIVE_LAUNCH_DEPENDENCIES:
            required, mode = NATIVE_LAUNCH_DEPENDENCIES, NATIVE_LAUNCH_MODE
        elif candidate == MCP_CLI_SHA256 and hashes == MODERN_MCP_DEPENDENCIES:
            required, mode = MODERN_MCP_DEPENDENCIES, MODERN_MCP_MODE
        assert hashes == required, "scoped dependencies differ"
        assert find_helper is not None and git_blob(find_helper) == renderer, "reviewed recall-find helper differs"
        assert recovery_helper is not None and git_blob(recovery_helper) == GH_RECALL_HELPER_BLOB, "reviewed GH recall helper differs"
        receipt.update(agentDependencySha256=hashes, rawEntryMode="verified-recovery-configurable-retention",
                       rawEntrySha256=digest(raw_entry), recallFindHelperSha256=digest(find_helper),
                       ghRecallHelperSha256=digest(recovery_helper))
    elif current != historical:
        if current == expected_gh_recall_cli(historical):
            assert git_blob(current) == GH_RECALL_ENTRY_BLOB, "reviewed CLI blob differs"
            mode = "gh-actions-recall-only"
        else:
            agent = current != expected_recall_find_cli(historical)
            if agent:
                assert current == expected_agent_cli(historical), "unreviewed frozen CLI delta"
                assert agent_sources is not None and {k:git_blob(v) for k,v in agent_sources.items()} == AGENT_DEPENDENCIES, "reviewed agent dependencies differ"
                receipt["agentDependencySha256"] = {k:digest(v) for k,v in agent_sources.items()}
            else:
                assert git_blob(current) == RECALL_FIND_ENTRY_BLOB, "reviewed recall-find CLI blob differs"
            raw_blob = git_blob(raw_entry) if raw_entry is not None else None
            if not agent and raw_blob == RAW_RECALL_ENTRY_BLOB:
                raw_mode = "recall-find-only"
            else:
                assert raw_blob == RAW_GRAPHQL_RECALL_ENTRY_BLOB, "reviewed raw recall export differs"
                raw_mode = "graphql-verified-publication-and-recall-find"
            assert find_helper is not None and git_blob(find_helper) == RECALL_FIND_HELPER_BLOB, "reviewed recall-find helper differs"
            mode = "recall-find-and-agent-check" if agent else "gh-actions-recall-and-find-only"
            receipt["rawEntryMode"] = raw_mode
            receipt["rawEntrySha256"] = digest(raw_entry)
            receipt["recallFindHelperSha256"] = digest(find_helper)
        assert recovery_helper is not None and git_blob(recovery_helper) == GH_RECALL_HELPER_BLOB, "reviewed GH recall helper differs"
        receipt["ghRecallHelperSha256"] = digest(recovery_helper)
    return {**receipt,"mode":mode,"scope":"explicit CLI compatibility only; new native proof required; no historical model evidence transfer"}

def verify_release_cli(repository, freeze):
    assert freeze["frozenCodecSha"] == HISTORICAL
    historical = subprocess.check_output(["git","show",HISTORICAL+":"+CLI_ENTRY],cwd=repository)
    assert digest(historical) == freeze["sourceHashes"][CLI_ENTRY], "historical CLI identity differs"
    current = (Path(repository)/CLI_ENTRY).read_bytes()
    helper = Path(repository)/GH_RECALL_HELPER
    raw_entry = Path(repository)/RAW_ENTRY
    find_helper = Path(repository)/RECALL_FIND_HELPER
    dependencies = {MCP_CLI_SHA256: MCP_DEPENDENCIES,
                    QUERY_CLI_SHA256: QUERY_DEPENDENCIES,
                    SCOPED_CLI_SHA256: SCOPED_DEPENDENCIES,
                    OPTIONAL_CLI_SHA256: OPTIONAL_DEPENDENCIES}.get(digest(current), AGENT_DEPENDENCIES)
    return compare_cli(historical,current,helper.read_bytes() if helper.is_file() else None,
                       raw_entry.read_bytes() if raw_entry.is_file() else None,
                       find_helper.read_bytes() if find_helper.is_file() else None,
                       {k:(Path(repository)/k).read_bytes() for k in dependencies
                        if (Path(repository)/k).is_file()})
