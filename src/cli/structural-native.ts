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

const assets = [
  ["lite/tiktoken.cjs", 1033, "7fbe9fcd5d252b676bdd028fc0854b43a684957a49666cc576c24b9aee695cbe"],
  ["lite/tiktoken_bg.cjs", 13469, "9112b2ae11d7cedd23915bfbf234269f21596fcdd8b73f5b2756bc6a63f02616"],
  ["lite/tiktoken_bg.wasm", 1073364, "870fa4e0d8fe30a02b4703b2c4e24e7a8d99dcf6a1e8416c14b239f52a2eed55"],
  ["encoders/o200k_base.json", 2325457, "df53e1a5f146e33a1b144d12ad9d685ee1b54dbc8b0950791ed45c933b119dc1"],
] as const;
type Tokenizer = { encode(text: string, allowed: string[], disallowed: string[]): Uint32Array; free(): void };
type TokenizerModule = { Tiktoken: new (ranks: string, special: Record<string, number>, pattern: string) => Tokenizer };
type Ranks = { bpe_ranks: string; special_tokens: Record<string, number>; pat_str: string };

function openTokenizer(): Tokenizer {
  // Verify the four exact packaged files before loading any executable code.
  const root = new URL("./structural-tokenizer-assets/", import.meta.url);
  let ranks: Ranks | undefined;
  for (const [path, bytes, sha] of assets) {
    const url = new URL(path, root);
    const metadata = statSync(url);
    if (!metadata.isFile() || metadata.size !== bytes) throw new Error("structural tokenizer unavailable");
    const data = readFileSync(url);
    if (data.length !== bytes || createHash("sha256").update(data).digest("hex") !== sha)
      throw new Error("structural tokenizer identity mismatch");
    if (path === "encoders/o200k_base.json") ranks = JSON.parse(data.toString("utf8")) as Ranks;
  }
  if (!ranks || typeof ranks.bpe_ranks !== "string" || typeof ranks.pat_str !== "string" ||
      !ranks.special_tokens || typeof ranks.special_tokens !== "object") throw new Error("structural tokenizer ranks unavailable");
  // This is a fixed package-local CJS asset, not an optional external module lookup.
  const load = createRequire(import.meta.url);
  const { Tiktoken } = load("./structural-tokenizer-assets/lite/tiktoken.cjs") as TokenizerModule;
  return new Tiktoken(ranks.bpe_ranks, ranks.special_tokens, ranks.pat_str);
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
  } finally {
    try { counter?.free(); } catch { /* No resource-cleanup failure alters the native status. */ }
  }
}
