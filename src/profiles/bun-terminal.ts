import { tokenizeCommand } from "../core/command.js";
import { lines } from "../core/lines.js";
import { renderPieces } from "../core/structured-render.js";
import type { Piece, Span } from "../core/types.js";
import { filterBunSession, knownBunSessionLine, matchBunSession, type BunSessionCommand } from "./bun-session.js";

const sgr = /\x1b\[(?:0|1|2|30|31|32|33|34|35|36|37)m/gu;
const strayControl = /[\x00-\x09\x0b-\x1f\x7f-\x9f\p{Cf}\p{Zl}\p{Zp}]/u;
const progress = "  🔒 Saving lockfile... \x1b[26D\x1b[0K";
const lockNotice = "Saved lockfile";
const coloredPass = "\x1b[0m\x1b[32m✓\x1b[0m\x1b[0m\x1b[1m ";
const spacing = /^  (\S+)( {2,})([0-9.]+ \S+)(  )\(entry point\)$/u;
const formatting = new Set(["+ "]);

function visible(raw: string): string | undefined {
  const text = raw.replace(sgr, "");
  return strayControl.test(text) ? undefined : text;
}

function consoleLine(raw: string, text: string): string {
  return raw.startsWith(coloredPass) && text.startsWith("✓ ") ? "(pass) " + text.slice(2) : text;
}

export function knownBunTerminalLine(command: BunSessionCommand, raw: string): boolean {
  if (command === "install" && (raw === progress || raw === lockNotice)) return true;
  const text = visible(raw);
  if (text === undefined) return false;
  return command === "test"
    ? knownBunSessionLine(command, "stderr", consoleLine(raw, text)) || knownBunSessionLine(command, "stdout", text)
    : knownBunSessionLine(command, "stdout", text);
}

export function bunTerminalReport(command: string, operation: BunSessionCommand) {
  return {
    knownLine: (line: string) => knownBunTerminalLine(operation, line),
    reduce: (output: string) => filterBunTerminal(command, output, 0, true),
  };
}

function visibleSpaces(raw: string, positions: ReadonlySet<number>): number[] {
  const removed: number[] = [];
  let column = 0, start = 0;
  for (const escape of [...raw.matchAll(sgr), { index: raw.length, 0: "" }]) {
    const index = escape.index ?? raw.length;
    for (let offset = start; offset < index; offset++, column++) {
      if (raw[offset] === " " && positions.has(column)) removed.push(offset);
    }
    start = index + escape[0].length;
  }
  return removed;
}

export function filterBunTerminal(command: string, output: string, code: unknown, complete: boolean): string | undefined {
  const argv = tokenizeCommand(command);
  const operation = argv && matchBunSession(argv);
  if (!operation || code !== 0 || !complete || !output.endsWith("\n") ||
      Buffer.byteLength(output) > 4 * 1024 * 1024) return undefined;
  const ending = output.endsWith("\r\n") ? "\r\n" : "\n";
  const rows = lines(output);
  const clean: string[] = [];
  let transient = -1, savedLock = false;
  for (const [index, row] of rows.entries()) {
    const raw = output.slice(row.span[0], row.span[1]);
    if (!raw.endsWith(ending) || (ending === "\n" && raw.endsWith("\r\n"))) return undefined;
    if (operation === "install" && index === 1) {
      if (row.text === progress) { transient = index; continue; }
      if (row.text === lockNotice) { savedLock = true; continue; }
    }
    const text = visible(row.text);
    if (text === undefined) return undefined;
    clean.push(operation === "test" ? consoleLine(row.text, text) : text);
  }

  // The PTY joins both streams. Bind the recognized terminal form to the same
  // complete report/count checks used by the separated stream profiles.
  if (operation === "install" && transient >= 0 && clean[1] !== "") clean.splice(1, 0, "");
  const streams = operation === "test"
    ? { stdout: clean[0] + "\n", stderr: clean.slice(1).join("\n") + "\n" }
    : { stdout: clean.join("\n") + "\n", stderr: savedLock ? lockNotice + "\n" : "" };
  if (!filterBunSession(command, streams, code, complete)) return undefined;

  const pieces: Piece[] = [], required: Span[] = [];
  function keep(start: number, end: number): void {
    if (start >= end) return;
    const span: Span = [start, end];
    pieces.push(span);
    required.push(span);
  }
  for (const [index, { text, span: [start, end] }] of rows.entries()) {
    if (operation === "install") {
      if (index === transient || text === "") continue;
    } else if (operation === "test") {
      if (text.startsWith(coloredPass)) {
        // Adjacent identical SGR resets have the same terminal effect as one.
        keep(start, start + "\x1b[0m\x1b[32m✓\x1b[0m".length);
        keep(start + "\x1b[0m\x1b[32m✓\x1b[0m\x1b[0m".length, end);
        continue;
      }
      if (text.startsWith("(pass) ")) {
        pieces.push({ text: "+ " });
        keep(start + "(pass) ".length, end);
        continue;
      }
    } else {
      if (text === "") continue;
      const match = spacing.exec(clean[index]!);
      if (match) {
        const nameEnd = 2 + match[1]!.length;
        const sizeEnd = nameEnd + match[2]!.length + match[3]!.length;
        const remove = new Set([0, 1, sizeEnd]);
        for (let space = 1; space < match[2]!.length; space++) remove.add(nameEnd + space);
        let offset = start;
        for (const removed of visibleSpaces(text, remove)) {
          keep(offset, start + removed);
          offset = start + removed + 1;
        }
        keep(offset, end);
        continue;
      }
    }
    keep(start, end);
  }
  const result = renderPieces(output, pieces, required, formatting);
  return Buffer.byteLength(result) < Buffer.byteLength(output) ? result : undefined;
}
