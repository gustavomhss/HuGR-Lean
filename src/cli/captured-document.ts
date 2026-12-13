import type { TerminalDocumentReport } from "./foreground-terminal.js";
import { ghActionsShellReport } from "./gh-actions.js";
import { kubectlDeploymentsShellReport } from "./kubectl-deployments.js";
import { kubectlReplicaSetsShellReport } from "./kubectl-replicasets.js";
import { kubectlNodesShellReport } from "./kubectl-nodes.js";
import { testReportShellReport } from "./test-report-summary.js";
import { turboGroupedShellReport } from "./turbo-grouped-report.js";
import { iacEventShellReport } from "./iac-event-summary.js";

/** Report selection only; the existing captured-shell admission owns transport authority. */
export function capturedDocumentReport(command: string): TerminalDocumentReport | undefined {
  return ghActionsShellReport(command) ?? kubectlDeploymentsShellReport(command) ??
    kubectlReplicaSetsShellReport(command) ?? kubectlNodesShellReport(command) ??
    testReportShellReport(command) ?? iacEventShellReport(command) ?? turboGroupedShellReport(command);
}
