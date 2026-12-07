import { decodeKubectlPodsJson } from "./kubectl-pods-json-recovery.js";
import { buildKubectlPodsJson, type KubectlPodsJsonPrototype } from "./kubectl-pods-json-view.js";

export type { KubectlPodsJsonPrototype, KubectlPodJsonShared } from "./kubectl-pods-json-view.js";
export type { KubectlPodJsonEvidence } from "./kubectl-pods-json-model.js";

/** Pure research prototype. Native command routing remains independently gated. */
export function prototypeKubectlPodsJson(source: string): KubectlPodsJsonPrototype | undefined {
  const result = buildKubectlPodsJson(source);
  return result && decodeKubectlPodsJson(result.text) === source ? result : undefined;
}
