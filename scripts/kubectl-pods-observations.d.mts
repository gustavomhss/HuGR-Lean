interface ObservationField {
  namespace: string;
  pod: string;
  container: string | null;
  field: string;
  line: number;
  text: string;
}
export interface VisibleObservationInput {
  text: string;
  pods: { namespace: string; name: string; controller: string | null; ready: string; events: string;
    containers: { kind: string; name: string; ready: string }[] }[];
  groups: { id: string; namespace: string; controller: string | null; pods: string[] }[];
  evidence: ObservationField[];
  shared: { sources: ObservationField[] }[];
}
export function verifyVisibleObservations(source: string, view: VisibleObservationInput): {
  status: "verified";
  blocks: number;
  witnessOccurrences: number;
  identityEntries: number;
  sharedObservationLines: number;
  observationLines: number;
  scope: string;
  completeNativeReconstruction: false;
  arbitraryNativeOwnershipVerified: false;
};
