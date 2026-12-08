import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";
import { isAbsolute, resolve } from "node:path";
import { supportsProcessReplacement } from "./launch.js";
import { literalGhArguments, nativeGh } from "./gh-actions-codex-literal.js";

const pipe = fileURLToPath(new URL("./gh-actions-pipe.js", import.meta.url));
const blockedEnv = ["NODE_OPTIONS", "NODE_DEBUG", "NODE_DEBUG_NATIVE", "NODE_REDIRECT_WARNINGS",
  "NODE_V8_COVERAGE", "NODE_CHANNEL_FD", "NODE_UNIQUE_ID", "RUBYOPT", "RUBYLIB"] as const;

function quote(value: string): string {
  return "'" + value.replace(/'/gu, "'\\''") + "'";
}

export type HookPaths = { node: string; pipe: string; gh: string };

/**
 * Opt-in local Linux/Bash hook, not global activation. The native host owns the
 * original tool call and its permissions. Do not change any nonliteral input.
 * Verify actual Bash lookup in the execution shell, not the hook's own PATH.
 */
export function codexGhRewrite(input: unknown, paths: HookPaths): object {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const value = input as Record<string, unknown>;
  if (value.hook_event_name !== "PreToolUse" || value.tool_name !== "Bash" ||
      typeof value.tool_use_id !== "string" || !value.tool_use_id ||
      !value.tool_input || typeof value.tool_input !== "object" || Array.isArray(value.tool_input)) return {};
  const command = (value.tool_input as Record<string, unknown>).command;
  const args = literalGhArguments(command);
  if (!args || typeof command !== "string" || Object.values(paths).some(path =>
      !isAbsolute(path) || /[\x00-\x1f\x7f]/u.test(path))) return {};

  // The selected executable must be precisely the shell's native file lookup.
  // Unknown aliases, functions, PATH winners and runtime options stay native.
  // This is a Bash opt-in; the POSIX guard also declines on sh/zsh.
  const guard = [
    '[ -n "${BASH_VERSION-}" ]',
    '[ "$(builtin type -t gh 2>/dev/null)" = file ]',
    '[ "$(builtin type -p gh 2>/dev/null)" = ' + quote(paths.gh) + ' ]',
    '[ -x ' + quote(paths.node) + ' ]',
    '[ -r ' + quote(paths.pipe) + ' ]',
    '[ -z "' + blockedEnv.map(name => "$" + "{" + name + "-}").join("") + '" ]',
  ].join(" && ");
  const invocation = [paths.node, paths.pipe, paths.gh, ...args].map(quote).join(" ");
  return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow",
    updatedInput: { command: "if " + guard + "; then " + invocation + "; else " + command + "; fi" } } };
}

async function main(): Promise<void> {
  const [gh, ...rest] = process.argv.slice(2);
  let result: object = {};
  if (process.platform === "linux" && supportsProcessReplacement() && gh && !rest.length && nativeGh(gh)) {
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      for await (const value of process.stdin) {
        const chunk = value as Buffer;
        size += chunk.length;
        if (size > 64 * 1024) { process.stdin.destroy(); break; }
        chunks.push(chunk);
      }
      if (size <= 64 * 1024) result = codexGhRewrite(JSON.parse(Buffer.concat(chunks).toString("utf8")),
        { node: process.execPath, pipe, gh });
    } catch { /* Invalid/unavailable hook input leaves the command native. */ }
  }
  process.stdout.write(JSON.stringify(result) + "\n");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  void main().catch(() => { process.exitCode = 1; });
}
