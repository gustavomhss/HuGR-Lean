import { once } from "node:events";
import { ghActionsTerminalReport } from "./gh-actions.js";

// The independent broker retains all original bytes and requires a complete
// smaller frame plus zero exit. Invalid input never produces a replacement.
const [, ...args] = process.argv.slice(2);
async function main(): Promise<void> {
  const report = ghActionsTerminalReport(args);
  if (!report) return;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const value of process.stdin) {
    const chunk = value as Buffer;
    size += chunk.length;
    if (size > 16 * 1024 * 1024) return;
    chunks.push(chunk);
  }
  const original = Buffer.concat(chunks);
  const decoded = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
  if (!Buffer.from(decoded).equals(original)) return;
  const view = await report.reduce(decoded);
  if (typeof view !== "string") return;
  const bytes = Buffer.from(view);
  if (!bytes.length || bytes.length > 16 * 1024 || bytes.length >= original.length) return;
  const header = Buffer.alloc(4);
  header.writeUInt32BE(bytes.length);
  if (!process.stdout.write(Buffer.concat([header, bytes]))) await once(process.stdout, "drain");
}
void main().catch(() => { process.exitCode = 1; });
