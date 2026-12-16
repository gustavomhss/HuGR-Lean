// Only finite, explicitly owned commands enter the supervisor. Native terminal,
// relay and process-replacement paths require inherited descriptors or IPC.
import { constants } from "node:os";
import type { PipeChild, Exit } from "hugr-omni";
import { tokenizeCommand } from "../core/command.js";
import { finishObserved } from "./runner.js";

// Resolve only from the CLI installation. Never look for code in the
// caller's working directory or try a second executor after launch.
async function loadExecutor() {
  try {
    import.meta.resolve("hugr-omni");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ERR_MODULE_NOT_FOUND") throw error;
    throw new Error("hugr-lean omni requires a separate hugr-omni installation alongside hugr-lean. For global installs, run npm install -g hugr-omni.");
  }
  const omni = await import("hugr-omni");
  if (typeof omni.spawn !== "function") throw new Error("Installed hugr-omni lacks the required spawn API.");
  return omni;
}

// A command string is only metadata for Lean's existing recognizers. Never
// execute it, or turn one argument containing whitespace into two arguments.
function literal(argv: string[]) {
  const command = argv.join(" ");
  const parsed = tokenizeCommand(command);
  return parsed?.length === argv.length && parsed.every((word, i) => word === argv[i]) ? command : undefined;
}

function write(output: NodeJS.WriteStream, data: Uint8Array | string) {
  return new Promise<void>((resolve, reject) => {
    output.write(data, error => error ? reject(error) : resolve());
  });
}

// Charge only time spent waiting for the producer after root exit. Stopping
// while stdout is blocked can force Omni to discard its buffered tail.
function drainBudget() {
  let expire!: (value: false) => void;
  const expired = new Promise<false>(resolve => { expire = resolve; });
  let timer: NodeJS.Timeout | undefined;
  let remaining = 1000, started = 0, active = false, writing = false;
  const resume = () => {
    if (!active || writing) return;
    started = performance.now();
    if (remaining <= 0) expire(false);
    else timer = setTimeout(() => expire(false), remaining);
  };
  const pause = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = undefined;
    remaining -= performance.now() - started;
  };
  return {
    start() { active = true; resume(); return expired; },
    end() { active = false; pause(); },
    async send(stream: NodeJS.WriteStream, bytes: Uint8Array) {
      writing = true;
      pause();
      try { await write(stream, bytes); }
      finally { writing = false; resume(); }
    },
  };
}

async function collect(child: PipeChild<Uint8Array>, limit: number, budget: ReturnType<typeof drainBudget>) {
  let held: Buffer[] = [];
  let size = 0, lost = false, streaming = limit === 0;
  const flush = async () => {
    const chunks = held;
    held = [];
    for (const chunk of chunks) await budget.send(process.stdout, chunk);
  };
  try {
    for await (const { stream, data, lostBefore } of child.output) {
      if (lostBefore) lost = true;
      if (!streaming && (lost || stream !== "stdout" || data.length > limit - size)) {
        streaming = true;
        await flush();
      }
      if (streaming) await budget.send(stream === "stderr" ? process.stderr : process.stdout, data);
      else { held.push(Buffer.from(data)); size += data.length; }
    }
    const dropped = child.droppedBytes;
    if (lost || dropped.stdout || dropped.stderr) throw new Error("Omni reported incomplete output");
    return streaming ? undefined : Buffer.concat(held, size);
  } catch (error) {
    await flush();
    throw error;
  }
}

// A successful root may leave a descendant holding the pipe. Give its final
// writes a bounded window. Forced EOF never authorizes a shorter view.
async function supervise(child: PipeChild<Uint8Array>, limit: number) {
  const budget = drainBudget();
  const output = collect(child, limit, budget);
  const finish = child.wait().then(async exit => {
    try {
      const drained = await Promise.race([output.then(() => true), budget.start()]);
      await child.stop();
      return { exit, drained };
    } finally { budget.end(); }
  });
  try {
    const [bytes, status] = await Promise.all([output, finish]);
    return { bytes, ...status };
  } catch (error) {
    await child.stop();
    throw error;
  }
}

function finishCommand(result: Exit, interrupted?: NodeJS.Signals) {
  const signal = interrupted ?? result.signal;
  if (signal && !Object.hasOwn(constants.signals, signal)) {
    // Omni names otherwise unmapped POSIX signals SIG<number>. Node accepts
    // the number for process.kill even when it lacks the symbolic name.
    const numeric = /^SIG([1-9][0-9]?)$/.exec(signal);
    if (!numeric || process.platform === "win32") throw new Error("Unknown child signal: " + signal);
    const number = Number(numeric[1]);
    process.exitCode = 128 + number;
    process.kill(process.pid, number);
    return;
  }
  finishObserved({ code: interrupted ? null : result.exitCode, signal: signal as NodeJS.Signals | null });
}

export async function execute(argv: string[], limit: number,
  present: (bytes: Buffer, command: string) => Promise<string | Buffer>) {
  const [program, ...args] = argv;
  if (!program) throw new Error("Usage: hugr-lean omni -- <program> [args...]");
  const { spawn } = await loadExecutor();
  const command = literal(argv);
  const controller = new AbortController();
  let interrupted: NodeJS.Signals | undefined;
  let result: Exit;
  const handlers = (["SIGINT", "SIGTERM", "SIGHUP"] as const).map(signal => {
    const cancel = () => { interrupted ??= signal; controller.abort(); };
    process.on(signal, cancel);
    return () => process.off(signal, cancel);
  });
  // A closed consumer must stop the tree, never retry a possibly started command.
  const cancelWrite = () => controller.abort();
  process.stderr.on("error", cancelWrite);
  process.stdout.on("error", cancelWrite);
  try {
    let child: PipeChild<Uint8Array>;
    try {
      child = spawn(program, args, { text: false, stdin: "closed", backpressure: true, signal: controller.signal });
    } catch (error) {
      const code = (error as { code?: unknown })?.code;
      if (code !== "NOT_FOUND" && code !== "NOT_EXECUTABLE") throw error;
      process.stderr.write(`hugr-lean: ${(error as Error).message}\n`);
      process.exitCode = code === "NOT_FOUND" ? 127 : 126;
      return;
    }
    const { exit, bytes, drained } = await supervise(child, command ? limit : 0);
    if (bytes) {
      const output = command && drained && exit.success && !interrupted ? await present(bytes, command) : bytes;
      await write(process.stdout, interrupted ? bytes : output);
    }
    result = exit;
  } finally {
    for (const remove of handlers) remove();
    process.stderr.off("error", cancelWrite);
    process.stdout.off("error", cancelWrite);
  }
  finishCommand(result, interrupted);
}
