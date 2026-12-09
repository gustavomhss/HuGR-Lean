import { decodeStructuralDocument } from "../profiles/structural/document.js";
import { MAX_BYTES } from "../profiles/structural/work.js";

/** Read one complete, bounded document and verify before the first stdout byte. */
export async function recoverStructural(args: readonly string[]): Promise<void> {
  if (args.length !== 1 || args[0] !== "structural")
    throw new Error("Usage: hugr-lean recover structural < view.txt");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const value of process.stdin) {
    const chunk = value as Buffer;
    if (chunk.length > MAX_BYTES - size) throw new Error("Recovery document exceeds the input limit");
    chunks.push(chunk);
    size += chunk.length;
  }
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks, size));
  const original = decodeStructuralDocument(text);
  if (original === undefined) throw new Error("Incomplete, altered or unsupported recovery document");
  await new Promise<void>((resolve, reject) => {
    process.stdout.write(Buffer.from(original, "utf8"), error => error ? reject(error) : resolve());
  });
}
