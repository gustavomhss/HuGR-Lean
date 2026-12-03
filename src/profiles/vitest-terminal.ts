import { lines } from "../core/lines.js";
import { terminalText, withoutPadding } from "./tool-terminal-layout.js";

const cursor = /^(?:\x1b\[(?:\?25[hl]|\?2026[hl]|1A|K))+/u;
const startCursor = "\x1b[?25l";
const endCursor = "\x1b[?25h";
const syncEnd = "\x1b[?2026l";
const time = String.raw`\d+(?:\.\d+)?(?:ms|s)`;
const clock = String.raw`(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d`;
const stage = String.raw`(?:transform|setup|collect|import|tests|environment|prepare|worker|teardown|typecheck) (?:100|[1-9]?\d)%`;
const suite = new RegExp(`^ ✓ (.+) \\(([1-9]\\d*) tests?\\) (${time})$`, "u");
const current = [
  /^ ❯ \S.* (?:\[queued\]|\d+\/\d+)$/u,
  /^ Test Files \d+ passed \(\d+\)$/u,
  /^ {6}Tests \d+ passed \(\d+\)$/u,
  new RegExp(`^ {3}Start at ${clock}$`, "u"),
  new RegExp(`^ {3}Duration ${time}$`, "u"),
];
const final = [
  /^ Test Files {2}([1-9]\d*) passed \(([1-9]\d*)\)$/u,
  /^ {6}Tests {2}([1-9]\d*) passed \(([1-9]\d*)\)$/u,
  new RegExp(`^ {3}Start at {2}${clock}$`, "u"),
  new RegExp(`^ {3}Duration {2}${time}(?: \\(${stage}(?:, ${stage})*\\))?$`, "u"),
];

function visible(raw: string): string | undefined {
  return terminalText(raw.replace(cursor, ""));
}

function onlyCursor(raw: string): boolean {
  return cursor.exec(raw)?.[0] === raw;
}

function count(row: string, pattern: RegExp): number | undefined {
  const match = pattern.exec(row);
  if (!match || match[1] !== match[2]) return;
  const value = Number(match[1]);
  return Number.isSafeInteger(value) ? value : undefined;
}

export function vitestTerminalReport(version: string) {
  const banner = ` RUN  v${version} /`;
  const regular = (text: string) => text === "" || suite.test(text) || current.some(pattern => pattern.test(text));
  return {
    holdCompleteLines: true,
    holdPartialLine: onlyCursor,
    knownLine(raw: string): boolean {
      const text = visible(raw);
      return text !== undefined && (text.startsWith(banner) || regular(text) || final.some(pattern => pattern.test(text)));
    },
    forwardLine: (raw: string) => !final[0]!.test(visible(raw) ?? ""),
    // Synchronized redraws become visible when their closing escape arrives;
    // the native formatter can emit that escape without a newline.
    forwardTail: (raw: string) => raw.endsWith(syncEnd) && onlyCursor(raw),
    reduce(output: string): string | undefined {
      const rows = lines(output);
      if (rows[0]?.text !== startCursor || !visible(rows[1]?.text ?? "")?.startsWith(banner)) return;
      const close = rows.at(-1)?.text ?? "";
      if (!close.endsWith(endCursor) || !onlyCursor(close)) return;
      const text = rows.map(row => visible(row.text));
      let end = rows.length - 1;
      while (end > 2 && text[end - 1] === "") end--;
      const summary = end - final.length;
      if (summary < 2 || !final.every((pattern, index) => pattern.test(text[summary + index] ?? ""))) return;
      const files = count(text[summary]!, final[0]!);
      const tests = count(text[summary + 1]!, final[1]!);
      if (!files || !tests || tests < files) return;

      const suites = new Set<string>();
      let executed = 0;
      for (const line of text.slice(2, summary)) {
        if (line === undefined || !regular(line)) return;
        const match = suite.exec(line);
        if (!match) continue;
        if (suites.has(match[1]!)) return;
        suites.add(match[1]!);
        executed += Number(match[2]);
      }
      // The native agent reporter omits suite rows.
      if (suites.size && (suites.size !== files || executed !== tests)) return;

      const begin = rows[summary]!.span[0];
      let compact = output.slice(0, begin);
      for (const { text: raw, span: [start, stop] } of rows.slice(summary, end)) {
        const prefix = cursor.exec(raw)?.[0] ?? "";
        const labelPadding = /^ +/u.exec(visible(raw) ?? "")?.[0].length ?? 0;
        compact += prefix + withoutPadding(raw.slice(prefix.length), index => index < labelPadding);
        compact += output.slice(start + raw.length, stop);
      }
      compact += output.slice(rows[end - 1]!.span[1]);
      return Buffer.byteLength(compact) < Buffer.byteLength(output) ? compact : undefined;
    },
  };
}
