import { getProfiles } from "../core/index.js";
import { boundedStructuralView } from "./structural-async.js";
import type { TerminalReport } from "./foreground-terminal.js";

/** The promoted Docker family owns its refusal path, regardless of tokenizer availability. */
export function dockerPsTerminalReport(argv: readonly string[]): TerminalReport | undefined {
  if (!getProfiles().some(profile => profile.id === "docker-ps" && profile.match(argv))) return;
  const command = argv.join(" ");
  return {
    // This streaming check only bounds buffering. The profile owns the complete grammar.
    knownLine(line) {
      return /^[\x20-\x7e]*$/u.test(line) &&
        (/^CONTAINER ID {2,}IMAGE {2,}COMMAND {2,}CREATED {2,}STATUS {2,}PORTS {2,}NAMES *$/u.test(line) ||
          /^[0-9a-f]{12} {2,}/u.test(line));
    },
    reduce: () => undefined,
    reduceAsync: (output, signal) => boundedStructuralView(command, output, signal),
  };
}
