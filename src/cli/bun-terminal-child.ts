import { spawn, spawnSync } from "node:child_process";
import { constants } from "node:os";
import { Socket } from "node:net";
import { createInterface } from "node:readline";

const [settings, rows, cols, originalShell, originalScript, executable, ...args] = process.argv.slice(2);
const control = new Socket({ fd: 3, readable: true, writable: true });
control.on("error", () => {});
const send = (value: object) => control.write(JSON.stringify(value) + "\n");
const stty = (args: string[]) => spawnSync("/bin/stty", args, { stdio: ["inherit", "ignore", "ignore"] }).status === 0;
const signals = ["SIGHUP", "SIGINT", "SIGQUIT", "SIGTERM"] as const;

async function main(): Promise<void> {
  if (!settings || !rows || !cols || originalShell === undefined || originalScript === undefined ||
      !executable || !stty([settings, "-opost", "-echo", "rows", rows, "cols", cols])) {
    control.end(JSON.stringify({ retry: true }) + "\n", () => control.destroy());
    process.exitCode = 125;
    return;
  }
  const env: NodeJS.ProcessEnv = { ...process.env, HUGR_LEAN_BUN_ACTIVE: "1" };
  for (const [key, value] of [["SHELL", originalShell], ["SCRIPT", originalScript]] as const) {
    if (value.startsWith("=")) env[key] = value.slice(1);
    else delete env[key];
  }
  const keep = () => {};
  for (const signal of signals) process.on(signal, keep);
  const suspend = () => send({ suspend: true });
  process.on("SIGTSTP", suspend);
  const incoming = createInterface({ input: control });
  // No user command starts until the parent has consumed the broker prelude.
  const started = new Promise<boolean>(resolve => {
    incoming.on("close", () => resolve(false));
    incoming.on("line", line => { if (line === "start") resolve(true); });
  });
  process.stdout.write("\x1elean-bun-ready\x1f");
  if (!await started) { incoming.close(); control.destroy(); return; }
  incoming.on("line", line => {
    const size = /^([1-9][0-9]{0,4}) ([1-9][0-9]{0,4})$/u.exec(line);
    if (size) stty(["rows", size[1]!, "cols", size[2]!]);
  });
  const child = spawn(executable, args, { stdio: [4, "inherit", "inherit"], env, argv0: "bun" });
  send({ pid: process.pid });
  const result = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(resolve => {
    child.once("exit", (code, signal) => resolve({ code, signal }));
    child.once("error", error => {
      process.stderr.write("bun: " + error.message + "\n");
      resolve({ code: 127, signal: null });
    });
  });
  incoming.close();
  process.removeListener("SIGTSTP", suspend);
  for (const signal of signals) process.removeListener(signal, keep);
  control.end(JSON.stringify(result) + "\n", () => control.destroy());
  process.exitCode = result.code ?? (result.signal ? 128 + constants.signals[result.signal] : 125);
}

await main();
