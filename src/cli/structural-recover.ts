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
  let original = decodeStructuralDocument(text);
  // A portable v1 document still needs no local store. Bound Docker views
  // require both the independent inverse and the matching private record.
  if (original === undefined) {
    const { recoverBoundDocker, defaultBoundDockerDirectory } = await import("./structural-bound-docker.js");
    original = await recoverBoundDocker(text, defaultBoundDockerDirectory());
  }
  if (original === undefined) throw new Error("Incomplete, altered, unavailable or unsupported recovery document");
  await new Promise<void>((resolve, reject) => {
    process.stdout.write(Buffer.from(original, "utf8"), error => error ? reject(error) : resolve());
  });
}
