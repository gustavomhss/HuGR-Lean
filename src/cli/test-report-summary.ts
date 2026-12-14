import { createHash } from "node:crypto";
import { tokenizeCommand } from "../core/command.js";
import { RawStore } from "../raw/index.js";
import type { TestReportFamily } from "../profiles/test-report-summary.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

// Existing document/verified-raw lifecycle from kubectl-nodes.ts at
// fc5f8ef87497d207f5458a29c9f3e93afc1b9744 (this MIT repository).
// Only the literal runner invocations archived in the third W03 cohort.
export function admitTestReportJson(argv: readonly string[]): TestReportFamily | "jest" | undefined {
  const jest = ["jest", "--runInBand", "--json", "--silent", "--config", "jest.config.cjs"];
  if (argv.length === jest.length && jest.every((arg, i) => argv[i] === arg)) return "jest";
  if (argv.length !== 5 || argv[2] !== "--reporter=json" || argv[3] !== "--config") return;
  if (argv[0] === "vitest" && argv[1] === "run" && argv[4] === "vitest.config.mjs") return "vitest";
  if (argv[0] === "playwright" && argv[1] === "test" && argv[4] === "playwright.config.cjs") return "playwright";
  return;
}

/** Select a report; process authority, stderr, status, cancellation and capture limits remain in the shared relay. */
export function testReportShellReport(command: string): TerminalDocumentReport | undefined {
  if (command.length > 4096) return;
  const argv = tokenizeCommand(command);
  if (!argv || command !== argv.join(" ")) return;
  const family = admitTestReportJson(argv);
  if (!family) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000, ...(family === "jest" ? { stderr: "inherit" as const } : {}) },
    async reduce(source) {
      try {
        const view = family === "jest"
          ? (await import("../profiles/jest-json-summary.js")).createJestJsonSummary(source)
          : (await import("../profiles/test-report-summary.js")).createTestReportSummary(source, family);
        if (!view) return;
        const bytes = Buffer.from(source, "utf8"), digest = createHash("sha256").update(bytes).digest("hex");
        const prefix = view.text + "# original " + bytes.length + " bytes SHA-256 " + digest +
          "\n[full output: hugr-lean recall ";
        if (Buffer.byteLength(prefix + "0".repeat(32) + "]\n", "utf8") >= bytes.length) return;
        const id = await new RawStore().putVerified(source);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const replacement = prefix + id + "]\n";
        if (Buffer.byteLength(replacement, "utf8") < bytes.length) return replacement;
      } catch {
        // A failed parser, save or verified readback keeps the independent relay's original bytes.
      }
    },
  };
}
