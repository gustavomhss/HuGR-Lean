import { getProfiles } from "../core/index.js";
import { boundedStructuralView } from "./structural-async.js";
import type { TerminalReport } from "./foreground-terminal.js";

/** Existing qualified foreground boundary. Every Docker refusal is native. */
export function dockerPsTerminalReport(argv: readonly string[]): TerminalReport | undefined {
  if (!getProfiles().some(profile => profile.id === "docker-ps" && profile.match(argv))) return;
  const command = argv.join(" ");
  return {
    knownLine(line) {
      return /^[\x20-\x7e]*$/u.test(line) &&
        (/^CONTAINER ID {2,}IMAGE {2,}COMMAND {2,}CREATED {2,}STATUS {2,}PORTS {2,}NAMES *$/u.test(line) ||
          /^[0-9a-f]{12} {2,}/u.test(line));
    },
    // No historical TSV fallback at the promoted native boundary.
    reduce:()=>undefined,
    async reduceAsync(output,signal) {
      return boundedStructuralView(command,output,signal);
    },
  };
}
