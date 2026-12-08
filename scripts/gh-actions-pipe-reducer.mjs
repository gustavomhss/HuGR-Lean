// Test-only transport to the exact installed gh reducer and RawStore.
// No shell evaluation, no alternate parser, no package modification.
import { pathToFileURL } from "node:url";
import { once } from "node:events";
const [modulePath, ...args] = process.argv.slice(2);
const { ghActionsTerminalReport } = await import(pathToFileURL(modulePath).href);
const report = ghActionsTerminalReport(args);
if (!report) process.exit(0);
const chunks = [];
let size = 0;
for await (const chunk of process.stdin) {
  size += chunk.length;
  if (size > 16 * 1024 * 1024) process.exit(0);
  chunks.push(chunk);
}
const original = Buffer.concat(chunks);
let view;
try {
  const text = new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(original);
  if (Buffer.from(text).equals(original)) view = await report.reduce(text);
} catch {
  // No complete replacement frame authorizes omission.
}
if (typeof view === "string") {
  const bytes = Buffer.from(view);
  if (bytes.length > 0 && bytes.length <= 16 * 1024 && bytes.length < original.length) {
    const header = Buffer.alloc(4);
    header.writeUInt32BE(bytes.length);
    if (!process.stdout.write(Buffer.concat([header, bytes]))) await once(process.stdout, "drain");
  }
}
