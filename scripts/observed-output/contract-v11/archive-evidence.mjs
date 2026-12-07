// Verify retained ZIP bytes, every member, and the exact unpacked tree without extraction.
import assert from "node:assert/strict";
import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { execute } from "../utility-client-lifecycle-process.mjs";
import { hash, safe, validateSetupReceipt } from "./plan.mjs";
export async function retainedPath(root, name, directory = false) {
  root = path.resolve(root); safe(name); let file = root;
  assert.equal(await realpath(root), root, "Admission evidence root traverses a symlink");
  for (const component of name.split("/")) {
    file = path.join(file, component); const stat = await lstat(file);
    assert(!stat.isSymbolicLink(), "Admission evidence traverses a symlink");
    assert(file === path.join(root, name) ? directory ? stat.isDirectory() : stat.isFile() : stat.isDirectory(), "Unexpected admission evidence entry type");
  }
  return file;
}
export async function retainedFile(root, descriptor) {
  assert(descriptor && typeof descriptor === "object"); safe(descriptor.file);
  assert(Number.isSafeInteger(descriptor.bytes) && descriptor.bytes >= 0); assert(/^[0-9a-f]{64}$/.test(descriptor.sha256));
  const bytes = await readFile(await retainedPath(root, descriptor.file));
  assert.equal(bytes.length, descriptor.bytes, `Changed retained evidence length: ${descriptor.file}`);
  assert.equal(hash(bytes), descriptor.sha256, `Changed retained evidence: ${descriptor.file}`); return bytes;
}
const ZIP_CHECK = String.raw`
import hashlib, json, pathlib, stat, sys, zipfile
archive, index_path, unpacked = map(pathlib.Path, sys.argv[1:4])
index_bytes = index_path.read_bytes()
assert hashlib.sha256(index_bytes).hexdigest() == sys.argv[5]
index = json.loads(index_bytes)
assert hashlib.sha256(archive.read_bytes()).hexdigest() == index['sha256'] == sys.argv[4]
assert archive.stat().st_size == index['bytes']
def safe(name):
    assert isinstance(name, str) and name and not name.startswith('/') and '\\' not in name
    assert all(part and part not in ('.', '..') for part in name.split('/'))
    return name
expected = {}
for entry in index['files']:
    name = safe(entry['file']); assert name not in expected
    expected[name] = entry
actual = {}; total = 0
with zipfile.ZipFile(archive) as package:
    assert len(package.infolist()) <= 50000
    seen = set()
    for info in package.infolist():
        name = safe(info.filename[:-1] if info.is_dir() else info.filename)
        assert name not in seen; seen.add(name)
        mode = info.external_attr >> 16
        assert not stat.S_ISLNK(mode)
        if info.is_dir(): continue
        assert stat.S_IFMT(mode) in (0, stat.S_IFREG)
        assert not info.flag_bits & 1 and info.file_size <= 67108864
        total += info.file_size; assert total <= 536870912
        data = package.read(info)
        entry = {'file': name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
        assert entry == expected.get(name), 'Archive member differs from retained index: ' + name
        target = unpacked.joinpath(*name.split('/'))
        assert target.is_file() and not target.is_symlink() and target.read_bytes() == data
        actual[name] = entry
assert actual == expected, 'Missing or extra archive index member'
disk = set()
for item in unpacked.rglob('*'):
    mode = item.lstat().st_mode
    assert not stat.S_ISLNK(mode)
    if stat.S_ISDIR(mode): continue
    assert stat.S_ISREG(mode)
    disk.add(safe(item.relative_to(unpacked).as_posix()))
assert disk == set(expected), 'Missing or extra unpacked evidence'
print(json.dumps({'members': len(actual), 'unpackedBytes': total, 'archiveSHA256': index['sha256']}))
`;
export async function verifyArchive(root, evidence) {
  const archiveBytes = await retainedFile(root, evidence.archive), indexBytes = await retainedFile(root, evidence.index), index = JSON.parse(indexBytes);
  assert.equal(index.archive, path.basename(evidence.archive.file)); assert.equal(index.sha256, hash(archiveBytes)); assert.equal(index.bytes, archiveBytes.length);
  assert(Array.isArray(index.files) && index.files.length > 0); assert.equal(new Set(index.files.map(item => safe(item.file))).size, index.files.length);
  const unpacked = await retainedPath(root, evidence.unpackedDirectory, true);
  const receipt = await execute("python3", ["-c", ZIP_CHECK, await retainedPath(root, evidence.archive.file), await retainedPath(root, evidence.index.file), unpacked,
    hash(archiveBytes), hash(indexBytes)],
    { cwd: path.resolve(root), env: { PATH: process.env.PATH, LANG: "C.UTF-8" }, timeout: 30000, shutdownGrace: 1500 });
  validateSetupReceipt(receipt); const verified = JSON.parse(receipt.stdout); assert.equal(verified.members, index.files.length);
  const files = new Map();
  for (const item of index.files) files.set(item.file, await retainedFile(unpacked, item));
  return { files, index, archiveBytes, indexBytes, receipt, verified };
}
