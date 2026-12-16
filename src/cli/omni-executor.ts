// Only finite, explicitly owned commands enter the supervisor. Native terminal,
// relay and process-replacement paths require inherited descriptors or IPC.
import { run, spawn, type PipeChild, type Exit } from "hugr-omni";
import { tokenizeCommand } from "../core/command.js";
import { finishObserved } from "./runner.js";

export async function runOwned(program: string, args: string[], options: {
  timeoutMs: number; maxOutputBytes: number; env?: Record<string, string>;
}) {
  const result = await run(program, args, {
    ...options, inheritEnv: options.env === undefined, text: false, graceMs: 0,
  });
  if (!result.success) throw new Error("Lean helper did not complete successfully");
  return { stdout: Buffer.from(result.stdout), stderr: Buffer.from(result.stderr) };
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

async function collect(child: PipeChild<Uint8Array>, limit: number) {
  let held: Buffer[] = [];
  let size = 0, lost = false, streaming = limit === 0;
  const flush = async () => {
    const chunks = held;
    held = [];
    for (const chunk of chunks) await write(process.stdout, chunk);
  };
  try {
    for await (const { stream, data, lostBefore } of child.output) {
      if (lostBefore) lost = true;
      if (!streaming && (lost || stream !== "stdout" || data.length > limit - size)) {
        streaming = true;
        await flush();
      }
      if (streaming) await write(stream === "stderr" ? process.stderr : process.stdout, data);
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

export async function execute(argv: string[], limit: number,
  present: (bytes: Buffer, command: string) => Promise<string | Buffer>) {
  const [program, ...args] = argv;
  if (!program) throw new Error("Usage: hugr-lean run -- <program> [args...]");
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
    // wait() covers the root only. Stop remaining descendants at root exit so
    // a writer inherited by a grandchild cannot keep the output reader alive.
    const finish = child.wait().then(async exit => { await child.stop(); return exit; });
    const [exit, bytes] = await Promise.all([
      finish, collect(child, command ? limit : 0).catch(error => { controller.abort(); throw error; }),
    ]).catch(async error => { await child.stop(); throw error; });
    if (bytes) {
      const output = command && exit.success && !interrupted ? await present(bytes, command) : bytes;
      await write(process.stdout, interrupted ? bytes : output);
    }
    result = exit;
  } finally {
    for (const remove of handlers) remove();
    process.stderr.off("error", cancelWrite);
    process.stdout.off("error", cancelWrite);
  }
  finishObserved({ code: interrupted ? null : result.exitCode, signal: interrupted ?? (result.signal as NodeJS.Signals | null) });
}
