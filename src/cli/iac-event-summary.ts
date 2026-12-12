import { createHash } from "node:crypto";
import { tokenizeCommand } from "../core/command.js";
import { RawStore } from "../raw/index.js";
import type { IacEngine } from "../profiles/iac-event-summary.js";
import type { TerminalDocumentReport } from "./foreground-terminal.js";

const plan = ["plan", "-input=false", "-refresh=false", "-lock=false", "-json", "-out=change.plan"] as const;

/** Exact archived successful argv only; this selector never adds or rewrites a producer flag. */
export function admitIacPlanEvents(argv: readonly string[]): IacEngine | undefined {
  if (argv.length !== plan.length + 1 || !plan.every((arg, index) => argv[index + 1] === arg)) return;
  const engine = argv[0];
  return engine === "terraform" || engine === "tofu" ? engine : undefined;
}

/** Existing completed-success document boundary and verified default raw store. */
export function iacEventShellReport(command: string): TerminalDocumentReport | undefined {
  if (command.length > 4096) return;
  const argv = tokenizeCommand(command);
  if (!argv || command !== argv.join(" ")) return;
  const engine = admitIacPlanEvents(argv);
  if (!engine) return;
  return {
    document: { maxBytes: 1024 * 1024, idleMs: 2000, replyMs: 2000 },
    async reduce(source) {
      try {
        const { createIacEventSummary } = await import("../profiles/iac-event-summary.js");
        const summary = createIacEventSummary(source, engine);
        if (!summary) return;
        const bytes = Buffer.from(source, "utf8"), digest = createHash("sha256").update(bytes).digest("hex");
        const prefix = summary.text + "# original " + bytes.length + " bytes SHA-256 " + digest +
          "\n[full output: hugr-lean recall ";
        if (Buffer.byteLength(prefix + "0".repeat(32) + "]\n", "utf8") >= bytes.length) return;
        const id = await new RawStore().putVerified(source);
        if (!/^[a-f0-9]{32}$/u.test(id)) return;
        const replacement = prefix + id + "]\n";
        if (Buffer.byteLength(replacement, "utf8") < bytes.length) return replacement;
      } catch {
        // Refusal or failed persistence leaves the independent relay's original bytes.
      }
    },
  };
}
