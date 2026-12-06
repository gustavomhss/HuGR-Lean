import { createHash } from "node:crypto";
import { prototypeKubectlPods, type KubectlPodsPrototype } from "./kubectl-pods.js";
import { decodeKubectlPodsRecovery, kubectlPodsRecoveryInstruction, kubectlPodsRecoveryPrefix } from "./kubectl-pods-recovery-decode.js";

export interface KubectlPodsRecoverablePrototype extends KubectlPodsPrototype {
  readonly selfContained: true;
  readonly originalSha256: string;
}

const identities = new Set(["Name", "Namespace", "Controlled By"]);

/**
 * Pure research wrapper: adds exact original gaps to the unchanged prototype.
 * No storage, process admission, activation, or stronger ownership claim.
 * The emitted document contains its real repository-script recovery instruction.
 */
export function prototypeKubectlPodsWithRecovery(source: string): KubectlPodsRecoverablePrototype | undefined {
  const candidate = prototypeKubectlPods(source);
  if (!candidate) return;
  const original = source.match(/[^\n]*\n/gu)!;
  const covered = new Set<number>();
  for (const field of candidate.evidence) {
    if (identities.has(field.field)) continue;
    const count = field.text.match(/\n/gu)?.length ?? 0;
    for (let offset = 0; offset < count; offset++) covered.add(field.line + offset);
  }
  const gaps = new Map<string, number[]>();
  for (const [index, line] of original.entries()) {
    if (covered.has(index + 1)) continue;
    const positions = gaps.get(line) ?? [];
    positions.push(index + 1); gaps.set(line, positions);
  }
  const originalSha256 = createHash("sha256").update(source).digest("hex");
  const chunks = [candidate.text, kubectlPodsRecoveryInstruction,
    `${kubectlPodsRecoveryPrefix}${original.length} ${candidate.inputBytes} ${originalSha256}\n`];
  for (const [line, positions] of gaps) chunks.push(`@ ${positions.join(" ")}\n`, line);
  const text = chunks.join(""), outputBytes = Buffer.byteLength(text, "utf8");
  if (outputBytes >= candidate.inputBytes || decodeKubectlPodsRecovery(text) !== source) return;
  return { ...candidate, text, outputBytes, selfContained: true, originalSha256 };
}
