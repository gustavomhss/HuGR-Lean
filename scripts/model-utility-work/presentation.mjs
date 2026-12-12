/**
 * Explicit installed-API evaluation bridge; it never executes a captured command or reads a task file.
 * One JSON request on stdin, one JSON result on stdout. args/metadata are opaque JSON objects.
 * present: {op, arm: "native"|"lean", tool: "read"|"bash", args, metadata, streams}
 * streams is {output: string} for read or {stdout: string, stderr: string} for bash.
 * recall: {op, id, lines? OR find?}. Both arms use the same real RawStore and recall tool.
 * Configuration is only raw.directory. Package TTL/size/eviction and presentation defaults remain
 * unchanged: direct RawStore uses its defaults; the default plugin keeps its summarize-mode defaults.
 * Common capture IDs and package-generated receipt IDs may differ; neither is rewritten or optimized.
 */
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const describe = text => ({ sha256: createHash("sha256").update(text, "utf8").digest("hex"), bytes: Buffer.byteLength(text, "utf8") });
const receipt = text => /\n\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(text)?.[1];
function ensure(condition, message) { if (!condition) throw new TypeError(message); }
function keys(value, allowed, required = allowed) {
  ensure(record(value), "Expected a JSON object");
  ensure(Object.keys(value).every(key => allowed.includes(key)), "Unexpected request field");
  ensure(required.every(key => Object.hasOwn(value, key)), "Missing request field");
}

function validate(request) {
  ensure(record(request), "Request must be a JSON object");
  if (request.op === "present") {
    keys(request, ["op", "arm", "tool", "args", "metadata", "streams"]);
    ensure(request.arm === "native" || request.arm === "lean", "arm must be native or lean");
    ensure(request.tool === "read" || request.tool === "bash", "tool must be read or bash");
    ensure(record(request.args) && record(request.metadata), "args and metadata must be JSON objects");
    const channels = request.tool === "read" ? ["output"] : ["stdout", "stderr"];
    keys(request.streams, channels);
    ensure(channels.every(channel => typeof request.streams[channel] === "string"), "Every stream must be text");
    return channels;
  }
  if (request.op === "recall") {
    keys(request, ["op", "id", "lines", "find"], ["op", "id"]);
    ensure(typeof request.id === "string", "id must be a string");
    ensure(!Object.hasOwn(request, "lines") || typeof request.lines === "string", "lines must be a string");
    ensure(!Object.hasOwn(request, "find") || typeof request.find === "string", "find must be a string");
    ensure(!(Object.hasOwn(request, "lines") && Object.hasOwn(request, "find")), "find and lines are mutually exclusive");
    return [];
  }
  throw new TypeError("op must be present or recall");
}

async function installedExports(packageDir) {
  ensure(typeof packageDir === "string" && packageDir.length > 0, "packageDir is required");
  const root = await realpath(packageDir);
  const manifest = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  ensure(manifest.name === "hugr-lean" && record(manifest.exports), "Expected the installed hugr-lean package");
  async function publicEntry(name) {
    const target = manifest.exports[name]?.import;
    ensure(typeof target === "string" && target.startsWith("./dist/") && !target.split("/").includes(".."), `Missing public import export ${name}`);
    const entry = await realpath(resolve(root, target));
    ensure(entry.startsWith(root + sep), "Package export escapes its installation");
    return import(pathToFileURL(entry).href);
  }
  const [main, raw] = await Promise.all([publicEntry("."), publicEntry("./raw")]);
  ensure(typeof main.default === "function" && typeof raw.RawStore === "function", "Installed public API is unavailable");
  return { plugin: main.default, RawStore: raw.RawStore };
}

/** Public package entrypoints only: no hand-assembled conservative/summarize pipeline. */
export async function createPresenter({ packageDir, rawDir }) {
  ensure(typeof rawDir === "string" && rawDir.length > 0, "rawDir is required");
  const { plugin, RawStore } = await installedExports(packageDir);
  const directory = resolve(rawDir), store = new RawStore({ directory });
  const hooks = await plugin({}, { raw: { directory } });
  const after = hooks["tool.execute.after"], recall = hooks.tool?.lean_recall;
  ensure(typeof after === "function" && typeof recall?.execute === "function", "Installed presentation/recall API is unavailable");

  async function verified(id, original) {
    const restored = await store.get(id);
    ensure(restored === original && Buffer.from(restored, "utf8").equals(Buffer.from(original, "utf8")), "Raw readback differs from the original capture");
    return { id, ...describe(restored) };
  }
  return async request => {
    const channels = validate(request);
    if (request.op === "recall") {
      const { op, ...selection } = request;
      // Reuse the installed recall tool, including its validation and unavailable result.
      const text = await recall.execute(selection), id = request.id.trim();
      const original = await store.get(id);
      return { ...request, id, available: original !== undefined, text,
        raw: original === undefined ? null : { id, ...describe(original) }, view: describe(text) };
    }
    const streams = {}, receiptIds = [];
    for (const channel of channels) {
      const original = request.streams[channel];
      const raw = await verified(await store.put(original), original);
      let text = original;
      if (request.arm === "lean") {
        const input = { tool: request.tool, args: structuredClone(request.args) };
        const output = { output: original, metadata: structuredClone(request.metadata) };
        await after(input, output);
        ensure(JSON.stringify(input.args) === JSON.stringify(request.args) &&
          JSON.stringify(output.metadata) === JSON.stringify(request.metadata), "Presentation changed execution facts");
        ensure(typeof output.output === "string", "Presentation must remain text");
        text = output.output;
        ensure(text === original || Buffer.byteLength(text, "utf8") < raw.bytes, "Installed presentation expanded the capture");
        const generatedId = receipt(text);
        // A literal receipt already in source is content, not a new storage claim by the package.
        if (generatedId && generatedId !== receipt(original)) {
          await verified(generatedId, original);
          receiptIds.push(generatedId);
        }
      }
      streams[channel] = { text, raw, view: describe(text), changed: text !== original };
    }
    return { op: "present", arm: request.arm, tool: request.tool,
      args: structuredClone(request.args), metadata: structuredClone(request.metadata), streams, receiptIds };
  };
}

function cliOptions(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index], value = argv[index + 1];
    ensure(["--package-dir", "--raw-dir"].includes(key) && !Object.hasOwn(values, key) &&
      typeof value === "string" && value.length > 0 && !value.startsWith("--"), "Use --package-dir DIR --raw-dir DIR exactly once");
    values[key] = value;
  }
  ensure(Object.keys(values).length === 2, "Both --package-dir and --raw-dir are required");
  return { packageDir: values["--package-dir"], rawDir: values["--raw-dir"] };
}

async function main() {
  let request;
  try {
    const options = cliOptions(process.argv.slice(2)), chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    request = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
    validate(request);
    const present = await createPresenter(options);
    process.stdout.write(JSON.stringify(await present(request)) + "\n");
  } catch (error) {
    process.stdout.write(JSON.stringify({ op: typeof request?.op === "string" ? request.op : null,
      error: { name: error instanceof Error ? error.name : "Error", message: error instanceof Error ? error.message : String(error) } }) + "\n");
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
