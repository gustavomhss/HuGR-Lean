import assert from "node:assert/strict";
import { test } from "node:test";
import { provider, github, q, write, hash, probe, fixture, insert } from "./gh-actions-codex-native-fixture.js";
import type { Request } from "./gh-actions-codex-native-fixture.js";

function diagnosed(r: Request, expectedError = "foreground probe write has no supported bound descriptor"): Request {
  const result = probe(r);
  assert.equal(result.accepted, false); assert.equal(result.errorType, "ProofError");
  assert.equal(result.error, expectedError);
  const d = result.nativeDiagnostic;
  assert.equal(d.kind, "foreground_probe_write_rejection"); assert.equal(d.qualification, false);
  assert.equal(d.compact, false); assert.equal(d.modelVisible, false); assert.equal(d.rawUploaded, false);
  assert.ok(Buffer.byteLength(JSON.stringify(d)) <= 128 * 1024);
  return d;
}

test("rejected ps write diagnosis retains all PID writes across exec and exit without authorizing any", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t); r.scope = true;
  insert(r, 4002, "1.0000085 " + write(17, provider, "pipe:[9917]"));
  insert(r, 4002, "1.0000135 " + write(2, github, "pipe:[9918]"));
  const d = diagnosed(r);
  assert.equal(d.status, "observed"); assert.equal(d.totalWrites, 3);
  assert.equal(d.beforePsExecWrites, 1); assert.equal(d.atOrAfterPsExecWrites, 2); assert.equal(d.afterPsExitWrites, 1);
  const before = d.writes[0];
  assert.equal(before.rejectedRecord, true); assert.equal(before.fd, 17);
  assert.equal(before.afterPsExecNs, -500); assert.equal(before.afterBirthNs, 500);
  assert.equal(before.imagePhase, "before_ps_exec"); assert.equal(before.sinkClass, "pipe");
  assert.equal(before.sinkSHA256, hash("pipe:[9917]")); assert.equal(before.return.value, provider.length);
  assert.equal(before.buffer.capturedBufferSHA256, undefined); assert.equal(before.buffer.capturedBufferHashOmitted, true);
  assert.equal(before.buffer.acceptedBufferSHA256, undefined); assert.equal(before.buffer.acceptedBufferHashOmitted, true);
  assert.equal(before.syscallRecordSHA256, undefined); assert.equal(before.syscallRecordHashOmitted, true);
  assert.equal(d.writes[1].fd, 1); assert.equal(d.writes[1].imagePhase, "at_or_after_ps_exec");
  assert.equal(d.writes[2].afterPsExit, true); assert.equal(d.writes[2].buffer.capturedBufferHashOmitted, true);
  assert.equal(d.verifiedAuxiliaryObservations.qualification, false);
});

test("unsupported socket descriptor framing is reported privately while the existing ps guard still rejects it", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), sink = "UNIX-STREAM:[9917->9918]";
  insert(r, 4002, "1.0000115 " + write(2, provider, sink));
  const d = diagnosed(r), row = d.writes.find((item: Request) => item.rejectedRecord);
  assert.equal(row.fd, 2); assert.equal(row.descriptorStatus, "decoded");
  assert.equal(row.descriptorHasPeerArrow, true); assert.equal(row.sinkClass, "unix_stream_socket");
  assert.equal(row.sinkSHA256, hash(sink)); assert.equal(row.buffer.completeBufferFraming, true);
  assert.equal(row.buffer.capturedBufferSHA256, undefined); assert.equal(row.buffer.capturedBufferHashOmitted, true);
  assert.ok(!JSON.stringify(d).includes(sink));
});

test("buffer metadata distinguishes short writes, vectors, truncation, impossible returns and restarts", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const both = provider + github;
  const cases: [string, (row: Request) => void][] = [
    [`write(17<pipe:[99]>, ${q(provider)}, ${provider.length}) = 3`, row => {
      assert.equal(row.buffer.acceptedBytes, 3); assert.equal(row.buffer.acceptedBufferSHA256, undefined);
      assert.equal(row.buffer.acceptedBufferHashOmitted, true);
    }],
    [`write(17<pipe:[99]>, ${q(provider)}, ${provider.length + 5}) = ${provider.length}`, row => {
      assert.equal(row.buffer.completeBufferFraming, false); assert.equal(row.buffer.capturedBufferHashOmitted, true);
      assert.equal(row.buffer.acceptedBufferSHA256, undefined);
    }],
    [`write(17<pipe:[99]>, ${q(provider)}, ${provider.length}) = ${provider.length + 5}`, row => {
      assert.equal(row.buffer.returnExceedsCapturedBytes, true); assert.equal(row.buffer.acceptedBufferSHA256, undefined);
    }],
    [`write(17<pipe:[99]>, ${q(provider)}, ${provider.length}) = 3 EAGAIN (Resource temporarily unavailable)`, row => {
      assert.equal(row.return.status, "contradictory"); assert.equal(row.buffer.acceptedBufferSHA256, undefined);
    }],
    [`writev(17<pipe:[99]>, [{iov_base=${q(provider)}, iov_len=${provider.length}}, {iov_base=${q(github)}, iov_len=${github.length}}], 2) = ${both.length}`, row => {
      assert.equal(row.operation, "writev"); assert.equal(row.buffer.completeBufferFraming, true);
      assert.equal(row.buffer.declaredVectors, 2); assert.equal(row.buffer.capturedBufferSHA256, hash(both));
    }],
    [`writev(17<pipe:[99]>, [{iov_base=${q(provider)}, iov_len=${provider.length}}], 2) = ${provider.length}`, row => {
      assert.equal(row.buffer.completeBufferFraming, false); assert.equal(row.buffer.capturedVectors, 1);
    }],
    ["write(17<pipe:[99]>, 0x1234, 8) = -1 EBADF (Bad file descriptor)", row => {
      assert.equal(row.return.value, -1); assert.equal(row.return.errorClass, "EBADF");
      assert.equal(row.buffer.shape, "write_address"); assert.equal(row.buffer.capturedBufferSHA256, undefined);
    }],
    [`write(17, ${q(provider)}, ${provider.length}) = -1 EAGAIN (Resource temporarily unavailable)`, row => {
      assert.equal(row.descriptorStatus, "absent"); assert.equal(row.sinkClass, "unattributed");
      assert.equal(row.return.errorClass, "EAGAIN");
    }],
    [`write(17<pipe:[99]>, ${q(provider)}, ${provider.length}) = ? ERESTARTSYS (To be restarted if SA_RESTART is set)`, row => {
      assert.equal(row.return.status, "internal_restart"); assert.equal(row.return.errorClass, "ERESTARTSYS");
      assert.equal(row.buffer.capturedBufferHashOmitted, true); assert.equal(row.buffer.acceptedBufferSHA256, undefined);
    }],
  ];
  for (const [body, verify] of cases) {
    const r = fixture(t); insert(r, 4002, "1.0000085 " + body);
    const d = diagnosed(r), row = d.writes.find((item: Request) => item.rejectedRecord);
    verify(row);
    if (row.buffer.capturedBytes >= 32) assert.equal(row.syscallRecordSHA256, hash(body));
    else { assert.equal(row.syscallRecordSHA256, undefined); assert.equal(row.syscallRecordHashOmitted, true); }
  }
});

test("ps write diagnostics never publish private descriptor paths, buffers, arbitrary error text or hex renderings", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t), sink = "/private/" + provider + "/" + github, payload = provider + "\0" + github;
  const body = `write(17<${sink}>, ${q(payload)}, ${Buffer.byteLength(payload)}) = -1 PRIVATE_ERROR (${provider})`;
  insert(r, 4002, "1.0000085 " + body);
  const d = diagnosed(r), row = d.writes[0], publicText = JSON.stringify(d);
  assert.equal(row.sinkClass, "file_path"); assert.equal(row.sinkSHA256, hash(sink));
  assert.equal(row.return.errorClass, "other"); assert.equal(row.buffer.capturedBufferSHA256, hash(payload));
  for (const value of [sink, payload, provider, github, "PRIVATE_ERROR", q(payload).slice(1, -1)]) assert.ok(!publicText.includes(value));
});

test("bounded ps diagnostics count every write and always retain the exact rejected record", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const r = fixture(t);
  for (let index = 1; index <= 69; index++) {
    insert(r, 4002, `1.000008${String(index).padStart(2, "0")} ` + write(1, "", "socket:[8802]"));
  }
  insert(r, 4002, "1.00000890 " + write(17, provider, "pipe:[9917]"));
  const d = diagnosed(r);
  assert.equal(d.status, "bounded_partial"); assert.equal(d.totalWrites, 71); assert.equal(d.writes.length, 64);
  assert.equal(d.omittedWriteRecords, 7); assert.equal(d.beforePsExecWrites, 70); assert.equal(d.atOrAfterPsExecWrites, 1);
  const rejected = d.writes.filter((row: Request) => row.rejectedRecord);
  assert.equal(rejected.length, 1); assert.equal(rejected[0].fd, 17);
  assert.equal(rejected[0].buffer.capturedBufferSHA256, undefined);
  assert.equal(rejected[0].buffer.capturedBufferHashOmitted, true);
});

test("short write and writev buffers omit payload and enclosing-record fingerprints at the 32-byte boundary", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  for (const size of [0, 1, 31, 32, 33]) for (const operation of ["write", "writev"]) {
    const r = fixture(t), payload = "x".repeat(size);
    const body = operation === "write" ? write(17, payload, "pipe:[99]") :
      `writev(17<pipe:[99]>, [{iov_base=${q(payload)}, iov_len=${size}}], 1) = ${size}`;
    insert(r, 4002, "1.0000085 " + body);
    // A one-byte pre-exec pipe write now requires its own creation evidence
    // before the original output guard; it remains rejected and diagnosed.
    const expectedError = operation === "write" && size === 1 ?
      "foreground runtime setup lacks exactly one fresh pipe2" :
      "foreground probe write has no supported bound descriptor";
    const d = diagnosed(r, expectedError), row = d.writes.find((item: Request) => item.rejectedRecord);
    assert.equal(d.payloadHashMinimumBytes, 32);
    assert.equal(row.buffer.capturedBytes, size); assert.equal(row.buffer.acceptedBytes, size);
    assert.equal(row.buffer.capturedBufferSHA256, size < 32 ? undefined : hash(payload));
    assert.equal(row.buffer.acceptedBufferSHA256, size < 32 ? undefined : hash(payload));
    assert.equal(row.buffer.capturedBufferHashOmitted, size < 32 ? true : undefined);
    assert.equal(row.buffer.acceptedBufferHashOmitted, size < 32 ? true : undefined);
    assert.equal(row.syscallRecordSHA256, size < 32 ? undefined : hash(body));
    assert.equal(row.syscallRecordHashOmitted, size < 32 ? true : undefined);
    assert.equal(row.syscallRecordBytes, Buffer.byteLength(body));
  }
});

test("short accepted prefixes are omitted independently of the complete larger buffer", { skip: process.platform === "win32" ? "Validates native Linux trace evidence using POSIX executable, path and process semantics; not a Windows proof" : false }, t => {
  const payload = provider + github;
  for (const accepted of [1, 31, 32]) {
    const r = fixture(t);
    const body = `write(17<pipe:[99]>, ${q(payload)}, ${payload.length}) = ${accepted}`;
    insert(r, 4002, "1.0000085 " + body);
    const row = diagnosed(r).writes.find((item: Request) => item.rejectedRecord);
    assert.equal(row.buffer.capturedBufferSHA256, hash(payload));
    assert.equal(row.buffer.acceptedBytes, accepted);
    assert.equal(row.buffer.acceptedBufferSHA256, accepted < 32 ? undefined : hash(payload.slice(0, accepted)));
    assert.equal(row.buffer.acceptedBufferHashOmitted, accepted < 32 ? true : undefined);
  }
});
