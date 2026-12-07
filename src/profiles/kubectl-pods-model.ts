import type { Span } from "../core/types.js";

export type PodTruth = "True" | "False" | "Unknown";
export type ContainerKind = "Containers" | "Init Containers";

/** Every dynamic value remains tied to its original, unmodified UTF-16 range. */
export interface PodEvidence {
  pod: string;
  namespace: string;
  container: string | null;
  field: string;
  span: Span;
  line: number;
  text: string;
}

export interface PodContainer {
  name: string;
  kind: ContainerKind;
  ready: PodTruth;
}

export interface PodSummary {
  name: string;
  namespace: string;
  controller: string | null;
  ready: PodTruth;
  events: "present" | "none" | "unavailable";
  containers: PodContainer[];
}

export interface ParsedPod extends PodSummary {
  span: Span;
  labels: string;
  fields: PodEvidence[];
}

export interface PodGroup {
  id: string;
  namespace: string;
  controller: string | null;
  pods: string[];
}

export interface SharedPodField {
  group: string;
  field: string;
  container: string | null;
  text: string;
  sources: PodEvidence[];
}

/** Research output only: no registration, interception, receipt or raw-store I/O. */
export interface KubectlPodsPrototype {
  text: string;
  pods: PodSummary[];
  groups: PodGroup[];
  evidence: PodEvidence[];
  shared: SharedPodField[];
  inputBytes: number;
  outputBytes: number;
}
