#!/usr/bin/env node
import { spawn, type ChildProcess, type StdioOptions } from "node:child_process";
import { fstatSync, realpathSync } from "node:fs";
import { constants } from "node:os";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { tokenizeCommand } from "../core/command.js";
import { getProfiles } from "../core/profile-selection.js";
import { restoreIgnoredSignal } from "./launch.js";

const relayEntry = fileURLToPath(new URL("./shell-relay.js", import.meta.url));
const launchTarget = process.env.HUGR_LEAN_LAUNCH_TARGET;
const drainGraceMs = 150;
const forwardedSignals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
type Signal = typeof forwardedSignals[number];
type Exit = { code: number | null; signal: NodeJS.Signals | null };

function admittedCommand(args: readonly string[]): string | undefined {
  if (process.platform === "win32" || process.stdin.isTTY || process.stdout.isTTY || process.stderr.isTTY) return;
  const command = args.length === 2 && (args[0] === "-c" || args[0] === "-lc") ? args[1]
    : args.length === 3 && args[0] === "-l" && args[1] === "-c" ? args[2] : undefined;
  if (command === undefined) return;
  const argv = tokenizeCommand(command);
  if (!argv || !getProfiles().some((profile) => profile.match(argv))) return;
  try {
    const stdout = fstatSync(1, { bigint: true }), stderr = fstatSync(2, { bigint: true });
    // Leave already-merged sinks intact, including their original write ordering.
    if (stdout.dev !== stderr.dev || stdout.ino !== stderr.ino) return command;
  } catch {
    // A closed or inaccessible descriptor belongs to the real shell.
  }
}

async function within<T>(value: Promise<T>, timeoutMs: number): Promise<T | undefined> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([value, new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), timeoutMs);
    })]);
  } finally { clearTimeout(timer); }
}

async function startRelay(command: string) {
  const relay = spawn(process.execPath, [relayEntry, command], {
    detached: true,
    stdio: ["pipe", "inherit", "inherit", "pipe", "ipc"],
  });
  const finished = new Promise<void>((resolve) => {
    relay.once("exit", () => resolve());
    relay.once("error", () => { if (relay.pid === undefined) resolve(); });
  });
  const drained = new Promise<boolean>((resolve) => {
    relay.on("message", (message: unknown) => { if (message === "drained") resolve(true); });
    finished.then(() => resolve(false));
  });
  const ready = await within(new Promise<boolean>((resolve) => {
    relay.once("message", (message: unknown) => resolve(message === "ready"));
    finished.then(() => resolve(false));
  }), 5_000);
  const stdout = relay.stdin, stderr = relay.stdio[3];
  if (ready && relay.connected && stdout && stderr) return { relay, drained, finished, stdout, stderr };
  stdout?.destroy();
  stderr?.destroy();
  relay.kill("SIGKILL");
  await finished;
}

async function run(shell: string, args: string[]): Promise<Exit> {
  let child: ChildProcess | undefined;
  let interrupted: Signal | undefined;
  const forward = (signal: Signal) => {
    interrupted ??= signal;
    child?.kill(signal);
  };
  for (const signal of forwardedSignals) process.on(signal, forward);
  const command = admittedCommand(args);
  const capture = command === undefined ? undefined : await startRelay(command);
  let exit: Exit = { code: null, signal: null };
  try {
    if (!interrupted) {
      const stdio: StdioOptions = capture ? ["inherit", capture.stdout, capture.stderr] : "inherit";
      // The real shell keeps the original group and receives the exact argv.
      // Its output goes directly into the relay's pipes.
      const argv0 = launchTarget === undefined ? undefined : process.env.HUGR_LEAN_LAUNCH_ARGV0;
      const env = launchTarget === undefined ? undefined : { ...process.env };
      if (env) {
        delete env.HUGR_LEAN_LAUNCH_TARGET;
        delete env.HUGR_LEAN_LAUNCH_ARGV0;
      }
      const launched = child = spawn(shell, args, { stdio, env, ...(argv0 === "sh" || argv0 === "bash" ? { argv0 } : {}) });
      const exited = new Promise<Exit>((resolve, reject) => {
        launched.once("error", reject);
        launched.once("exit", (code, signal) => resolve({ code, signal }));
      });
      // Destroy our copies without shutting down the sockets shared with the child.
      capture?.stdout.destroy();
      capture?.stderr.destroy();
      exit = await exited;
    }
  } finally {
    if (capture) {
      capture.stdout.destroy();
      capture.stderr.destroy();
      // A descendant can hold a writer after the shell exits. Authorize a reduction
      // only after the relay reports EOF while this process is still alive.
      const drained = exit.code === 0 && await within(capture.drained, drainGraceMs);
      if (capture.relay.connected) {
        const code = drained && !interrupted ? 0 : null;
        await new Promise<void>((resolve) => capture.relay.send({ code }, () => resolve()));
        if (capture.relay.connected) capture.relay.disconnect();
      }
      // A background writer may keep the relay alive. Preserve the command's return
      // path and let the relay finish streaming outside the original process group.
      if (!await within(capture.finished.then(() => true), drainGraceMs)) capture.relay.unref();
    }
    for (const signal of forwardedSignals) process.off(signal, forward);
  }
  return interrupted && (exit.code === null || exit.code === 0) && !exit.signal
    ? { code: null, signal: interrupted } : exit;
}

try {
  const shell = launchTarget ?? process.env.HUGR_LEAN_REAL_SHELL ?? (process.platform === "win32" ? process.env.ComSpec : "/bin/sh");
  if (!shell || !isAbsolute(shell) || realpathSync(shell) === realpathSync(fileURLToPath(import.meta.url))) {
    throw new Error("HUGR_LEAN_REAL_SHELL must name an absolute path to a different shell");
  }
  const { code, signal } = await run(shell, process.argv.slice(2));
  process.exitCode = code ?? (signal ? 128 + constants.signals[signal] : 127);
  if (signal && process.platform !== "win32") {
    restoreIgnoredSignal(signal);
    process.kill(process.pid, signal);
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`hugr-lean-shell: ${message}\n`);
  process.exitCode = 127;
}
