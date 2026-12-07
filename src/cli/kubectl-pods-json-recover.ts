import { decodeKubectlPodsJson, kubectlPodsJsonRecoveryLimit } from "../profiles/kubectl-pods-json-recovery.js";

/** Read a self-contained view from stdin; never consult a captured-output file or RawStore. */
export async function recoverKubectlPodsJson(args: readonly string[]): Promise<void> {
  if (args.length !== 1 || args[0] !== "kubectl-pods-json") {
    throw new Error("Usage: hugr-lean recover kubectl-pods-json < view.txt");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const value of process.stdin) {
    const chunk = value as Buffer;
    if (chunk.length > kubectlPodsJsonRecoveryLimit - size) {
      throw new Error("Recovery document exceeds the input limit");
    }
    chunks.push(chunk);
    size += chunk.length;
  }
  const document = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks, size));
  const original = decodeKubectlPodsJson(document);
  if (original === undefined) throw new Error("Incomplete, altered or unsupported recovery document");
  // No original bytes reach stdout until the complete document has been validated.
  await new Promise<void>((resolve, reject) => {
    process.stdout.write(Buffer.from(original, "utf8"), error => error ? reject(error) : resolve());
  });
}
