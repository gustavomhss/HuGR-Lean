import type { verifyVisibleObservations } from "./kubectl-pods-observations.mjs";

interface FileRecord { path: string; sha256: string; bytes: number }
export interface K3InputVerification {
  schema: "hugr-lean/kubectl-k3-input-verification/1";
  status: "verified";
  caseId: string;
  candidateSha: string;
  runtimeCommit: string;
  runtimeWorkingTreeDirty: boolean;
  input: FileRecord;
  view: FileRecord;
  truth: FileRecord;
  recall: FileRecord;
  warnings: FileRecord;
  warningsReceipt: FileRecord;
  warningsStderr: FileRecord | null;
  hint: { relativePath: string; sha256: string; bytes: number };
  metrics: FileRecord;
  sourceMatching: { status: "verified"; sources: Record<string, {
    metricSha256: string; candidateSha256: string; runtimeSha256: string;
  }> };
  visibleVerification: ReturnType<typeof verifyVisibleObservations>;
  scope: string;
}
export function verifyK3Input(captureRoot: string, viewRoot: string, caseId: string,
  expectedCandidateSha: string): K3InputVerification;
