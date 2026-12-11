// Research-only scan metadata decoder. No filesystem operation or production import.
// The fixed envelope proves the five raw/2 fields; every payload byte is still
// checked as UTF-8 and complete JSON string syntax. No recovered text is produced.
import {isUtf8} from "node:buffer";

export const SCAN_STRING_CHUNK_BYTES = 4096;
const HEADER = /^\{"format":"hugr-lean\/raw\/2","id":"([a-f0-9]{32})","createdAt":(0|[1-9][0-9]{0,15}),"expiresAt":(0|[1-9][0-9]{0,15}),"text":"/u;
// Literal runs cannot contain an escape introducer, so token alternatives do not
// overlap. The final capture is only an unfinished escape (at most five bytes).
// Fixed-size chunks bound the regexp's input and stack; this is not a time bound.
const STRING_CHUNK = /^[^"\\\x00-\x1f]*(?:\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})[^"\\\x00-\x1f]*)*(\\(?:u[0-9a-fA-F]{0,3})?)?$/u;

/** Undefined always means use the original full decoder, including its errors. */
export function tryScanMetadata(bytes, id, stat) {
  try {
    if (!Buffer.isBuffer(bytes) || bytes.length < 2 ||
        bytes[bytes.length - 2] !== 0x22 || bytes[bytes.length - 1] !== 0x7d) return;
    // The maximum supported ASCII header is shorter than this fixed window.
    const header = HEADER.exec(bytes.toString("latin1", 0, Math.min(192, bytes.length)));
    if (!header || header[1] !== id) return;
    const createdAt = Number(header[2]), expiresAt = Number(header[3]);
    if (!Number.isSafeInteger(createdAt) || createdAt < 0 ||
        !Number.isSafeInteger(expiresAt) || expiresAt <= createdAt) return;
    const end = bytes.length - 2;
    let at = header[0].length;
    if (at > end) return;
    if (!isUtf8(bytes)) return;
    while (at < end) {
      const stop = Math.min(at + SCAN_STRING_CHUNK_BYTES, end);
      const chunk = bytes.toString("latin1", at, stop);
      const match = STRING_CHUNK.exec(chunk);
      // '$' can also match before a final LF/CR; require every chunk byte.
      if (!match || match[0].length !== chunk.length) return;
      const carry = match[1]?.length ?? 0;
      if (stop === end) {
        if (carry !== 0) return;
        at = stop;
      } else {
        at = stop - carry;
      }
    }
    // Keep descriptor-size accounting, even when it differs from buffer length.
    return {id, createdAt, expiresAt, bytes: stat.size, stat};
  } catch {
    // An unsupported representation or fast-path failure is never admission.
    // The caller runs the original decoder outside this catch.
    return undefined;
  }
}
