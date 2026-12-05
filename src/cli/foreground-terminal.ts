import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, fstatSync } from "node:fs";
import { constants as osConstants } from "node:os";
import { createInterface } from "node:readline";
import type { Duplex } from "node:stream";
import { isatty } from "node:tty";
import { outputTerminalProgram } from "./foreground-terminal-child.js";

type Exit = { code: number | null; signal: NodeJS.Signals | null };
export type TerminalReport = {
  knownLine(line: string): boolean;
  reduce(output: string): string | undefined;
  holdCompleteLines?: boolean;
  holdPartialLine?(line: string): boolean;
  forwardLine?(line: string): boolean;
  forwardTail?(partial: string): boolean;
  env?: NodeJS.ProcessEnv | undefined;
};
export type TerminalDocumentReport = Omit<TerminalReport, "knownLine"> & { knownLine?: never };
type ForegroundReport = TerminalReport | TerminalDocumentReport;
const broker = "/usr/bin/ruby";
const limit = 4 * 1024 * 1024;
const forwarded = ["SIGHUP", "SIGINT", "SIGQUIT", "SIGTERM"] as const;
const present = (value: string | undefined) => value === undefined ? "" : "=" + value;

function foreground(): boolean {
  if (![0, 1, 2].every(isatty)) return false;
  try {
    accessSync(broker, constants.X_OK);
    const [input, ...outputs] = [0, 1, 2].map(fd => fstatSync(fd, { bigint: true }));
    if (!outputs.every(fd => fd.dev === input!.dev && fd.ino === input!.ino && fd.rdev === input!.rdev)) return false;
    const groups = spawnSync("/bin/ps", ["-o", "pgid=,tpgid=", "-p", String(process.pid)], { encoding: "utf8" });
    const [processGroup, terminalGroup] = groups.stdout?.trim().split(/\s+/u) ?? [];
    return groups.status === 0 && !!processGroup && processGroup !== "0" && processGroup === terminalGroup;
  } catch {
    return false;
  }
}

function relayOutput(report: ForegroundReport) {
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
        const knownLine = report.knownLine;
        if (!knownLine) {
          // Complete structured documents only need one UTF-8 decode after drain.
          clearTimeout(timer);
          timer = setTimeout(flush, 500);
          timer.unref();
          return;
        }
        const rows = (tail + decoder.decode(chunk, { stream: true })).split("\n");
        tail = rows.pop()!;
        const logical = (row: string) => row.replace(/\r$/u, "");
        if (tail.length > 4096 || rows.some(row => !knownLine(logical(row)))) {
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
          filtered = report.reduce(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original));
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

export async function runForegroundTerminal(executable: string, args: string[], report: ForegroundReport): Promise<Exit | undefined> {
  if (!foreground()) return;
  const { rows, columns } = process.stdout;
  if (!rows || !columns) return;
  const terminal = relayOutput(report);
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(broker, ["--disable=gems", "-e", outputTerminalProgram, "--",
      String(rows), String(columns), executable, present(process.env.RUBYOPT), present(process.env.RUBYLIB), ...args], {
      env: { ...process.env, ...report.env, RUBYOPT: undefined, RUBYLIB: undefined },
      stdio: ["inherit", "pipe", "ignore", "pipe", 1],
    });
  } catch {
    return;
  }
  let result: Exit | undefined, began = false, pending: NodeJS.Signals | undefined, drained = true;
  let handedOff: (() => void) | undefined;
  const lateOutput = new Promise<void>(resolve => { handedOff = resolve; });
  const control = child.stdio[3] as Duplex;
  const messages = createInterface({ input: control });
  control.on("error", () => {});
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
    const exit = /^(done|late) (-|[0-9]{1,3}) (-|[0-9]{1,3})$/u.exec(line);
    if (!exit) return;
    const signal = signals.find(([name, number]) => number === Number(exit[3]) && name.startsWith("SIG"))?.[0];
    if (exit[2] === "-" && signal) result = { code: null, signal: signal as NodeJS.Signals };
    else if (exit[2] !== "-" && exit[3] === "-" && Number(exit[2]) <= 255) result = { code: Number(exit[2]), signal: null };
    if (exit[1] === "late" && result) handedOff?.();
  });
  const handlers = forwarded.map(signal => {
    const handle = () => {
      pending ??= signal;
      void terminal.flush();
      if (began && !control.destroyed) control.write("signal " + signal.slice(3) + "\n");
    };
    process.on(signal, handle);
    return { signal, handle };
  });
  process.stdout.on("resize", resize);
  const closed = new Promise<Exit>(resolve => {
    child.on("error", () => {});
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  const startDeadline = setTimeout(() => { if (!began) child.kill("SIGKILL"); }, 3000).unref();
  try {
    try {
      if (!child.stdout) drained = false;
      else for await (const chunk of child.stdout) await terminal.take(chunk as Buffer);
    } catch { drained = false; }
    const outcome = await Promise.race([closed, lateOutput]);
    if (!outcome && result) {
      await terminal.finish(result, false);
      if (!control.destroyed) await new Promise<void>(resolve => control.write("handoff\n", () => resolve()));
      child.unref();
      return result;
    }
    if (!began && !pending) return;
    const exit = result ?? { code: !pending ? outcome?.code || 125 : null, signal: pending ?? outcome?.signal ?? null };
    await terminal.finish(exit, drained && result?.code === 0 && outcome?.code === 0 && !pending);
    return exit;
  } finally {
    clearTimeout(startDeadline);
    messages.close();
    control.destroy();
    process.stdout.removeListener("resize", resize);
    for (const { signal, handle } of handlers) process.removeListener(signal, handle);
  }
}
