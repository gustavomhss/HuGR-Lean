// Integrity-pinned shared tokenizer loader. Keep this leaf independent of
// the historical Docker/Turbo document encoders and capture machinery.
// A one-shot reducer needs no other profile or runtime graph to open it.
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";

const tokenizerBytes = 2334713;
const tokenizerSha256 = "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff";
export type Tokenizer = { encode(text: string, allowed: string[], disallowed: string[]): number[] };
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

