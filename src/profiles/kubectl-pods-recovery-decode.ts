import { createHash } from "node:crypto";
import { prototypeKubectlPods } from "./kubectl-pods.js";

export const kubectlPodsRecoveryLimit = 1024 * 1024;
export const kubectlPodsRecoveryInstruction = "# Recover: node scripts/kubectl-pods-recover.mjs < view.txt\n";
export const kubectlPodsRecoveryPrefix = "# Recovery v1 ";

const reference = "P[1-9][0-9]*:[1-9][0-9]*(?:-[1-9][0-9]*)?";
const references = `${reference}(?: ${reference})*`;
const marker = new RegExp(`^@ (?:${references}|[a-z0-9][a-z0-9.-]*\\[${references}\\](?: [a-z0-9][a-z0-9.-]*\\[${references}\\])*)\\n$`, "u");
const metadata = /^# Recovery v1 ([1-9][0-9]*) ([1-9][0-9]*) ([a-f0-9]{64})\n$/u;
const gapMarker = /^@ ([1-9][0-9]*(?: [1-9][0-9]*)*)\n$/u;
const integers = (values: number[], maximum: number): boolean => values.every(value =>
  Number.isSafeInteger(value) && value > 0 && value <= maximum);
const rows = (value: string): string[] => value.match(/[^\n]*\n/gu) ?? [];

/**
 * Research codec v1. Reads only the self-contained document; never opens a raw
 * file or emits a partial result. The original byte digest does not authenticate
 * the producer or prove that native pod boundaries were unambiguous.
 *
 * V1 binds the complete visible prototype layout by rendering the reconstructed
 * original again. Any future layout change needs a new codec version or retained
 * v1 renderer; otherwise old documents fail closed instead of decoding silently.
 */
export function decodeKubectlPodsRecovery(document: string): string | undefined {
  if (document.length > kubectlPodsRecoveryLimit || !document.endsWith("\n") ||
      Buffer.byteLength(document, "utf8") > kubectlPodsRecoveryLimit ||
      /[\x00-\x09\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufffd\ufeff]|\r(?!\n)/u.test(document)) return;
  for (const char of document) if (char.length === 1 && /[\ud800-\udfff]/u.test(char)) return;
  const lines = rows(document), boundary = lines.indexOf(kubectlPodsRecoveryInstruction);
  if (boundary < 6 || lines.lastIndexOf(kubectlPodsRecoveryInstruction) !== boundary) return;
  const header = metadata.exec(lines[boundary + 1] ?? "");
  if (!header) return;
  const lineCount = Number(header[1]), byteCount = Number(header[2]);
  if (!integers([lineCount, byteCount], kubectlPodsRecoveryLimit) || lineCount > byteCount) return;
  const restored: (string | undefined)[] = new Array(lineCount);
  let assigned = 0, assignedBytes = 0;

  function assign(first: number, last: number, body: string[]): boolean {
    if (!integers([first, last], lineCount) || last - first + 1 !== body.length) return false;
    const bytes = body.reduce((size, line) => size + Buffer.byteLength(line, "utf8"), 0);
    if (assignedBytes + bytes > byteCount) return false;
    for (const [offset, line] of body.entries()) {
      const index = first - 1 + offset;
      if (restored[index] !== undefined) return false;
      restored[index] = line;
    }
    assigned += body.length; assignedBytes += bytes;
    return true;
  }

  // P numbers are group-local navigation. The original line numbers are global,
  // so repeated P1 labels in different groups cannot collide in reconstruction.
  for (let index = 0; index < boundary; index++) {
    const line = lines[index]!;
    if (!line.startsWith("@ ")) continue;
    if (!marker.test(line)) {
      // The fixed introduction explains the two reference forms; regeneration
      // below verifies those lines exactly along with every generated index row.
      if (index < 6) continue;
      return;
    }
    const references = [...line.matchAll(/P[1-9][0-9]*:([1-9][0-9]*)(?:-([1-9][0-9]*))?/gu)];
    const body: string[] = [];
    while (index + 1 < boundary && !/^[@#] /u.test(lines[index + 1]!)) body.push(lines[++index]!);
    if (!body.length) return;
    for (const reference of references) {
      if (!assign(Number(reference[1]), Number(reference[2] ?? reference[1]), body)) return;
    }
  }

  // Only missing original lines occur here: identities, section headers and
  // separators. Each literal line has a sorted list of its absolute positions.
  for (let index = boundary + 2; index < lines.length; index += 2) {
    const match = gapMarker.exec(lines[index]!), literal = lines[index + 1];
    if (!match || literal === undefined) return;
    const positions = match[1]!.split(" ").map(Number);
    if (!integers(positions, lineCount) || positions.some((position, at) => at > 0 && position <= positions[at - 1]!)) return;
    for (const position of positions) if (!assign(position, position, [literal])) return;
  }
  if (assigned !== lineCount || assignedBytes !== byteCount) return;
  const original = restored.join("");
  if (createHash("sha256").update(original).digest("hex") !== header[3]) return;
  const visible = lines.slice(0, boundary).join("");
  if (prototypeKubectlPods(original)?.text !== visible) return;
  return original;
}
