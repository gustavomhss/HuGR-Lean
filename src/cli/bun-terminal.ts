import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, fstatSync } from "node:fs";
import { constants as osConstants } from "node:os";
import { createInterface } from "node:readline";
import type { Duplex } from "node:stream";
import { isatty } from "node:tty";
import { fileURLToPath } from "node:url";
import { filterBunTerminal, knownBunTerminalLine } from "../profiles/bun-terminal.js";
import type { BunSessionCommand } from "../profiles/bun-session.js";

type Exit = { code: number | null; signal: NodeJS.Signals | null };
const broker = "/usr/bin/script", stty = "/bin/stty";
const readiness = Buffer.from("\x1elean-bun-ready\x1f");
const eofEcho = Buffer.from("^D\b\b");
const inner = fileURLToPath(new URL("./bun-terminal-child.js", import.meta.url));
const limit = 4 * 1024 * 1024;
const forwarded = ["SIGHUP", "SIGINT", "SIGQUIT", "SIGTERM"] as const;
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const present = (value: string | undefined) => value === undefined ? "" : "=" + value;

function tty(args: string[]) {
  return spawnSync(stty, args, { stdio: ["inherit", "pipe", "ignore"], encoding: "utf8" });
}

function originalSettings(): string | undefined {
  if (![0, 1, 2].every(isatty)) return;
  try {
    accessSync(broker, constants.X_OK);
    accessSync(stty, constants.X_OK);
    accessSync(inner, constants.R_OK);
    const descriptors = [0, 1, 2].map(fd => fstatSync(fd, { bigint: true }));
    const [input, ...outputs] = descriptors;
    if (!outputs.every(fd => fd.dev === input!.dev && fd.ino === input!.ino && fd.rdev === input!.rdev)) return;
    const groups = spawnSync("/bin/ps", ["-o", "pgid=,tpgid=", "-p", String(process.pid)], { encoding: "utf8" });
    const [processGroup, foreground] = groups.stdout?.trim().split(/\s+/u) ?? [];
    if (groups.status !== 0 || !processGroup || processGroup === "0" || processGroup !== foreground) return;
    const result = tty(["-g"]), state = result.stdout?.trim();
    if (result.status === 0 && state && /^[a-zA-Z0-9][a-zA-Z0-9:=_-]+$/u.test(state)) return state;
  } catch {
    // A terminal that cannot be inspected follows the native path.
  }
}

function relayOutput(operation: BunSessionCommand) {
  const chunks: Buffer[] = [];
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let tail = "", size = 0, passthrough = false, timer: NodeJS.Timeout | undefined;
  let writes = Promise.resolve();
  function write(value: Buffer | string) {
    writes = writes.then(() => new Promise<void>(resolve => {
      process.stdout.write(value, () => resolve());
    }));
    return writes;
  }
  function flush() {
    if (passthrough) return writes;
    clearTimeout(timer);
    passthrough = true;
    for (const chunk of chunks) write(chunk);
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
        if (tail.length > 4096 || rows.some(row => !knownBunTerminalLine(operation, row.replace(/\r$/u, "")))) {
          await flush();
          return;
        }
      } catch {
        await flush();
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(flush, 500);
      timer.unref();
    },
    async finish(command: string, result: Exit, complete: boolean) {
      clearTimeout(timer);
      if (!passthrough && result.code === 0 && complete) {
        let filtered: string | undefined;
        try {
          const original = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks, size));
          filtered = filterBunTerminal(command, original, result.code, true);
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

export async function runBunTerminal(executable: string, args: string[], command: string,
  operation: BunSessionCommand): Promise<Exit | undefined> {
  const state = originalSettings();
  if (!state) return;
  // Only output belongs to the proxy. Keep Bun's stdin on the real terminal
  // so the broker cannot consume shell typeahead or change its modes.
  const { rows, columns } = process.stdout;
  if (!rows || !columns) return;
  const argv = [process.execPath, inner, state, String(rows), String(columns), present(process.env.SHELL),
    present(process.env.SCRIPT), executable, ...args];
  const darwin = process.platform === "darwin";
  const brokerArgs = darwin ? ["-q", "-e", "/dev/null", ...argv]
    : ["-q", "-e", "-c", "exec " + argv.map(quote).join(" "), "/dev/null"];
  const terminal = relayOutput(operation);
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(broker, brokerArgs, {
      detached: true,
      env: darwin ? process.env : { ...process.env, SHELL: "/bin/sh" },
      stdio: ["ignore", "pipe", "pipe", "pipe", 0],
    });
  } catch {
    return;
  }
  // Broker errors before the start handshake are internal and fail natively.
  child.stderr?.resume();
  let result: Exit | undefined, group: number | undefined, retry = false, drained = true;
  let stopped = false, began = false, pending: NodeJS.Signals | undefined;
  const control = child.stdio[3] as Duplex;
  const messages = createInterface({ input: control });
  const sendToGroup = (signal: NodeJS.Signals) => {
    if (!group) return;
    try { process.kill(-group, signal); } catch { /* The native command can exit first. */ }
  };
  const suspend = () => {
    if (stopped || !group) return;
    void terminal.flush();
    stopped = true;
    sendToGroup("SIGSTOP");
    process.removeListener("SIGTSTP", suspend);
    process.kill(process.pid, "SIGTSTP");
  };
  const resume = () => {
    if (!stopped) return;
    stopped = false;
    process.on("SIGTSTP", suspend);
    sendToGroup("SIGCONT");
  };
  control.on("error", () => {});
  messages.on("line", (line: string) => {
    try {
      const value = JSON.parse(line) as { pid?: number; code?: number | null; signal?: string | null; retry?: boolean; suspend?: boolean };
      if (Number.isSafeInteger(value.pid) && value.pid! > 1 && group === undefined) {
        group = value.pid;
        if (pending) sendToGroup(pending);
      } else if (value.suspend === true) {
        void terminal.flush();
        suspend();
      } else if (value.retry === true && !group) retry = true;
      else if (value.code === null && value.signal && Object.hasOwn(osConstants.signals, value.signal)) {
        result = { code: null, signal: value.signal as NodeJS.Signals };
      } else if (value.signal === null && Number.isInteger(value.code) && value.code! >= 0 && value.code! <= 255) {
        result = { code: value.code!, signal: null };
      }
    } catch { /* A malformed control reply cannot authorize a reduction. */ }
  });
  const handlers = forwarded.map(signal => {
    const handle = () => {
      pending ??= signal;
      void terminal.flush();
      sendToGroup(signal);
    };
    process.on(signal, handle);
    return { signal, handle };
  });
  const resize = () => {
    const { rows, columns } = process.stdout;
    if (!control.destroyed && rows && columns) control.write(rows + " " + columns + "\n");
  };
  process.stdout.on("resize", resize);
  process.on("SIGCONT", resume);
  process.on("SIGTSTP", suspend);
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null; failed: boolean }>(resolve => {
    let failed = false;
    child.on("error", () => { failed = true; });
    child.once("close", (code, signal) => resolve({ code, signal, failed }));
  });
  let prelude = Buffer.alloc(0);
  const startDeadline = setTimeout(() => { if (!began) child.kill("SIGTERM"); }, 3000).unref();
  try {
    try {
      if (!child.stdout) drained = false;
      else for await (const chunk of child.stdout as AsyncIterable<Buffer>) {
        if (began) { await terminal.take(chunk); continue; }
        prelude = Buffer.concat([prelude, chunk]);
        const marker = prelude.indexOf(readiness);
        if (marker < 0 && prelude.length <= 64) continue;
        const before = prelude.subarray(0, marker);
        const after = prelude.subarray(marker + readiness.length);
        const valid = marker >= 0 && (before.length === 0 || before.equals(eofEcho)) &&
          (after.length === 0 || (before.length === 0 && after.equals(eofEcho)));
        if (!valid || pending) { control.end(); child.kill("SIGTERM"); break; }
        began = true;
        clearTimeout(startDeadline);
        control.write("start\n");
      }
    } catch { drained = false; }
    const outcome = await closed;
    const exit = result ?? { code: outcome.code ?? 125, signal: outcome.signal };
    const complete = drained && result?.code === 0 && outcome.code === 0 && !pending;
    await terminal.finish(command, exit, complete);
    if ((!began || outcome.failed || retry) && !group && !pending) return;
    return !result && pending ? { code: null, signal: pending } : exit;
  } finally {
    clearTimeout(startDeadline);
    messages.close();
    control.destroy();
    process.stdout.removeListener("resize", resize);
    process.removeListener("SIGCONT", resume);
    process.removeListener("SIGTSTP", suspend);
    for (const { signal, handle } of handlers) process.removeListener(signal, handle);
  }
}
