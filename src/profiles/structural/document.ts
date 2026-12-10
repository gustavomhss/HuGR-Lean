// Versioned, self-contained structural display. The digest detects corruption,
// not authenticity. No external storage, native execution or tokenization here.
import { createHash } from "node:crypto";
import type { Observation } from "../../core/types.js";
import { selectStructuralCandidate } from "./admission.js";
import { decodeStructuralDocker } from "./docker-decode.js";
import { decodeStructuralTurbo } from "./turbo-decode.js";
import { byteSize, MAX_BYTES, wellFormed } from "./work.js";

const header = /^HuGR-Lean structural v1 (docker-ps|turbo) sha256=([a-f0-9]{64})\n/u;
const instruction = "Recover: hugr-lean recover structural < view.txt\n";
const digest = (value: string): string => createHash("sha256").update(value, "utf8").digest("hex");

export function decodeStructuralDocument(document: string): string | undefined {
  try {
    if (typeof document !== "string" || !wellFormed(document) || byteSize(document) > MAX_BYTES) return;
    const match = header.exec(document);
    if (!match || !document.startsWith(instruction, match[0].length)) return;
    const body = document.slice(match[0].length + instruction.length);
    const original = match[1] === "docker-ps" ? decodeStructuralDocker(body).raw : decodeStructuralTurbo(body).raw;
    if (digest(original) === match[2]) return original;
  } catch {
    // A malformed, incomplete or altered view never yields partial output.
  }
}

export type StructuralDocument = {
  text: string;
  profile: "docker-ps" | "turbo";
  originalTokens: number;
  viewTokens: number;
};

/** Admit only the entire user-visible document, including its recovery syntax. */
export function selectStructuralDocument(observation: Observation, count: (text: string) => number): StructuralDocument | undefined {
  try {
    const candidate = selectStructuralCandidate(observation, count);
    if (!candidate.admitted) return;
    const raw = observation.output;
    const text = "HuGR-Lean structural v1 " + candidate.profile + " sha256=" + digest(raw) + "\n" + instruction + candidate.selected;
    if (byteSize(text) >= byteSize(raw) || byteSize(text) > MAX_BYTES || decodeStructuralDocument(text) !== raw) return;
    const viewTokens = count(text);
    if (!Number.isSafeInteger(viewTokens) || viewTokens <= 0 ||
      BigInt(viewTokens) * 5n > BigInt(candidate.originalTokens) * 3n) return;
    return { text, profile: candidate.profile, originalTokens: candidate.originalTokens, viewTokens };
  } catch {
    // A token counter or integrity failure is never permission to substitute.
  }
}
