import { encodeKubectlJsonV2, decodeKubectlJsonV2 } from "./kubectl-pods-json-v2-codec.js";
import { buildKubectlPodsJsonV2Index } from "./kubectl-pods-json-v2-view.js";
import { safeJsonText } from "./kubectl-pods-json-model.js";
import type { KubectlPodsJsonPrototype } from "./kubectl-pods-json-view.js";

export { kubectlPodsJsonRecoveryLimit } from "./kubectl-pods-json-model.js";

function build(source: string): KubectlPodsJsonPrototype | undefined {
  const draft = buildKubectlPodsJsonV2Index(source);
  if (!draft) return;
  const encoded = encodeKubectlJsonV2(source, draft.requiredLiterals);
  if (!encoded) return;
  const index = buildKubectlPodsJsonV2Index(source, encoded.references);
  if (!index) return;
  const text = index.text + encoded.data;
  const inputBytes = Buffer.byteLength(source), outputBytes = Buffer.byteLength(text);
  if (!safeJsonText(text) || outputBytes >= inputBytes) return;
  return { text, pods: index.pods, groups: index.groups, evidence: index.evidence, shared: index.shared,
    inputBytes, outputBytes, selfContained: true, originalSha256: encoded.sha256 };
}

/** Validate the complete serialized view; never use an original file or receipt. */
export function decodeKubectlPodsJsonV2(document: string): string | undefined {
  if (!safeJsonText(document)) return;
  if (document.includes("\r")) {
    if (/\r(?!\n)|(?<!\r)\n/u.test(document)) return;
    document = document.replace(/\r\n/gu, "\n");
  }
  const original = decodeKubectlJsonV2(document);
  if (original === undefined || build(original)?.text !== document) return;
  return original;
}

/** Pure v2 feasibility prototype. No native interception or activation. */
export function prototypeKubectlPodsJsonV2(source: string): KubectlPodsJsonPrototype | undefined {
  const candidate = build(source);
  return candidate && decodeKubectlPodsJsonV2(candidate.text) === source ? candidate : undefined;
}
