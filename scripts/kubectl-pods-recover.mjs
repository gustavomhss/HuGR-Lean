#!/usr/bin/env node
// Repository research helper. No raw store, activation, or installed CLI claim.
import { tsImport } from "tsx/esm/api";

const { decodeKubectlPodsRecovery, kubectlPodsRecoveryLimit } = await tsImport(
  "../src/profiles/kubectl-pods-recovery-decode.ts", import.meta.url);

async function main() {
  if (process.argv.length !== 2) throw new Error("Usage: node scripts/kubectl-pods-recover.mjs < view.txt");
  let size = 0;
  const chunks = [];
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > kubectlPodsRecoveryLimit) throw new Error("Recovery document exceeds the input limit");
    chunks.push(chunk);
  }
  const document = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks));
  const original = decodeKubectlPodsRecovery(document);
  if (original === undefined) throw new Error("Incomplete, altered or unsupported recovery document");
  // Validation completes before the first original byte is written.
  await new Promise((resolve, reject) => process.stdout.write(Buffer.from(original, "utf8"), error => error ? reject(error) : resolve()));
}

main().catch(error => {
  process.stderr.write(`hugr-lean recovery: ${error instanceof Error ? error.message : "invalid input"}\n`);
  process.exitCode = 1;
});
