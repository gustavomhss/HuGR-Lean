import { decodeKubectlPodsJsonV2, kubectlPodsJsonRecoveryLimit } from "../profiles/kubectl-pods-json-v2.js";

/** Receive the entire versioned view on stdin and publish only a verified original. */
export async function recoverKubectlPodsJsonV2(args: readonly string[]): Promise<void> {
  if (args.length !== 1 || args[0] !== "kubectl-pods-json-v2") {
    throw new Error("Usage: hugr-lean recover kubectl-pods-json-v2 < view.txt");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const value of process.stdin) {
    const chunk = value as Buffer;
    if (chunk.length > kubectlPodsJsonRecoveryLimit - size) throw new Error("Recovery document exceeds the input limit");
    chunks.push(chunk);
    size += chunk.length;
  }
  const document = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks, size));
  const original = decodeKubectlPodsJsonV2(document);
  if (original === undefined) throw new Error("Incomplete, altered or unsupported recovery document");
  await new Promise<void>((resolve, reject) => {
    process.stdout.write(Buffer.from(original, "utf8"), error => error ? reject(error) : resolve());
  });
}
