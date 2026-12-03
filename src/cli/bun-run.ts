import { framedRunReport, localRunScript } from "./package-script.js";

export function bunRunTerminalReport(args: readonly string[]) {
  if (process.env.BUN_OPTIONS) return;
  const script = localRunScript(args, "bun");
  if (!script) return;
  const { command, report } = script;
  const plain = "$ " + command;
  const colored = "\x1b[0m\x1b[2m\x1b[35m$\x1b[0m \x1b[2m\x1b[1m" + command + "\x1b[0m";
  return framedRunReport(report, [[plain, colored]]);
}
