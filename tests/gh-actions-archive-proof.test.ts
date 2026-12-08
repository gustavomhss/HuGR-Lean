import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/gh-actions-archive-proof.py", import.meta.url));
const python = process.platform === "win32" ? "python" : "python3";
const available = spawnSync(python, ["--version"], { timeout: 5_000 }).status === 0;
const options = { skip: available ? false : "Python 3 is required for the archive inventory proof" };
const sha256 = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
type Entry = { name: string; body?: string; method?: number };
type Row = { name: string; name_truncated: boolean; name_utf8_bytes: number; name_utf8_sha256?: string;
  filename_shape: string; compression_method: number; compressed_bytes: number; uncompressed_bytes: number; declared_crc32: string };
type Archive = { name: string; status: string; sha256: string | null; archive_bytes: number | null;
  entries_total: number | null; filename_shape_counts: Record<string, number> | null; entries: Row[];
  entries_omitted: number | null; truncation_reasons: string[] };
type Report = { status: string; cache_source: string; gh_cache_dir_supported: boolean; api_matching: string;
  unknown_step_cause: string; payloads_extracted: boolean; payload_crc_verified: boolean; cache_entries_scanned: number;
  matching_filenames_observed: number; scan_complete: boolean; truncated: boolean; truncation_reasons: string[];
  cache_directory: { name: string }; archives: Archive[] };

function temporary(run: (root: string, cache: string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), "gh-archive-proof-"));
  const cache = path.join(root, "cache"); mkdirSync(cache);
  try { run(root, cache); } finally { rmSync(root, { recursive: true, force: true }); }
}

function pythonRun(args: string[], input = "", env: NodeJS.ProcessEnv = {}) {
  return spawnSync(python, args, { input, encoding: "utf8", timeout: 15_000, maxBuffer: 512 * 1024,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", ...env } });
}

function makeZip(filename: string, entries: Entry[], corruptPayload = false) {
  const result = pythonRun(["-c", `import json,sys,zipfile,struct
p=json.load(sys.stdin)
with zipfile.ZipFile(p["file"],"w") as z:
 for e in p["entries"]:
  z.writestr(e["name"],e.get("body","123456789"),compress_type=e.get("method",0))
if p["corrupt"]:
 with open(p["file"],"r+b") as f:
  header=f.read(30)
  n,x=struct.unpack_from("<HH",header,26)
  f.seek(30+n+x)
  f.write(b"\\xff\\xff\\xff\\xff")
`], JSON.stringify({ file: filename, entries, corrupt: corruptPayload }));
  assert.equal(result.status, 0, result.stderr);
}

function inspect(root: string, cache: string, extraEnv: NodeJS.ProcessEnv = {}, explicit = true) {
  const output = path.join(root, `inventory-${readdirSync(root).length}.json`);
  const result = pythonRun([script, "--run-id", "123", "--output", output, ...(explicit ? ["--cache-dir", cache] : [])], "", extraEnv);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "", "The helper writes only its requested JSON artifact");
  const bytes = readFileSync(output);
  assert.ok(bytes.length <= 65536, "The entire JSON must fit the declared byte cap");
  return { report: JSON.parse(bytes.toString("utf8")) as Report, bytes };
}

test("archive inventory reports declared metadata and whole-ZIP hash without API matching", options, () => temporary((root, cache) => {
  const job = "x".repeat(88) + "😀"; assert.equal(job.length, 90, "Controlled UTF-16 boundary");
  const archive = path.join(cache, "run-log-123-1700000000.zip");
  const entries = [{ name: `0_${job}.txt` }, { name: `${job}/1_Checkout.txt`, method: 8 },
    { name: "-42_legacy.txt" }, { name: `${job}/`, body: "" }, { name: "README.txt" },
    { name: "observed:unsanitized/2_Exact step 😀.txt" }];
  makeZip(archive, entries);
  makeZip(path.join(cache, "run-log-1234-1700000000.zip"), [{ name: "0_wrong-run.txt" }]);
  const before = readFileSync(archive), { report } = inspect(root, cache), item = report.archives[0]!;
  assert.equal(report.archives.length, 1);
  assert.equal(item.sha256, sha256(before)); assert.equal(item.archive_bytes, before.length);
  assert.equal(item.status, "ok"); assert.equal(item.entries_total, 6); assert.equal(item.entries_omitted, 0);
  assert.deepEqual(item.filename_shape_counts, { job: 2, step: 2, directory: 1, other: 1 });
  assert.deepEqual(item.entries.map(row => row.name), entries.map(row => row.name), "Observed names are not re-sanitized");
  assert.equal(item.entries[0]!.declared_crc32, "cbf43926"); assert.equal(item.entries[0]!.uncompressed_bytes, 9);
  assert.equal(item.entries[0]!.compressed_bytes, 9); assert.equal(item.entries[0]!.compression_method, 0);
  assert.equal(item.entries[1]!.compression_method, 8);
  assert.equal(report.api_matching, "not_performed"); assert.equal(report.unknown_step_cause, "not_determined");
  assert.equal(report.payloads_extracted, false); assert.equal(report.payload_crc_verified, false);
  assert.equal(report.truncated, false); assert.deepEqual(readFileSync(archive), before);
}));

test("cache selection matches gh 2.79.0 and does not honor GH_CACHE_DIR", options, () => temporary((root, cache) => {
  const xdg = path.join(root, "xdg"), real = path.join(xdg, "gh"); mkdirSync(real, { recursive: true });
  makeZip(path.join(real, "run-log-123-1.zip"), [{ name: "0_from-xdg.txt" }]);
  const env = { XDG_CACHE_HOME: xdg, GH_CACHE_DIR: cache };
  const inferred = inspect(root, cache, env, false).report;
  assert.equal(inferred.cache_directory.name, real); assert.equal(inferred.cache_source, "XDG_CACHE_HOME");
  assert.equal(inferred.gh_cache_dir_supported, false); assert.equal(inferred.archives.length, 1);
  const explicit = inspect(root, cache, env).report;
  assert.equal(explicit.cache_source, "--cache-dir"); assert.equal(explicit.status, "missing_archive");
  const cases = [
    [null, { HOME: root, GH_CACHE_DIR: "ignored" }, "linux", path.join(root, ".cache", "gh"), "HOME"],
    [null, { XDG_CACHE_HOME: root, LocalAppData: cache }, "win32", path.join(root, "gh"), "XDG_CACHE_HOME"],
    [null, { LocalAppData: root, USERPROFILE: cache }, "win32", path.join(root, "GitHub CLI"), "LocalAppData"],
    [null, { USERPROFILE: root }, "win32", path.join(root, ".cache", "gh"), "USERPROFILE"],
    [null, { TMPDIR: root, GH_CACHE_DIR: "ignored" }, "linux", path.join(root, "gh-cli-cache"), "temporary-directory"],
    [null, {}, "linux", path.join("/tmp", "gh-cli-cache"), "temporary-directory"],
  ];
  const result = pythonRun(["-c", `import importlib.util,json,sys
s=importlib.util.spec_from_file_location("proof",sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
result=[]
for explicit,env,platform,expected,source in json.load(sys.stdin):
 p,k=m.cache_directory(explicit,env,platform); result.append([str(p),k])
print(json.dumps(result))`, script], JSON.stringify(cases));
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), cases.map(row => [row[3], row[4]]));
}));

test("missing, unavailable and malformed archives have distinct honest diagnostic states", options, () => temporary((root, cache) => {
  assert.equal(inspect(root, path.join(root, "absent")).report.status, "missing_archive");
  assert.equal(inspect(root, cache).report.status, "missing_archive");
  const invalid = path.join(cache, "run-log-123-bad.zip"); writeFileSync(invalid, "not a zip\n");
  const result = inspect(root, cache).report.archives[0]!;
  assert.equal(result.status, "malformed_archive"); assert.equal(result.sha256, sha256("not a zip\n"));
  assert.equal(result.entries_total, null); assert.equal(result.filename_shape_counts, null);
  const unavailable = inspect(root, invalid).report;
  assert.equal(unavailable.status, "cache_unavailable"); assert.equal(unavailable.scan_complete, false);
}));

test("never extracts or validates payloads: corrupt compressed data remains metadata-only", options, () => temporary((root, cache) => {
  const archive = path.join(cache, "run-log-123-1.zip"), secret = "BODY_MUST_NOT_APPEAR_IN_THE_INVENTORY";
  makeZip(archive, [{ name: "0_job.txt", body: secret, method: 8 }], true);
  const before = readFileSync(archive), { report, bytes } = inspect(root, cache);
  assert.equal(report.archives[0]!.status, "ok"); assert.equal(report.archives[0]!.sha256, sha256(before));
  assert.equal(report.payload_crc_verified, false); assert.equal(report.payloads_extracted, false);
  assert.equal(bytes.includes(Buffer.from(secret)), false);
  assert.deepEqual(readdirSync(cache), ["run-log-123-1.zip"]); assert.deepEqual(readFileSync(archive), before);
}));

test("helper refuses output inside cache or overwriting artifacts, and never follows archive links", options, () => temporary((root, cache) => {
  const archive = path.join(cache, "run-log-123-1.zip"); makeZip(archive, [{ name: "0_job.txt" }]);
  const before = readFileSync(archive);
  const refused = pythonRun([script, "--run-id", "123", "--cache-dir", cache, "--output", archive]);
  assert.equal(refused.status, 2); assert.match(refused.stderr, /outside the cache/); assert.deepEqual(readFileSync(archive), before);
  const existing = path.join(root, "existing.json"); writeFileSync(existing, "keep");
  assert.equal(pythonRun([script, "--run-id", "123", "--cache-dir", cache, "--output", existing]).status, 2);
  assert.equal(readFileSync(existing, "utf8"), "keep");
  mkdirSync(path.join(cache, "run-log-123-directory.zip"));
  if (process.platform !== "win32") symlinkSync(archive, path.join(cache, "run-log-123-link.zip"));
  const records = inspect(root, cache).report.archives;
  assert.equal(records.find(row => row.name.includes("directory"))!.status, "skipped_nonregular");
  if (process.platform !== "win32") assert.equal(records.find(row => row.name.includes("link"))!.status, "skipped_nonregular");
  assert.deepEqual(readFileSync(archive), before);
}));

test("entry names and JSON bytes are bounded while full observed shape counts remain explicit", options, () => temporary((root, cache) => {
  const longName = "0_" + "😀".repeat(100) + ".txt";
  const names = [longName, ...Array.from({ length: 150 }, (_, i) => `${i + 1}_${"\u0001".repeat(250)}.txt`)];
  makeZip(path.join(cache, "run-log-123-1.zip"), names.map(name => ({ name })));
  const { report, bytes } = inspect(root, cache), item = report.archives[0]!;
  assert.equal(item.entries_total, names.length); assert.equal(item.filename_shape_counts!.job, names.length);
  assert.ok(item.entries.length < 128); assert.equal(item.entries_omitted, names.length - item.entries.length);
  assert.equal(report.truncated, true); assert.ok(item.truncation_reasons.includes("reported_entries"));
  assert.ok(item.truncation_reasons.includes("entry_name_bytes")); assert.ok(item.truncation_reasons.includes("json_bytes"));
  assert.ok(bytes.length <= 65536);
  const first = item.entries[0]!; assert.equal(first.name_truncated, true);
  assert.ok(Buffer.byteLength(first.name) <= 256); assert.equal(first.name_utf8_bytes, Buffer.byteLength(longName));
  assert.equal(first.name_utf8_sha256, sha256(longName));
}));

test("large central directories are limited before ZIP metadata allocation", options, () => temporary((root, cache) => {
  const archive = path.join(cache, "run-log-123-1.zip");
  makeZip(archive, Array.from({ length: 40 }, (_, i) => ({ name: `${i}_${"x".repeat(30000)}.txt`, body: "" })));
  const item = inspect(root, cache).report.archives[0]!;
  assert.equal(item.status, "metadata_limit"); assert.equal(item.sha256, sha256(readFileSync(archive)));
  assert.equal(item.entries_total, null); assert.equal(item.filename_shape_counts, null);
  assert.deepEqual(item.truncation_reasons, ["metadata_bytes"]);
}));

test("archive byte and total hashing limits never advertise partial SHA-256 values", options, () => temporary((root, cache) => {
  const result = pythonRun(["-c", `import os,sys,zipfile,io
b=io.BytesIO()
with zipfile.ZipFile(b,"w"): pass
for i,size in enumerate([48*1024*1024]*3+[65*1024*1024]):
 with open(os.path.join(sys.argv[1],"run-log-123-%d.zip"%i),"wb") as f:
  f.seek(size-len(b.getvalue())); f.write(b.getvalue())`, cache]);
  assert.equal(result.status, 0, result.stderr);
  const report = inspect(root, cache).report, rows = report.archives;
  assert.equal(rows[0]!.status, "ok"); assert.match(rows[0]!.sha256!, /^[a-f0-9]{64}$/u);
  assert.equal(rows[1]!.status, "ok"); assert.equal(rows[1]!.sha256, rows[0]!.sha256);
  assert.equal(rows[2]!.status, "archive_limit"); assert.equal(rows[2]!.sha256, null);
  assert.deepEqual(rows[2]!.truncation_reasons, ["total_hash_bytes"]);
  assert.equal(rows[3]!.sha256, null); assert.deepEqual(rows[3]!.truncation_reasons, ["archive_bytes"]);
  assert.equal(report.truncated, true);
}));

test("archive and directory enumeration bounds report incomplete coverage", options, () => temporary((root, cache) => {
  for (let i = 0; i < 9; i++) makeZip(path.join(cache, `run-log-123-${i}.zip`), [{ name: "0_job.txt" }]);
  const archiveBound = inspect(root, cache).report;
  assert.equal(archiveBound.matching_filenames_observed, 9); assert.equal(archiveBound.archives.length, 8);
  assert.ok(archiveBound.truncation_reasons.includes("archives")); assert.equal(archiveBound.truncated, true);
  const crowded = path.join(root, "crowded"); mkdirSync(crowded);
  for (let i = 0; i < 4097; i++) writeFileSync(path.join(crowded, `${i}.txt`), "");
  const scanBound = inspect(root, crowded).report;
  assert.equal(scanBound.cache_entries_scanned, 4096); assert.equal(scanBound.scan_complete, false);
  assert.equal(scanBound.status, "incomplete_scan"); assert.ok(scanBound.truncation_reasons.includes("cache_entries"));
}));

test("invalid run IDs cannot broaden the file search", options, () => temporary((root, cache) => {
  for (const id of ["*", "../123", "0", "-1", "00123", "123\n", "9".repeat(21)]) {
    const result = pythonRun([script, "--run-id", id, "--cache-dir", cache, "--output", path.join(root, "rejected.json")]);
    assert.equal(result.status, 2, id); assert.match(result.stderr, /positive decimal run ID/);
  }
  assert.deepEqual(readdirSync(root), ["cache"]);
}));

test("Windows archive handle rejects reparse points and concurrent write/delete access", {
  skip: process.platform === "win32" && available ? false : "Windows native handle proof"
}, () => temporary((root, cache) => {
  const archive = path.join(cache, "run-log-123-1.zip");
  makeZip(archive, [{ name: "0_job.txt" }]);
  const result = pythonRun(["-c", `import importlib.util,os,sys
from pathlib import Path
spec=importlib.util.spec_from_file_location("proof",sys.argv[1]); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
p=Path(sys.argv[2]); target=p.with_name("renamed.zip")
fd=m.open_archive(p)
try:
 for attempt in (lambda: open(p,"r+b"), lambda: os.rename(p,target)):
  try:
   value=attempt()
  except OSError:
   continue
  if value is not None: value.close()
  raise AssertionError("Native read handle admitted mutation")
finally:
 os.close(fd)
os.rename(p,target)
link=p.with_name("link.zip")
os.symlink(target,link)
try:
 try: fd=m.open_archive(link)
 except OSError: pass
 else:
  os.close(fd)
  raise AssertionError("Native archive handle followed a reparse point")
finally:
 link.unlink()
`, script, archive]);
  assert.equal(result.status, 0, result.stderr);
}));
