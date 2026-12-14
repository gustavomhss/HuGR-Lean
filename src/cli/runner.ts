import { spawn, type ChildProcess, type StdioOptions } from "node:child_process";
import { fstatSync } from "node:fs";
import { constants } from "node:os";
import { isatty } from "node:tty";
import { fileURLToPath } from "node:url";
import { tokenizeCommand } from "../core/command.js";
import { getProfiles } from "../core/profile-selection.js";
import { matchTurboCommand } from "../profiles/turbo.js";
import { restoreIgnoredSignal } from "./launch.js";
import { admittedGhActionsShellCommand } from "./gh-actions.js";
import { admittedCapturedShellCommand } from "./captured-shell.js";
import { dockerReplicaShellReport } from "./docker-replica-summary.js";
import { capturedDocumentReport } from "./captured-document.js";
import { admitKubectlPodsJson } from "./kubectl-native.js";
import { admittedKubectlShellCommand, type KubectlShellEntry } from "./kubectl-shell.js";

const relayEntry = fileURLToPath(new URL("./shell-relay.js", import.meta.url));
const drainGraceMs = 150;
const forwardedSignals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
type Signal = typeof forwardedSignals[number] | "SIGQUIT";
type Exit = { code: number | null; signal: NodeJS.Signals | null };

export function admittedShellCommand(args: readonly string[], entry?: KubectlShellEntry, capturedShell?: string): string | undefined {
  if (process.platform === "win32" || [0, 1, 2].some(isatty)) return;
  const command = args.length === 2 && (args[0] === "-c" || args[0] === "-lc") ? args[1]
    : args.length === 3 && args[0] === "-l" && args[1] === "-c" ? args[2] : undefined;
  if (command === undefined) return;
  const argv = tokenizeCommand(command);
  if (!argv) return;
  if (argv[0] === "gh") return admittedGhActionsShellCommand(args, capturedShell);
  if (capturedDocumentReport(command)) return admittedCapturedShellCommand(args, capturedShell);
  if (admitKubectlPodsJson(argv)) return admittedKubectlShellCommand(args, entry);
  const profile = getProfiles().find((candidate) => candidate.match(argv));
  if (!profile) return;
  // Reject nonliteral spellings before replacing the original descriptors.
  if (profile.id === "docker-ps" && command !== argv.join(" ")) return;
  try {
    const stdout = fstatSync(1, { bigint: true }), stderr = fstatSync(2, { bigint: true });
    // These reports use separate captured pipes. A caller can redirect the
    // shell itself without putting redirection in the observed command.
    if ((profile.id === "docker-ps" || profile.id === "turbo") &&
        ![stdout, stderr].every(fd => fd.isFIFO() || fd.isSocket())) return;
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

async function startRelay(command: string, replicaSummary: boolean) {
  const argv = tokenizeCommand(command);
  // Turbo and admitted captured documents with native stderr keep the caller's descriptor.
  // Docker replica documents retain their own empty-stderr policy.
  const document = replicaSummary ? dockerReplicaShellReport(command) : capturedDocumentReport(command);
  const inheritStderr = (argv !== undefined && matchTurboCommand(argv)) ||
    document?.document?.stderr === "inherit";
  const relay = spawn(process.execPath, [relayEntry, command, ...(replicaSummary ? ["docker-replicas"] : [])], {
    detached: true,
    stdio: ["pipe", "inherit", inheritStderr ? "ignore" : "inherit", inheritStderr ? "ignore" : "pipe", "ipc"],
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
  const stdout = relay.stdin, stderr = inheritStderr ? undefined : relay.stdio[3];
  if (ready && relay.connected && stdout && (inheritStderr || stderr)) {
    return { relay, drained, finished, stdout, stderr };
  }
  stdout?.destroy();
  stderr?.destroy();
  relay.kill("SIGKILL");
  await finished;
}

export async function runObserved(executable: string, args: string[], options: {
  command?: string | undefined;
  argv0?: string | undefined;
  env?: NodeJS.ProcessEnv | undefined;
  mergeOutput?: boolean;
  replicaSummary?: boolean;
}): Promise<Exit> {
  let child: ChildProcess | undefined;
  let interrupted: Signal | undefined, lateSignal: Signal | undefined;
  let nativeExited = false;
  const { command, argv0, env, mergeOutput, replicaSummary = false } = options;
  const document = command === undefined ? undefined : replicaSummary ? dockerReplicaShellReport(command) : capturedDocumentReport(command);
  let capture: Awaited<ReturnType<typeof startRelay>>;
  const signals: readonly Signal[] = document ? [...forwardedSignals, "SIGQUIT"] : forwardedSignals;
  const forward = (signal: Signal) => {
    interrupted ??= signal;
    if (document && nativeExited) lateSignal ??= signal;
    else child?.kill(signal);
    if (document && capture?.relay.connected) {
      try { capture.relay.send({ cancel: true }, () => {}); }
      catch { /* A disconnected relay retains the original. */ }
    }
  };
  for (const signal of signals) process.on(signal, forward);
  capture = command === undefined ? undefined : await startRelay(command, replicaSummary);
  let exit: Exit = { code: null, signal: null };
  try {
    if (!interrupted) {
      const stderr = capture?.stderr;
      const stdio: StdioOptions = capture
        ? ["inherit", capture.stdout, stderr && mergeOutput ? capture.stdout : stderr ?? "inherit"]
        : "inherit";
      // The executable keeps its original arguments and process group. The relay owns the captured pipes.
      const launched = child = spawn(executable, args, { stdio, env, argv0 });
      const exited = new Promise<Exit>((resolve, reject) => {
        launched.once("error", reject);
        launched.once("exit", (code, signal) => resolve({ code, signal }));
      });
      // Destroy our copies without shutting down the sockets shared with the child.
      capture?.stdout.destroy();
      capture?.stderr?.destroy();
      exit = await exited;
      nativeExited = true;
    }
  } finally {
    if (capture) {
      capture.stdout.destroy();
      capture.stderr?.destroy();
      // A descendant can hold a writer after the shell exits. Authorize a reduction
      // only after the relay reports EOF while this process is still alive.
      const drained = exit.code === 0 && await within(capture.drained, drainGraceMs);
      const code = drained && !interrupted ? 0 : null;
      if (capture.relay.connected) {
        await new Promise<void>((resolve) => capture.relay.send({ code }, () => resolve()));
        if (!document && capture.relay.connected) capture.relay.disconnect();
      }
      // A document reducer can perform bounded exact save/readback. Keep its
      // control channel open until delivery, or cancel and leave original bytes
      // to the independent relay. Other profiles retain the previous drain grace.
      const grace = document && code === 0 ? (document.document?.replyMs ?? 2000) + 2000 : drainGraceMs;
      const finished = await within(capture.finished.then(() => true), grace);
      if (capture.relay.connected) capture.relay.disconnect();
      if (!finished) capture.relay.unref();
    }
    for (const signal of signals) process.off(signal, forward);
  }
  if (document) {
    const pending = lateSignal ?? (!nativeExited ? interrupted : undefined);
    return pending && (exit.code === null || exit.code === 0) && !exit.signal
      ? { code: null, signal: pending } : exit;
  }
  return interrupted && (exit.code === null || exit.code === 0) && !exit.signal
    ? { code: null, signal: interrupted } : exit;
}

export function finishObserved({ code, signal }: Exit): void {
  process.exitCode = code ?? (signal ? 128 + constants.signals[signal] : 127);
  if (signal && process.platform !== "win32") {
    restoreIgnoredSignal(signal);
    process.kill(process.pid, signal);
  }
}
