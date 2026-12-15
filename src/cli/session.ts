import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { accessSync, constants, fstatSync } from "node:fs";
import { constants as os, userInfo } from "node:os";
import { basename, isAbsolute } from "node:path";
import { Writable, type Duplex } from "node:stream";
import { pipeline } from "node:stream/promises";
import { isatty } from "node:tty";
import { currentActivation } from "./global.js";
import { SessionOutput } from "./session-output.js";
import { sessionPtyProgram } from "./session-pty.js";
import { sessionActiveKey, sessionTokenKey } from "./session-hooks.js";

const broker = "/usr/bin/ruby";

function foreground(): boolean {
  if (![0, 1, 2].every(isatty) || process.env[sessionActiveKey]) return false;
  const [stdin, ...outputs] = [0, 1, 2].map(fd => fstatSync(fd, { bigint: true }));
  if (!outputs.every(fd => fd.dev === stdin!.dev && fd.ino === stdin!.ino && fd.rdev === stdin!.rdev)) return false;
  const groups = spawnSync("/bin/ps", ["-o", "pgid=,tpgid=", "-p", String(process.pid)], { encoding: "utf8" });
  const [job, terminal] = groups.stdout?.trim().split(/\s+/u) ?? [];
  return groups.status === 0 && !!job && job === terminal && Number(job) > 0;
}

export function prepareTerminalSession(args: readonly string[]): () => Promise<number> {
  if (args.length && args[0] !== "--") throw new Error("Usage: hugr-lean terminal [-- <shell arguments>]");
  const shell = process.env.SHELL || userInfo().shell || "";
  if (!isAbsolute(shell) || !["bash", "zsh"].includes(basename(shell))) {
    throw new Error("The managed terminal session requires Bash or Zsh");
  }
  if (!foreground()) throw new Error("The managed terminal session requires an unmediated foreground terminal");
  accessSync(shell, constants.X_OK);
  accessSync(broker, constants.X_OK);
  return () => startTerminalSession(shell, args.length ? args.slice(1) : ["-il"]);
}

async function startTerminalSession(shell: string, args: readonly string[]): Promise<number> {
  const token = randomBytes(16).toString("hex");
  const rubyEnv = { ...process.env, RUBYOPT: undefined, RUBYLIB: undefined,
    [sessionTokenKey]: token, [sessionActiveKey]: "1" };
  const rubySetting = (value?: string) => value === undefined ? "" : "=" + value;
  const child: ChildProcess = spawn(broker, ["--disable=gems", "-e", sessionPtyProgram, "--",
    rubySetting(process.env.RUBYOPT), rubySetting(process.env.RUBYLIB), shell,
    ...args], {
    env: rubyEnv, stdio: ["inherit", "pipe", "inherit", "pipe"],
  });
  const control = child.stdio[3] as Duplex;
  control.on("error", () => {});
  let interrupted: NodeJS.Signals | undefined;
  const handlers = (["SIGINT", "SIGHUP", "SIGTERM"] as const).map(signal => {
    const handler = () => { interrupted ??= signal; child.kill("SIGTERM"); };
    process.on(signal, handler);
    return { signal, handler };
  });
  const closed = new Promise<number>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code ?? 1));
  });
  const terminal = new Writable({
    write(chunk: Buffer, _encoding, done) { process.stdout.write(chunk, done); },
  });
  const completion = pipeline(child.stdout!, new SessionOutput(token, () => currentActivation().scope === "global"), terminal)
    .finally(() => control.end("1"));
  try {
    const [, code] = await Promise.all([completion, closed]);
    return interrupted ? 128 + os.signals[interrupted] : code;
  } catch (error) {
    child.kill("SIGTERM");
    await closed.catch(() => {});
    throw error;
  } finally {
    for (const { signal, handler } of handlers) process.removeListener(signal, handler);
  }
}
