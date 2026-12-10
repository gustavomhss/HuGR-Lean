import { Socket } from "node:net";
import type { Writable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { filter } from "../core/index.js";
import { tokenizeCommand } from "../core/command.js";
import { filterBunSession, knownBunSessionLine, matchBunSession } from "../profiles/bun-session.js";
import { matchTurboCommand, turboLineGate, turboMaxLineLength } from "../profiles/turbo.js";
import { admitKubectlPodsJson, kubectlPodsJsonTerminalReport } from "./kubectl-native.js";
import { ghActionsShellReport } from "./gh-actions.js";
import { boundedStructuralView, structuralRouteEnabled } from "./structural-async.js";
import { dockerHybridCommand } from "./structural-docker-family.js";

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

function decode(chunks: readonly Buffer[], size: number): string {
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks, size));
}

function reduced(command: string, chunks: readonly Buffer[], size: number): string | undefined {
  try {
    const output = decode(chunks, size);
    const argv = tokenizeCommand(command);
    if (argv && admitKubectlPodsJson(argv)) return kubectlPodsJsonTerminalReport(argv)?.reduce(output);
    const result = filter({ source: "shell", command, output, termination: { kind: "exited", code: 0 },
      completeness: "complete", presentation: "unknown" });
    if ("replacement" in result) return result.replacement;
  } catch {
    // Invalid UTF-8 or a filtering failure leaves the original bytes intact.
  }
}

function liveReport(knownLine: (line: string) => boolean, maxLineLength = 4096) {
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let partial = "";
  return (chunk: Buffer): boolean => {
    try {
      const complete = (partial + decoder.decode(chunk, { stream: true })).split("\n");
      partial = complete.pop()!;
      return partial.length <= maxLineLength && complete.every(knownLine);
    } catch {
      return false;
    }
  };
}

async function relay(command: string) {
  const argv = tokenizeCommand(command);
  const turbo = argv && matchTurboCommand(argv);
  const kubectl = argv && admitKubectlPodsJson(argv);
  const document = ghActionsShellReport(command);
  const docker=!!dockerHybridCommand(command);
  const structural = structuralRouteEnabled(command);
  const bounded = !!document || structural;
  const abort = new AbortController();
  const captureLimit = document?.document?.maxBytes ?? limit;
  const cancelMarker = Symbol("document cancelled"), deadlineMarker = Symbol("document deadline");
  let cancelled = false, abandoned = false;
  let cancelDocument = () => {};
  const cancellation = new Promise<typeof cancelMarker>(resolve => {
    cancelDocument = () => { cancelled = true; abort.abort(); resolve(cancelMarker); };
  });
  if (bounded) {
    process.on("message", (message: unknown) => {
      if (message && typeof message === "object" && "cancel" in message && message.cancel === true) cancelDocument();
    });
    process.once("disconnect", cancelDocument);
  }
  const stdout = new Socket({ fd: 0, readable: true, writable: false });
  const stderr = turbo ? undefined : new Socket({ fd: 3, readable: true, writable: false });
  const status = new Promise<unknown>((resolve) => {
    process.once("message", (message: unknown) => {
      resolve(message && typeof message === "object" && "code" in message ? message.code : undefined);
    });
    process.once("disconnect", () => resolve(undefined));
  });
  const bun = argv && matchBunSession(argv);
  const liveOut = bun && liveReport(row => knownBunSessionLine(bun, "stdout", row));
  const liveErr = bun && liveReport(row => knownBunSessionLine(bun, "stderr", row));
  const knownTurboLine = turboLineGate();
  const liveTurbo = turbo && liveReport(row => knownTurboLine(row.replace(/\r$/u, "")), turboMaxLineLength);
  const immediateOut = bun === "test", immediateErr = bun === "install";
  let reportIdle: NodeJS.Timeout | undefined;
  let pendingStdout = Promise.resolve(), pendingStderr = Promise.resolve();
  let passthrough = false, bytes = 0, errBytes = 0;
  const buffered: Buffer[] = [], bufferedStderr: Buffer[] = [];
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
    if (!immediateOut) for (const chunk of buffered) await forward(stdout, process.stdout, chunk);
    buffered.length = 0;
  };
  const flushStderr = async () => {
    if (stderr && !immediateErr) for (const chunk of bufferedStderr) await forward(stderr, process.stderr, chunk);
    bufferedStderr.length = 0;
  };
  function enqueueStdout(operation: () => Promise<void>) {
    pendingStdout = pendingStdout.then(operation);
    return pendingStdout;
  }
  function enablePassthrough() {
    if (passthrough) return;
    passthrough = true;
    clearTimeout(reportIdle);
    if (bufferedStderr.length > 0) pendingStderr = flushStderr();
    return enqueueStdout(flush);
  }
  function inspectReportChunk(possible: boolean, holdsOutput: boolean, idleMs = 500): void {
    if (!possible) { enablePassthrough(); return; }
    if (!holdsOutput && reportIdle === undefined) return;
    // A command can be waiting for input after writing a prompt.
    // Only a progressing capture can defer the transformable stream.
    clearTimeout(reportIdle);
    reportIdle = setTimeout(enablePassthrough, idleMs);
    reportIdle.unref();
  }
  async function consumeStdout() {
    try {
      for await (const chunk of stdout as AsyncIterable<Buffer>) {
        if (!passthrough && bytes + errBytes + chunk.length <= captureLimit) {
          buffered.push(chunk);
          bytes += chunk.length;
          if (liveOut) inspectReportChunk(liveOut(chunk), !immediateOut);
          if (liveTurbo) inspectReportChunk(liveTurbo(chunk), true, chunk.at(-1) === 10 ? 5000 : 500);
          if (kubectl) inspectReportChunk(true, true);
          if (document) inspectReportChunk(true, true, document.document?.idleMs ?? 2000);
          if (immediateOut) await forward(stdout, process.stdout, chunk);
        } else {
          enablePassthrough();
          await enqueueStdout(() => forward(stdout, process.stdout, chunk));
        }
      }
    } catch {
      enablePassthrough();
    }
  }
  async function consumeStderr(input: Socket) {
    try {
      for await (const chunk of input as AsyncIterable<Buffer>) {
        if (bun && bun !== "build" && !passthrough && bytes + errBytes + chunk.length <= limit) {
          bufferedStderr.push(chunk);
          errBytes += chunk.length;
          if (liveErr) inspectReportChunk(liveErr(chunk), !immediateErr);
          if (immediateErr) await forward(input, process.stderr, chunk);
          continue;
        }
        const flushing = enablePassthrough();
        // Give captured stdout a chance to arrive first when its sink is reading.
        // An unresponsive stdout sink must never stop stderr.
        if (flushing) await Promise.race([flushing, sleep(25, undefined, { ref: false })]);
        await pendingStderr;
        await forward(input, process.stderr, chunk);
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
    await Promise.all([consumeStdout(), stderr && consumeStderr(stderr)]);
    clearTimeout(reportIdle);
    notify("drained");
    const code = await status;
    await passthroughOnFailure;
    await Promise.all([pendingStdout, pendingStderr]);
    if (!passthrough && bun && stderr) {
      let replacement: ReturnType<typeof filterBunSession>;
      try {
        replacement = filterBunSession(command, { stdout: decode(buffered, bytes),
          stderr: decode(bufferedStderr, errBytes) }, code, true);
      } catch {
        // Preserve original bytes on decode or reduction failure.
      }
      await Promise.all([
        replacement?.stdout === undefined ? flush() : forward(stdout, process.stdout, replacement.stdout),
        replacement?.stderr === undefined ? flushStderr() : forward(stderr, process.stderr, replacement.stderr),
      ]);
    } else if (!passthrough) {
      let replacement: string | undefined;
      if (code === 0 && document && !cancelled) {
        let timer: NodeJS.Timeout | undefined;
        try {
          const original = decode(buffered, bytes);
          if (Buffer.from(original, "utf8").equals(Buffer.concat(buffered, bytes))) {
            const deadline = new Promise<typeof deadlineMarker>(resolve => {
              timer = setTimeout(() => resolve(deadlineMarker), document.document?.replyMs ?? 2000);
            });
            const result = await Promise.race([Promise.resolve(document.reduce(original)), deadline, cancellation]);
            abandoned = result === deadlineMarker || result === cancelMarker;
            if (typeof result === "string" && !cancelled && Buffer.byteLength(result) < bytes) replacement = result;
          }
        } catch { /* Invalid encoding, storage or recovery failure retains native bytes. */ }
        finally { clearTimeout(timer); }
      } else if (code === 0 && structural && !cancelled) {
        try {
          const original = decode(buffered, bytes);
          if (Buffer.from(original, "utf8").equals(Buffer.concat(buffered, bytes))) {
            replacement = await boundedStructuralView(command, original, abort.signal);
            if (replacement === undefined && !cancelled && !docker) replacement = reduced(command, buffered, bytes);
          }
        } catch { /* Keep original bytes if the structural worker or decoder fails. */ }
      } else if (code === 0 && !bounded) replacement = reduced(command, buffered, bytes);
      if (cancelled || replacement === undefined) await flush();
      else await forward(stdout, process.stdout, replacement);
      // The producer has completed and both input streams reached EOF. After
      // acknowledged output writes, a cancelled structural worker or disconnected
      // controller must not keep this one-shot relay alive. As with a cancelled
      // document reducer, there is no later output to publish.
      if (structural && cancelled) abandoned = true;
    }
  } finally {
    clearTimeout(reportIdle);
    stdout.destroy();
    stderr?.destroy();
    if (process.connected) process.disconnect?.();
  }
  // An abandoned async save must not extend the completed native stream forever.
  // Output writes above are awaited; RawStore retains its dead-owner recovery.
  if (abandoned) process.exit(0);
}

if (process.send && process.argv[2] !== undefined) {
  try {
    await relay(process.argv[2]);
  } catch {
    // With a closed host pipe there is no reader to receive either representation.
    process.exitCode = 1;
  }
}
