// Product-candidate seam. The existing conservative profile API stays unchanged.
// The pinned token counter is supplied by the qualification harness; no public route
// or dependency is activated until native, model-utility and release qualification.
import type { Observation } from "../../core/types.js";
import { tokenizeCommand } from "../../core/command.js";
import { renderReduction } from "../../core/structured-render.js";
import { dockerPsProfile } from "../docker-ps.js";
import { turboProfile } from "../turbo.js";
import { encodeStructuralDocker } from "./docker-encode.js";
import { encodeStructuralTurbo } from "./turbo-encode.js";
import { decodeStructuralDocker } from "./docker-decode.js";
import { decodeStructuralTurbo } from "./turbo-decode.js";
import { byteSize, MAX_BYTES, wellFormed } from "./work.js";

type Family = "docker-ps" | "turbo";
type Details = { profile?: Family; originalTokens?: number; viewTokens?: number };
export type StructuralSelection = { selected: string; admitted: false; reason: string } & Details |
  { selected: string; admitted: true; reason: "qualified-local-pilot"; profile: Family; originalTokens: number; viewTokens: number };

export function selectStructuralCandidate(observation: Observation, count: (text: string) => number): StructuralSelection {
  const raw = observation.output;
  const native = (reason: string, extra: Details = {}): StructuralSelection =>
    ({ selected: raw, admitted: false, reason, ...extra });
  if (typeof raw !== "string" || !wellFormed(raw) || byteSize(raw) > MAX_BYTES ||
    observation.source !== "shell" || observation.completeness !== "complete" ||
    observation.presentation !== "unknown" || observation.termination?.kind !== "exited" ||
    observation.termination.code !== 0 || typeof observation.command !== "string" ||
    observation.command.length > 2048) return native("observation");
  try {
    const argv = tokenizeCommand(observation.command);
    if (!argv) return native("command");
    const profile = dockerPsProfile.match(argv) ? dockerPsProfile : turboProfile.match(argv) ? turboProfile : undefined;
    if (!profile) return native("command");
    const family: Family = profile === dockerPsProfile ? "docker-ps" : "turbo";
    const reduction = profile.reduce(raw, observation);
    if (!reduction) return native("profile-grammar");
    const checked = renderReduction(raw, reduction);
    const proposal = family === "docker-ps" ? encodeStructuralDocker(raw, checked) : encodeStructuralTurbo(raw);
    if (proposal === undefined) return native("no-proposal", { profile: family });
    if (family === "docker-ps") {
      const inverse = decodeStructuralDocker(proposal);
      if (inverse.raw !== raw || inverse.tsv !== checked) return native("inverse");
    } else if (decodeStructuralTurbo(proposal).raw !== raw) return native("inverse");
    const originalTokens = count(raw), viewTokens = count(proposal);
    if (!Number.isSafeInteger(originalTokens) || originalTokens <= 0 ||
      !Number.isSafeInteger(viewTokens) || viewTokens <= 0) return native("token-accounting");
    if (BigInt(viewTokens) * 5n > BigInt(originalTokens) * 3n)
      return native("token-floor", { profile: family, originalTokens, viewTokens });
    return { selected: proposal, admitted: true, reason: "qualified-local-pilot", profile: family, originalTokens, viewTokens };
  } catch {
    return native("processing-error");
  }
}
