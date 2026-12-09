import { filter, getProfiles } from "../core/index.js";
import { boundedStructuralView, structuralRouteEnabled } from "./structural-async.js";
import type { TerminalReport } from "./foreground-terminal.js";

/** The foreground route changes output only after the shared profile validates every cell. */
export function dockerPsTerminalReport(argv: readonly string[]): TerminalReport | undefined {
  if (!getProfiles().some(profile => profile.id === "docker-ps" && profile.match(argv))) return;
  const command = argv.join(" ");
  const conservative = (output: string): string | undefined => {
    const result = filter({ source: "shell", command, output, termination: { kind: "exited", code: 0 },
      completeness: "complete", presentation: "unknown" });
    return result.status === "reduced" && result.profile === "docker-ps" ? result.replacement : undefined;
  };
  return {
    // This streaming check only bounds buffering. The profile owns the complete grammar.
    knownLine(line) {
      return /^[\x20-\x7e]*$/u.test(line) &&
        (/^CONTAINER ID {2,}IMAGE {2,}COMMAND {2,}CREATED {2,}STATUS {2,}PORTS {2,}NAMES *$/u.test(line) ||
          /^[0-9a-f]{12} {2,}/u.test(line));
    },
    reduce: conservative,
    ...(structuralRouteEnabled(command) ? { async reduceAsync(output: string, signal: AbortSignal) {
      const view = await boundedStructuralView(command, output, signal);
      if (!signal.aborted) return view ?? conservative(output);
    } } : {}),
  };
}
