import { Socket } from "node:net";
import type { Writable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { filter } from "../core/index.js";

const limit = 4 * 1024 * 1024;

function notify(message: "ready" | "drained") {
  // The IPC socket can break before Node delivers its disconnect event.
  if (process.connected) process.send?.(message, () => {});
}

function write(output: Writable, chunk: Buffer | string): Promise<void> {
  return new Promise((resolve, reject) => {
    output.write(chunk, (error) => error ? reject(error) : resolve());
  });
}

function reduced(command: string, chunks: readonly Buffer[], size: number): string | undefined {
  try {
    const output = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
      .decode(Buffer.concat(chunks, size));
    const result = filter({ source: "shell", command, output, termination: { kind: "exited", code: 0 },
      completeness: "complete", presentation: "unknown" });
    if ("replacement" in result) return result.replacement;
  } catch {
    // Invalid UTF-8 or a filtering failure leaves the original bytes intact.
  }
}

async function relay(command: string, captureOnly: boolean) {
  const stdout = new Socket({ fd: 0, readable: true, writable: false });
  const stderr = new Socket({ fd: 3, readable: true, writable: false });
  const status = new Promise<unknown>((resolve) => {
    process.once("message", (message: unknown) => {
      resolve(message && typeof message === "object" && "code" in message ? message.code : undefined);
    });
    process.once("disconnect", () => resolve(undefined));
  });
  let pendingStdout = Promise.resolve();
  let passthrough = captureOnly, bytes = 0;
  const buffered: Buffer[] = [];
  const unavailable = new Set<Socket>();
  async function forward(input: Socket, output: Writable, chunk: string | Buffer) {
    if (unavailable.has(input)) return;
    try { await write(output, chunk); }
    catch {
      unavailable.add(input);
      input.destroy();
    }
  }
  const flush = async () => {
    for (const chunk of buffered) await forward(stdout, process.stdout, chunk);
    buffered.length = 0;
  };
  function enqueueStdout(operation: () => Promise<void>) {
    pendingStdout = pendingStdout.then(operation);
    return pendingStdout;
  }
  function enablePassthrough() {
    if (passthrough) return;
    passthrough = true;
    return enqueueStdout(flush);
  }
  async function consumeStdout() {
    try {
      for await (const chunk of stdout as AsyncIterable<Buffer>) {
        if (!passthrough && bytes + chunk.length <= limit) {
          buffered.push(chunk);
          bytes += chunk.length;
        } else {
          enablePassthrough();
          await enqueueStdout(() => forward(stdout, process.stdout, chunk));
        }
      }
    } catch {
      enablePassthrough();
    }
  }
  async function consumeStderr() {
    try {
      for await (const chunk of stderr as AsyncIterable<Buffer>) {
        const flushing = enablePassthrough();
        // Give captured stdout a chance to arrive first when its sink is reading.
        // An unresponsive stdout sink must never stop stderr.
        if (flushing) await Promise.race([flushing, sleep(25, undefined, { ref: false })]);
        await forward(stderr, process.stderr, chunk);
      }
    } catch {
      enablePassthrough();
    }
  }
  // The write callbacks handle downstream failures, including a host closing its pipes.
  process.stdout.on("error", () => {});
  process.stderr.on("error", () => {});
  notify("ready");
  const passthroughOnFailure = status.then((code) => { if (code !== 0) enablePassthrough(); });
  try {
    await Promise.all([consumeStdout(), consumeStderr()]);
    notify("drained");
    const code = await status;
    await passthroughOnFailure;
    await pendingStdout;
    if (!passthrough) {
      const replacement = code === 0 ? reduced(command, buffered, bytes) : undefined;
      if (replacement === undefined) await flush();
      else await forward(stdout, process.stdout, replacement);
    }
  } finally {
    stdout.destroy();
    stderr.destroy();
    if (process.connected) process.disconnect?.();
  }
}

if (process.send && process.argv[2] !== undefined) {
  try {
    await relay(process.argv[2], process.argv[3] === "--capture");
  } catch {
    // With a closed host pipe there is no reader to receive either representation.
    process.exitCode = 1;
  }
}
