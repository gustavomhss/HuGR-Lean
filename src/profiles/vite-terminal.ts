import { lines } from "../core/lines.js";
import { terminalText, withoutPadding } from "./tool-terminal-layout.js";

const clear = "\x1b[2K\r";
const transformProgress = /^transforming \([1-9]\d*\) \S+$/u;
const renderProgress = /^rendering chunks \([1-9]\d*\)\.\.\.$/u;
const modules = /^✓ [1-9]\d* modules? transformed\.$/u;
const gzipProgress = "computing gzip size...";
function updates(text: string, valid: (part: string) => boolean, done: (part: string) => boolean): boolean {
  const parts = text.split("\r");
  if (parts[0] === "") parts.shift();
  const last = parts.pop();
  return last !== undefined && done(last) && parts.every(valid);
}
const transformed = (text: string) => updates(text, part => transformProgress.test(part), part => modules.test(part));
const rendering = (text: string) => text.startsWith("\r") &&
  updates(text, part => renderProgress.test(part), part => part === gzipProgress);
const size = String.raw`\d+\.\d{2} kB`;
const artifact = new RegExp(`^(\\S+)( +)${size} │ gzip: +${size}$`, "u");
const elapsed = /^✓ built in \d+(?:\.\d+)?(?:ms|s)$/u;

function visible(raw: string): string | undefined {
  const parts = raw.split(clear).map(terminalText);
  return parts.some(part => part === undefined) ? undefined : parts.join("\r");
}

function tableRow(text: string): RegExpExecArray | null {
  return artifact.exec(text.replace(/^\r/u, ""));
}

export function viteTerminalReport(version: string) {
  const banner = `vite v${version} building client environment for production...`;
  const knownLine = (raw: string): boolean => {
    const text = visible(raw);
    return text !== undefined && (text === "" || text === banner || transformed(text) ||
      rendering(text) || !!tableRow(text) || elapsed.test(text));
  };
  return {
    knownLine,
    holdCompleteLines: true,
    forwardLine: (raw: string) => !tableRow(visible(raw) ?? ""),
    forwardTail(raw: string): boolean {
      const text = visible(raw);
      if (!text?.startsWith("\r")) return false;
      return text.slice(1).split("\r").every(part => part === "" || transformProgress.test(part) ||
        renderProgress.test(part) || part === gzipProgress);
    },
    reduce(output: string): string | undefined {
      if (!output.endsWith("\n")) return;
      const rows = lines(output);
      const text = rows.map(row => visible(row.text));
      if (text[0] !== banner || !transformed(text[1] ?? "") || !rendering(text[2] ?? "") ||
          text.at(-2) !== "" || !elapsed.test(text.at(-1) ?? "")) return;
      const artifacts = rows.slice(3, -2);
      if (!artifacts.length) return;
      const paths = new Set<string>();
      let compact = output.slice(0, artifacts[0]!.span[0]);
      for (const row of artifacts) {
        const match = tableRow(visible(row.text) ?? "");
        if (!match || paths.has(match[1]!)) return;
        const name = match[1]!, gap = match[2]!;
        paths.add(name);
        const clearLength = row.text.startsWith(clear) ? clear.length : 0;
        // Only the gap between the original path and size is alignment.
        compact += row.text.slice(0, clearLength) + withoutPadding(row.text.slice(clearLength),
          index => index > name.length && index < name.length + gap.length);
        compact += output.slice(row.span[0] + row.text.length, row.span[1]);
      }
      compact += output.slice(artifacts.at(-1)!.span[1]);
      return Buffer.byteLength(compact) < Buffer.byteLength(output) ? compact : undefined;
    },
  };
}
