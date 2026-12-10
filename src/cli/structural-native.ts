// Native-only candidate: load an integrity-pinned local tokenizer on demand.
// No environment lookup, network, external process, harness or command rewrite.
// Missing candidate build assets preserve the previously qualified renderer.
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tokenizeCommand } from "../core/command.js";
import { dockerPsProfile } from "../profiles/docker-ps.js";
import { turboProfile } from "../profiles/turbo.js";
import { selectStructuralDocument } from "../profiles/structural/document.js";
import { MAX_BYTES } from "../profiles/structural/work.js";

const tokenizerBytes = 2334713;
const tokenizerSha256 = "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff";
type Tokenizer = { encode(text: string, allowed: string[], disallowed: string[]): number[] };
type TokenizerModule = { open(): Tokenizer };

export function openTokenizer(): Tokenizer {
  const url = new URL("./structural-tokenizer-assets/tokenizer.cjs", import.meta.url);
  const metadata = statSync(url);
  if (!metadata.isFile() || metadata.size !== tokenizerBytes) throw new Error("structural tokenizer unavailable");
  const data = readFileSync(url);
  if (data.length !== tokenizerBytes || createHash("sha256").update(data).digest("hex") !== tokenizerSha256)
    throw new Error("structural tokenizer identity mismatch");
  const load = createRequire(import.meta.url);
  const { open } = load("./structural-tokenizer-assets/tokenizer.cjs") as TokenizerModule;
  return open();
}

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
