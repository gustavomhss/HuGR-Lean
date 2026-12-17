#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { filter } from "../core/index.js";
import { filterStructured } from "../core/structured.js";
import { filterAutomatic } from "../core/automatic.js";
import { structuredFormats, type StructuredFormat } from "../core/structured-types.js";
import { profiles } from "../profiles/index.js";
import { RawStore, defaultRawDirectory } from "../raw/index.js";
import { recallQuery } from "../raw/recall-query.js";
import { ghActionsRawDirectory, ghActionsRecallId } from "./gh-actions-recovery.js";

// Match the core's default admission limit; larger streams retain every byte.
const INPUT_LIMIT = 4 * 1024 * 1024;
type FilterArguments = { command: string; format?: StructuredFormat; scopeRef?: string; exitCode: number | undefined; complete: boolean; terminal: boolean; receipt?: boolean };

function flags(args: string[], values: readonly string[], switches: readonly string[] = []): Map<string, string | true> {
  const result = new Map<string, string | true>();
  for (let i = 0; i < args.length; i++) {
    const name = args[i]!;
    if (result.has(name)) throw new Error(`Duplicate option: ${name}`);
    if (switches.includes(name)) result.set(name, true);
    else if (values.includes(name)) {
      const value = args[++i];
      if (value === undefined || value === "" || (name !== "--find" && name !== "--test" && value.startsWith("--"))) throw new Error(`Missing value for ${name}`);
      result.set(name, value);
    } else throw new Error(`Unknown option: ${name}`);
  }
  return result;
}

function filterArguments(args: string[]): FilterArguments {
  const options = flags(args, ["--command", "--exit-code", "--format", "--scope-ref"], ["--complete", "--terminal-rendered", "--receipt"]);
  const command = options.get("--command"), exit = options.get("--exit-code");
  const format = options.get("--format"), scopeRef = options.get("--scope-ref");
  if (format !== undefined) {
    if (typeof format !== "string" || !structuredFormats.includes(format as StructuredFormat)) throw new Error("--format must be a supported structured format");
    if (command !== undefined || options.has("--terminal-rendered")) throw new Error("--format cannot be combined with --command or --terminal-rendered");
    if (format === "accessibility-scope" ? typeof scopeRef !== "string" : scopeRef !== undefined) throw new Error("--scope-ref is required exclusively for accessibility-scope");
  } else {
    if (typeof command !== "string") throw new Error("filter requires --command <literal command>");
    if (scopeRef !== undefined) throw new Error("--scope-ref is required exclusively for accessibility-scope");
  }
  if (exit !== undefined && (typeof exit !== "string" || !/^\d+$/.test(exit) || !Number.isSafeInteger(Number(exit)))) {
    throw new Error("--exit-code must be a nonnegative safe integer");
  }
  return { command: typeof command === "string" ? command : "",
    ...(typeof format === "string" ? { format: format as StructuredFormat } : {}),
    ...(typeof scopeRef === "string" ? { scopeRef } : {}), exitCode: exit === undefined ? undefined : Number(exit),
    complete: options.has("--complete"), receipt: options.has("--receipt"), terminal: options.has("--terminal-rendered") };
}

function write(data: string | Uint8Array): Promise<void> {
  return new Promise((resolve, reject) => {
    process.stdout.write(data, (error) => error ? reject(error) : resolve());
  });
}

async function filterStdin(options: FilterArguments): Promise<void> {
  const chunks: Buffer[] = [];
  let size = 0;
  let streaming = !options.complete || options.exitCode !== 0;
  const flush = async () => {
    for (const chunk of chunks.splice(0)) await write(chunk);
  };
  try {
    for await (const value of process.stdin) {
      const chunk = value as Buffer;
      if (!streaming && chunk.length > INPUT_LIMIT - size) {
        streaming = true;
        await flush();
      }
      if (streaming) await write(chunk);
      else { chunks.push(chunk); size += chunk.length; }
    }
  } catch (error) {
    if (!streaming) await flush();
    throw error;
  }
  if (streaming) return;
  if (options.receipt) process.stderr.on("error", () => { process.exitCode = 1; });
  await write(await presentOutput(Buffer.concat(chunks, size), options));
}

async function presentOutput(original: Buffer, options: FilterArguments): Promise<string | Buffer> {
  let output: string | Buffer = original;
  try {
    // Fatal decoding prevents malformed UTF-8 from being silently replaced. Keep BOMs.
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
    const termination = options.exitCode === undefined ? { kind: "unknown" as const } : { kind: "exited" as const, code: options.exitCode };
    const completeness = options.complete ? "complete" : "unknown";
    const result = options.format ? filterStructured({ format: options.format, output: text, termination, completeness,
      ...(options.scopeRef === undefined ? {} : { scopeRef: options.scopeRef }) }) : options.terminal ? filter({ source: "shell", command: options.command, output: text,
      termination, completeness, presentation: "terminal-rendered" }) : filterAutomatic({ source: "native", tool: "bash", args: { command: options.command },
      output: text, metadata: { exit: options.exitCode, truncated: !options.complete }, status: options.exitCode === 0 ? "success" : "unknown", completeness });
    if (result.status === "reduced" || result.status === "normalized") {
      const id = await new RawStore().putVerified(text);
      if (options.receipt) {
        const recall = `hugr-lean recall ` + id;
        const line = JSON.stringify({ id, recall, help: "hugr-lean recall --help" });
        await new Promise<void>((resolve, reject) => {
          process.stderr.write(line + "\n", error => error ? reject(error) : resolve());
        });
      }
      output = result.replacement;
    }
  } catch {
    // Decoding or filtering failures retain the original bytes.
  }
  return output;
}

async function version(): Promise<string> {
  const manifest: unknown = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  if (typeof manifest !== "object" || manifest === null || !("version" in manifest) || typeof manifest.version !== "string") {
    throw new Error("Package version unavailable");
  }
  return manifest.version;
}

async function raw(args: string[]): Promise<void> {
  const [action, ...rest] = args;
  if (action !== "list" && action !== "get" && action !== "purge") throw new Error("Usage: hugr-lean raw list|get ID|purge [--directory path]");
  const id = action === "get" ? rest.shift() : undefined;
  if (action === "get" && (id === undefined || id.startsWith("--"))) throw new Error("raw get requires an identifier");
  const directory = flags(rest, ["--directory"]).get("--directory");
  const store = new RawStore(typeof directory === "string" ? { directory } : {});
  if (action === "list") await write(`${JSON.stringify(await store.list())}\n`);
  else if (action === "purge") await store.purge();
  else {
    const text = await store.get(id!);
    if (text === undefined) { process.exitCode = 2; process.stderr.write("unavailable\n"); }
    else await write(text);
  }
}

const recallUsage = "hugr-lean recall ID [--lines A-B | --find TEXT | --test NAME | --errors | --slowest N | --around LINE] [--context N] [--directory PATH]";
const recovery = {
  list: "hugr-lean raw list", receipt: "filter --receipt", help: "hugr-lean recall --help",
  query: recallUsage,
};

async function recall(args: string[]): Promise<void> {
  if (args.length === 1 && args[0] === "--help") {
    return write([recallUsage, "Use the verified ID from filter --receipt (stderr), a footer or hugr-lean raw list.",
      "Choose one selector. No selector returns the whole original. --lines selects exact 1-based inclusive lines.",
      "--find TEXT and --test NAME match literal case-sensitive substrings. --errors locates diagnostic markers.",
      "--around LINE uses original line numbers. --context 0-100 sets surrounding rows for these searches (default 2).",
      "--slowest 1-10 ranks timed Node TAP, Node spec and Go tests in milliseconds.",
      "Search JSON is limited to 10 ranges and 8192 bytes. Check status and truncated. No match does not imply success.",
      ""].join("\n"));
  }
  const id = args.shift();
  if (id === undefined || id.startsWith("--")) throw new Error("Usage: " + recallUsage);
  const options = flags(args, ["--lines", "--find", "--test", "--around", "--context", "--slowest", "--directory"], ["--errors"]);
  const directory = options.get("--directory");
  const numeric = (flag: string) => {
    const value = options.get(flag);
    if (value === undefined) return undefined;
    if (typeof value !== "string" || !/^\d+$/u.test(value)) throw new Error("Invalid integer for " + flag);
    return Number(value);
  };
  const select = recallQuery({ lines: options.get("--lines"), find: options.get("--find"), test: options.get("--test"),
    errors: options.get("--errors"), slowest: numeric("--slowest"), around: numeric("--around"), context: numeric("--context") });
  const ghId = ghActionsRecallId(id);
  const selectedDirectory = typeof directory === "string" ? directory : ghId ? ghActionsRawDirectory() : undefined;
  const text = await new RawStore(selectedDirectory === undefined ? {} : { directory: selectedDirectory }).get(ghId ?? id);
  if (text === undefined) { process.exitCode = 2; process.stderr.write("unavailable\n"); }
  else await write(select(text));
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  // Opening a Node stdout stream can set O_NONBLOCK on the underlying pipe. Keep it unopened across launch.
  const processOnly = command === "on" && args[0] === "--process";
  if (command !== "launch" && !processOnly) process.stdout.on("error", () => { process.exitCode = 1; });
  if (command === "doctor" && args[0] === "--agent") {
    if (args.length > 2 || args.length === 2 && args[1] !== "--json") throw new Error("Usage: hugr-lean doctor --agent [--json]");
    const { diagnoseAgent, describeAgent } = await import("./agent-check.js");
    const report = await diagnoseAgent();
    await write((args[1] ? JSON.stringify({ ...report, recovery }) : describeAgent(report) +
      "\nSaved originals: filter --receipt prints the ID on stderr. Use hugr-lean raw list or " + recovery.help + ".\n" + recovery.query) + "\n");
  } else if (command === "--version" || command === "version" || command === "doctor") {
    if (args.length) throw new Error(`Unexpected arguments for ${command}`);
    const current = await version();
    if (command === "doctor") await write(`${JSON.stringify({ version: current, node: process.version,
      profiles: profiles.map((profile) => profile.id), defaultRawDirectory: defaultRawDirectory(), pluginURL: new URL("../index.js", import.meta.url).href })}\n`);
    else await write(`${current}\n`);
  } else if (command === "mcp") {
    if (args.length === 1 && args[0] === "--help") return write("Usage: hugr-lean mcp\nServe lean_recall over stdio for a trusted local MCP client. No shell activation required.\n");
    if (args.length) throw new Error("Usage: hugr-lean mcp");
    await (await import("./mcp.js")).serve(await version(), write);
  } else if (command === "omni") {
    if (args[0] !== "--" || !args[1]) throw new Error("Usage: hugr-lean omni -- <program> [args...]");
    const { execute } = await import("./omni-executor.js");
    await execute(args.slice(1), INPUT_LIMIT, (bytes, literal) =>
      presentOutput(bytes, { command: literal, exitCode: 0, complete: true, terminal: false }));
  } else if (command === "filter") await filterStdin(filterArguments(args));
  else if (command === "recover" && args[0] === "kubectl-pods-json-v2") await (await import("./kubectl-pods-json-v2-recover.js")).recoverKubectlPodsJsonV2(args);
  else if (command === "recover") await (await import("./kubectl-pods-json-recover.js")).recoverKubectlPodsJson(args);
  else if (command === "uninstall") await write(await (await import("./uninstall.js")).uninstall(args));
  else if (command === "raw") await raw(args);
  else if (command === "recall") await recall(args);
  else if (command === "launch" || processOnly) (await import("./launch.js")).launch(processOnly ? args.slice(1) : args);
  else if (command === "status" && args.length === 1 && args[0] === "--json") {
    const { currentActivation } = await import("./global.js");
    await write(JSON.stringify(currentActivation()) + "\n");
  }
  else if (command === "terminal" || (command === "on" && args[0] === "--terminal")) {
    const { globalActivation } = await import("./global.js");
    const run = (await import("./session.js")).prepareTerminalSession(command === "on" ? args.slice(1) : args);
    if (command === "on") await globalActivation("on", []);
    else if ((await import("./global.js")).currentActivation().scope !== "global") {
      throw new Error("Turn Lean on before starting a managed terminal session. Git-scoped activation excludes managed terminals.");
    }
    process.exitCode = await run();
  }
  else if (command === "on" || command === "off" || command === "status") {
    const { globalActivation } = await import("./global.js");
    const state = await globalActivation(command, args);
    await write(`${state}\n`);
    if (state === "on" && process.env.NODE_OPTIONS) {
      process.stderr.write("hugr-lean: NODE_OPTIONS is set. Direct commands like rg keep their original output in this shell. Try the demo in a shell without NODE_OPTIONS.\n");
    }
  }
  else throw new Error("Usage: hugr-lean --version|version|doctor [--agent [--json]]|on [--terminal | --process -- <program> [args...] | --repo [--branch [name]]]|off [--repo]|status [--json]|uninstall [--dry-run] [--purge]|terminal|mcp|omni -- <program> [args...]|launch -- <program> [args...]|filter --command <literal command> [--exit-code <integer>] [--complete] [--terminal-rendered] [--receipt]|recover kubectl-pods-json < view.txt|raw list|get ID|purge [--directory path]|recall --help|recall ID [selector] [--directory path]");
}

main().catch((error: unknown) => {
  process.exitCode = 1;
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
});
