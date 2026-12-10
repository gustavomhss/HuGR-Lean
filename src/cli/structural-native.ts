// Native-only candidate: load an integrity-pinned local tokenizer on demand.
// No environment lookup, network, external process, harness or command rewrite.
// Missing candidate build assets preserve the previously qualified renderer.
import { tokenizeCommand } from "../core/command.js";
import { dockerPsProfile } from "../profiles/docker-ps.js";
import { turboProfile } from "../profiles/turbo.js";
import { selectStructuralDocument } from "../profiles/structural/document.js";
import { MAX_BYTES } from "../profiles/structural/work.js";

import { openTokenizer, type Tokenizer } from "./structural-tokenizer.js";
export { openTokenizer } from "./structural-tokenizer.js";

/** Called ONLY after a successful complete observation on an existing native route. */
export function nativeStructuralView(command: string, output: string): string | undefined {
  const bytes = Buffer.byteLength(output, "utf8");
  // Small reports don't justify cold tokenizer allocation. This is a refusal
  // optimization, never a token estimate or a relaxation of the 40% floor.
  if (bytes < 1024 || bytes > MAX_BYTES) return;
  const argv = tokenizeCommand(command);
  if (!argv || !(dockerPsProfile.match(argv) || turboProfile.match(argv))) return;
  let counter: Tokenizer | undefined;
  try {
    const doc = selectStructuralDocument({
      source: "shell", command, output, completeness: "complete", presentation: "unknown",
      termination: { kind: "exited", code: 0 },
    }, text => {
      counter ??= openTokenizer();
      return counter.encode(text, [], []).length;
    });
    return doc?.text;
  } catch {
    // Fail open at the caller's existing conservative/native boundary.
  }
  // This one-shot computation is terminated by the owning worker after delivery.
}
