import { accessSync, closeSync, constants, openSync, readSync, statSync } from "node:fs";
import { basename, isAbsolute } from "node:path";
import { ghActionsTerminalReport } from "./gh-actions.js";

/** Restrict the hook to a closed spelling, with the existing native argv matcher as authority. */
export function literalGhArguments(command: unknown): string[] | undefined {
  if (typeof command !== "string" || command.length > 4096 ||
      !/^gh(?: [A-Za-z0-9_./=:-]+)+$/u.test(command)) return;
  const args = command.split(" ").slice(1);
  if (ghActionsTerminalReport(args)) return args;
}

/** Explicit configuration selects a native executable, not a shell function or script. */
export function nativeGh(path: string): boolean {
  if (!isAbsolute(path) || basename(path) !== "gh" || /[\x00-\x1f\x7f]/u.test(path)) return false;
  let fd: number | undefined;
  try {
    accessSync(path, constants.X_OK);
    if (!statSync(path).isFile()) return false;
    fd = openSync(path, "r");
    const magic = Buffer.alloc(4);
    return readSync(fd, magic, 0, 4, 0) === 4 && magic.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]));
  } catch { return false; }
  finally { if (fd !== undefined) closeSync(fd); }
}
