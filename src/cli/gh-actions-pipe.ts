import { accessSync, constants, fstatSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isatty } from "node:tty";
import { isAbsolute } from "node:path";
import { ghActionsTerminalReport } from "./gh-actions.js";
import { nativeGh } from "./gh-actions-codex-literal.js";
import { ghPipeBrokerProgram } from "./gh-actions-pipe-broker.js";
import { replaceProcess } from "./launch.js";

const ruby = "/usr/bin/ruby";
const reducer = fileURLToPath(new URL("./gh-actions-pipe-reducer.js", import.meta.url));

function admitted(gh: string, args: string[]): boolean {
  if (process.platform !== "linux" || !nativeGh(gh) || !ghActionsTerminalReport(args) ||
      [0, 1, 2].some(isatty) || process.env.RUBYOPT || process.env.RUBYLIB) return false;
  try {
    accessSync(ruby, constants.X_OK);
    accessSync(reducer, constants.R_OK);
    const input = fstatSync(0, { bigint: true });
    const nul = statSync("/dev/null", { bigint: true });
    const out = fstatSync(1, { bigint: true }), err = fstatSync(2, { bigint: true });
    return input.isCharacterDevice() && input.rdev === nul.rdev && out.isFIFO() && err.isFIFO() &&
      (out.dev !== err.dev || out.ino !== err.ino);
  } catch { return false; }
}

// Internal entry selected only by an explicitly configured native hook. It is
// not a public automatic shim or a general process execution service.
const [gh, ...args] = process.argv.slice(2);
if (!gh || !isAbsolute(gh)) throw new Error("An absolute native gh path is required");
if (!admitted(gh, args)) replaceProcess(gh, ["gh", ...args], process.env);
// Keep Node stdout/stderr unopened: replacement preserves inherited fd flags.
// The broker, not the reducer, owns both native execution and final delivery.
replaceProcess(ruby, [ruby, "--disable=gems", "-e", ghPipeBrokerProgram, "--",
  process.execPath, reducer, fileURLToPath(new URL("./gh-actions.js", import.meta.url)), gh, ...args], process.env);
