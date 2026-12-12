// Research-only, per-scan reuse of a byte-proved JSON string. No filesystem I/O.
// Every hit compares the complete current payload with an owned, certified copy.
import {Buffer} from "node:buffer";

export const PROOF_LIMITS = Object.freeze({entries: 64, bytes: 4 * 1024 * 1024,
  perPayloadBytes: 256 * 1024, perLength: 4});
const HEADER = /^\{"format":"hugr-lean\/raw\/2","id":"([a-f0-9]{32})","createdAt":(0|[1-9][0-9]{0,15}),"expiresAt":(0|[1-9][0-9]{0,15}),"text":/u;
const metadata = record => ({id: record.id, createdAt: record.createdAt, expiresAt: record.expiresAt,
  bytes: record.bytes, stat: record.stat});

function envelope(bytes, id) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 2 || bytes[bytes.length - 1] !== 0x7d) return;
  // Latin1 preserves all byte values; ASCII decoding would clear high bits.
  const match = HEADER.exec(bytes.toString("latin1", 0, Math.min(192, bytes.length)));
  if (!match || match[1] !== id || match[0].length + 2 > bytes.length - 1) return;
  const createdAt = Number(match[2]), expiresAt = Number(match[3]);
  if (!Number.isSafeInteger(createdAt) || createdAt < 0 ||
      !Number.isSafeInteger(expiresAt) || expiresAt <= createdAt) return;
  return {createdAt, expiresAt, payload: bytes.subarray(match[0].length, bytes.length - 1)};
}

/** Create once for one scan; never share this context across scans or instances. */
export function createScanProofs() {
  const buckets = new Map();
  const counts = {calls: 0, fullDecodes: 0, hits: 0, hitBytes: 0, comparisons: 0,
    certifications: 0, entries: 0, retainedBytes: 0};
  const capacity = payload => payload.length <= PROOF_LIMITS.perPayloadBytes &&
    counts.entries < PROOF_LIMITS.entries && counts.retainedBytes + payload.length <= PROOF_LIMITS.bytes &&
    (buckets.get(payload.length)?.length ?? 0) < PROOF_LIMITS.perLength;
  function retain(canonical) {
    if (!capacity(canonical)) return;
    const bucket = buckets.get(canonical.length) ?? [];
    bucket.push(canonical); buckets.set(canonical.length, bucket);
    counts.entries++; counts.retainedBytes += canonical.length;
  }
  return {
    decode(bytes, id, stat, legacy) {
      counts.calls++;
      let header;
      try {
        header = envelope(bytes, id);
        if (header && header.payload.length <= PROOF_LIMITS.perPayloadBytes) {
          const payload = header.payload;
          for (const exemplar of buckets.get(payload.length) ?? []) {
            counts.comparisons++;
            if (!payload.equals(exemplar)) continue;
            counts.hits++; counts.hitBytes += payload.length;
            return {id, createdAt: header.createdAt, expiresAt: header.expiresAt, bytes: stat.size, stat};
          }
        }
      } catch {
        // Optional proof lookup never replaces the original decoder's failure.
        header = undefined;
      }
      counts.fullDecodes++;
      const record = legacy(bytes, id, stat);
      // JSON.parse accepts duplicate fields. Parse success alone cannot certify
      // that the apparent suffix is one standalone JSON string. Re-encoding the
      // decoded text and comparing the entire suffix supplies that missing proof.
      try {
        if (header && capacity(header.payload)) {
          const payload = header.payload;
          counts.certifications++;
          const canonical = Buffer.from(JSON.stringify(record.text), "utf8");
          if (canonical.equals(payload)) retain(canonical);
        }
      } catch {
        // Optional memo bookkeeping cannot turn an original success into failure.
      }
      return metadata(record);
    },
    evidence() { return {...counts}; },
  };
}
