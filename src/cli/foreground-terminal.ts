import { RawStore } from "../raw/index.js";
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, fstatSync } from "node:fs";
import { constants as osConstants } from "node:os";
import { createInterface } from "node:readline";
import type { Duplex } from "node:stream";
import { isatty } from "node:tty";
import { documentTerminalProgram } from "./foreground-document-child.js";
import { outputTerminalProgram } from "./foreground-terminal-child.js";

type Exit = { code: number | null; signal: NodeJS.Signals | null; abandonPendingReduction?: true };
export type TerminalReport = {
  knownLine(line: string): boolean;
  reduce(output: string): string | undefined;
  holdCompleteLines?: boolean;
  holdPartialLine?(line: string): boolean;
  forwardLine?(line: string): boolean;
  forwardTail?(partial: string): boolean;
  env?: NodeJS.ProcessEnv | undefined;
};
export type TerminalDocumentReport = Omit<TerminalReport, "knownLine" | "reduce"> & {
  knownLine?: never;
  /** The report verifies a stored original or a self-contained inverse itself. */
  verifiedRecovery?: true;
  reduce(output: string): string | undefined | Promise<string | undefined>;
  document?: { maxBytes: number; idleMs: number; replyMs: number; stderr?: "inherit" };
};
type ForegroundReport = TerminalReport | TerminalDocumentReport;
const broker = "/usr/bin/ruby";
const limit = 4 * 1024 * 1024;
const forwarded = ["SIGHUP", "SIGINT", "SIGQUIT", "SIGTERM"] as const;
const present = (value: string | undefined) => value === undefined ? "" : "=" + value;
const observedExit = (exit: Exit, afterNativeExit: NodeJS.Signals | undefined): Exit =>
  afterNativeExit && (exit.code === null || exit.code === 0) && !exit.signal ? { code: null, signal: afterNativeExit } : exit;

function foreground(document: boolean): boolean {
  if (![0, 1, 2].every(isatty)) return false;
  try {
    accessSync(broker, constants.X_OK);
    const [input, ...outputs] = [0, 1, 2].map(fd => fstatSync(fd, { bigint: true }));
    if (!outputs.every(fd => fd.dev === input!.dev && fd.ino === input!.ino && fd.rdev === input!.rdev)) return false;
    const groups = spawnSync("/bin/ps", ["-o", document ? "pgid=,tpgid=,stat=" : "pgid=,tpgid=", "-p", String(process.pid)], { encoding: "utf8" });
    const [processGroup, terminalGroup, state] = groups.stdout?.trim().split(/\s+/u) ?? [];
    // A session leader's death can close the controlling terminal itself.
    return groups.status === 0 && !!processGroup && processGroup !== "0" && processGroup === terminalGroup &&
      (!document || !!state && !state.includes("s"));
  } catch {
    return false;
  }
}

function relayOutput(report: TerminalReport) {
  const chunks: Buffer[] = [];
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let tail = "", size = 0, passthrough = false, timer: NodeJS.Timeout | undefined;
  let forwarding = !!report.forwardLine, forwarded = 0, publishedTail = 0;
  let writes = Promise.resolve();
  function write(value: Buffer | string) {
    writes = writes.then(() => new Promise<void>(resolve => {
      process.stdout.write(value, () => resolve());
    }));
    return writes;
  }
  function forward(value: string) {
    const bytes = Buffer.from(value);
    forwarded += bytes.length;
    write(bytes);
  }
  function flush() {
    if (passthrough) return writes;
    clearTimeout(timer);
    passthrough = true;
    let skip = forwarded;
    for (const chunk of chunks) {
      if (skip < chunk.length) write(chunk.subarray(skip));
      skip = Math.max(0, skip - chunk.length);
    }
    chunks.length = 0;
    return writes;
  }
  return {
    async take(chunk: Buffer) {
      if (passthrough || size + chunk.length > limit) {
        flush();
        await write(chunk);
        return;
      }
      size += chunk.length;
      chunks.push(chunk);
      try {
        const rows = (tail + decoder.decode(chunk, { stream: true })).split("\n");
        tail = rows.pop()!;
        const logical = (row: string) => row.replace(/\r$/u, "");
        if (tail.length > 4096 || rows.some(row => !report.knownLine(logical(row)))) {
          await flush();
          return;
        }
        let skip = publishedTail;
        if (rows.length) publishedTail = 0;
        for (const row of rows) {
          if (!forwarding || !report.forwardLine?.(logical(row))) {
            forwarding = false;
            break;
          }
          forward(row.slice(skip) + "\n");
          skip = 0;
        }
        if (forwarding && tail.length > publishedTail && report.forwardTail?.(tail)) {
          // Keep the full partial row for shape checks after the next read.
          forward(tail.slice(publishedTail));
          publishedTail = tail.length;
        }
      } catch {
        await flush();
        return;
      }
      const editing = !!report.forwardLine && !forwarding;
      if (!editing || !timer) {
        clearTimeout(timer);
        timer = undefined;
        const partial = tail.length > publishedTail && !report.holdPartialLine?.(tail);
        const idleMs = editing || partial ? 500 : report.holdCompleteLines ? undefined : 500;
        if (idleMs !== undefined) {
          timer = setTimeout(flush, idleMs);
          timer.unref();
        }
      }
    },
    async finish(result: Exit, complete: boolean) {
      clearTimeout(timer);
      if (!passthrough && result.code === 0 && complete) {
        let filtered: string | undefined;
        try {
          const original = Buffer.concat(chunks, size);
          const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
          const candidate = report.reduce(text);
          if (candidate !== undefined && Buffer.byteLength(candidate) < original.length) {
            await new RawStore().putVerified(text);
            filtered = candidate;
          }
          if (filtered !== undefined && forwarded) {
            const bytes = Buffer.from(filtered);
            if (bytes.subarray(0, forwarded).equals(original.subarray(0, forwarded))) {
              chunks.length = 0;
              await write(bytes.subarray(forwarded));
              return;
            }
            filtered = undefined;
          }
        } catch {
          // An invalid report goes to the same terminal in its original encoding.
        }
        if (filtered !== undefined) { chunks.length = 0; await write(filtered); return; }
      }
      await flush();
    },
    flush,
  };
}

async function replyToDocument(reply: Duplex, chunks: readonly Buffer[], report: TerminalDocumentReport,
  nativeCompletion: Promise<boolean>, complete: () => boolean, replyMs: number, interrupted: AbortSignal): Promise<boolean> {
  let frame: Buffer | undefined;
  const deadline = Symbol("document reply deadline");
  let abandoned = false;
  let timer: NodeJS.Timeout | undefined;
  let cancel: (() => void) | undefined;
  if (complete() && chunks.length > 0) {
    try {
      const expired = new Promise<typeof deadline>(resolve => { timer = setTimeout(() => resolve(deadline), Math.max(1, replyMs - 1000)).unref(); });
      const cancelled = new Promise<undefined>(resolve => {
        cancel = () => resolve(undefined);
        interrupted.addEventListener("abort", cancel, { once: true });
        if (interrupted.aborted) cancel();
      });
      // stdout EOF and fd3 callbacks are independent. Establish native success
      // before entering readback; acknowledgement and reduction share one budget.
      const acknowledged = await Promise.race([nativeCompletion, expired, cancelled]);
      if (acknowledged === true && complete()) {
        const original = Buffer.concat(chunks);
        const decoded = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
        if (!Buffer.from(decoded, "utf8").equals(original)) { reply.end(); return false; }
        const reduce = async () => {
          const candidate = await report.reduce(decoded);
          if (candidate && !report.verifiedRecovery && Buffer.byteLength(candidate) < original.length) {
            await new RawStore().putVerified(decoded);
          }
          return candidate;
        };
        const view = await Promise.race([reduce(), expired, cancelled]);
        abandoned = view === deadline;
        const bytes = view === undefined || view === deadline ? undefined : Buffer.from(view);
        if (bytes?.length && bytes.length < original.length) {
          const header = Buffer.alloc(4);
          header.writeUInt32BE(bytes.length);
          frame = Buffer.concat([header, bytes]);
        }
      }
    } catch {
      // No complete reply means the independent broker prints the original.
    } finally {
      clearTimeout(timer);
      if (cancel) interrupted.removeEventListener("abort", cancel);
    }
  }
  if (!reply.destroyed) reply.end(complete() ? frame : undefined);
  return abandoned;
}

export async function runForegroundTerminal(executable: string, args: string[], report: ForegroundReport): Promise<Exit | undefined> {
  if (!foreground(report.knownLine === undefined)) return;
  const { rows, columns } = process.stdout;
  if (!rows || !columns) return;
  const terminal = report.knownLine === undefined ? undefined : relayOutput(report);
  const bounds = report.knownLine === undefined ? report.document : undefined;
  const maxBytes = bounds?.maxBytes ?? limit, idleMs = bounds?.idleMs ?? 500, replyMs = bounds?.replyMs ?? 2000;
  if (![maxBytes, idleMs, replyMs].every(Number.isSafeInteger) || maxBytes <= 0 || maxBytes > 16 * 1024 * 1024 ||
      idleMs < 100 || idleMs > 5000 || replyMs < 1000 || replyMs > 15000) return;
  const program = terminal ? outputTerminalProgram :
    `LEAN_DOCUMENT_LIMIT = ${maxBytes}\nLEAN_DOCUMENT_IDLE = ${idleMs / 1000}\nLEAN_DOCUMENT_REPLY = ${replyMs / 1000}\n` +
    documentTerminalProgram + outputTerminalProgram;
  const chunks: Buffer[] = [];
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(broker, ["--disable=gems", "-e", program, "--",
      String(rows), String(columns), terminal ? "lines" : "document", executable, present(process.env.RUBYOPT), present(process.env.RUBYLIB), ...args], {
      env: { ...process.env, ...report.env, RUBYOPT: undefined, RUBYLIB: undefined },
      stdio: ["inherit", "pipe", "ignore", "pipe", 1, ...(terminal ? [] : ["pipe" as const])],
    });
  } catch {
    return;
  }
  let result: Exit | undefined, began = false, pending: NodeJS.Signals | undefined, drained = true, abandoned = false;
  let nativeExited = false, afterNativeExit: NodeJS.Signals | undefined;
  let acknowledgeNativeExit: (success: boolean) => void = () => {};
  const nativeCompletion = new Promise<boolean>(resolve => { acknowledgeNativeExit = resolve; });
  let controlOpen = true;
  const interrupted = new AbortController();
  let handedOff: (() => void) | undefined;
  const lateOutput = new Promise<void>(resolve => { handedOff = resolve; });
  const control = child.stdio[3] as Duplex;
  const reply = (child.stdio as readonly unknown[])[5] as Duplex | undefined;
  reply?.on("error", () => {});
  const messages = createInterface({ input: control });
  const lostControl = () => { controlOpen = false; acknowledgeNativeExit(false); };
  control.on("error", lostControl);
  control.on("close", lostControl);
  messages.on("close", lostControl);
  // readline re-emits input errors on its own Interface. The broker can close
  // this channel while an interrupt cancels readback; retain the native result.
  messages.on("error", () => { drained = false; lostControl(); });
  const resize = () => {
    const { rows, columns } = process.stdout;
    if (began && !control.destroyed && rows && columns) control.write(rows + " " + columns + "\n");
  };
  const signals = Object.entries(osConstants.signals);
  messages.on("line", (line: string) => {
    if (line === "ready" && !began) {
      if (pending) { control.end(); return; }
      began = true;
      clearTimeout(startDeadline);
      control.write("start\n");
      resize();
      return;
    }
    const exit = /^(exited|done|late) (-|[0-9]{1,3}) (-|[0-9]{1,3})$/u.exec(line);
    if (!exit) return;
    const signal = signals.find(([name, number]) => number === Number(exit[3]) && name.startsWith("SIG"))?.[0];
    let observed: Exit | undefined;
    if (exit[2] === "-" && signal) observed = { code: null, signal: signal as NodeJS.Signals };
    else if (exit[2] !== "-" && exit[3] === "-" && Number(exit[2]) <= 255) observed = { code: Number(exit[2]), signal: null };
    if (!observed) return;
    if (exit[1] === "exited") {
      if (began && controlOpen) {
        nativeExited = true;
        acknowledgeNativeExit(observed.code === 0 && !observed.signal);
      }
      return;
    }
    acknowledgeNativeExit(false);
    result = observed;
    if (exit[1] === "late" && result) handedOff?.();
  });
  const handlers = forwarded.map(signal => {
    const handle = () => {
      pending ??= signal;
      // A native handler may intentionally exit 0. Preserve that result when
      // the signal preceded its acknowledged exit; later processing can still
      // be interrupted without authorizing a replacement.
      if (nativeExited) afterNativeExit ??= signal;
      interrupted.abort();
      void terminal?.flush();
      if (began && !control.destroyed) control.write("signal " + signal.slice(3) + "\n");
    };
    process.on(signal, handle);
    return { signal, handle };
  });
  process.stdout.on("resize", resize);
  const closed = new Promise<Exit>(resolve => {
    child.on("error", lostControl);
    child.once("close", (code, signal) => { lostControl(); resolve({ code, signal }); });
  });
  const startDeadline = setTimeout(() => { if (!began) child.kill("SIGKILL"); }, 3000).unref();
  try {
    try {
      if (!child.stdout) drained = false;
      else for await (const chunk of child.stdout) {
        if (terminal) await terminal.take(chunk as Buffer);
        else chunks.push(chunk as Buffer);
      }
    } catch { drained = false; }
    if (reply && !reply.destroyed && report.knownLine === undefined) {
      abandoned = await replyToDocument(reply, chunks, report, nativeCompletion,
        () => drained && !pending && controlOpen, replyMs, interrupted.signal);
    }
    const outcome = await Promise.race([closed, lateOutput]);
    if (!outcome && result) {
      await terminal?.finish(result, false);
      if (!control.destroyed) await new Promise<void>(resolve => control.write("handoff\n", () => resolve()));
      child.unref();
      return observedExit(result, afterNativeExit);
    }
    if (!began && !pending) return;
    const exit = observedExit(result ?? { code: !pending ? outcome?.code || 125 : null, signal: pending ?? outcome?.signal ?? null }, afterNativeExit);
    await terminal?.finish(exit, drained && result?.code === 0 && outcome?.code === 0 && !pending);
    // The broker has finished writing the original before we return this flag.
    // A stalled asynchronous reducer must not keep the invoking shell waiting.
    return abandoned ? { ...exit, abandonPendingReduction: true } : exit;
  } finally {
    clearTimeout(startDeadline);
    messages.close();
    control.destroy();
    reply?.destroy();
    process.stdout.removeListener("resize", resize);
    for (const { signal, handle } of handlers) process.removeListener(signal, handle);
  }
}
