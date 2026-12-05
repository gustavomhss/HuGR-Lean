import type { Line, Span } from "../core/types.js";

export interface TaskPayload {
  readonly span: Span;
  readonly text: string;
}

const reporter = /^ℹ tsdown v\d+\.\d+\.\d+ powered by rolldown v\d+\.\d+\.\d+$/u;
const amount = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)? (?:B|kB|MB|GB)`;
const format = String.raw`(?:\[(CJS|ESM|IIFE|UMD)\] )?`;
const file = new RegExp(`^ℹ ${format}(?:dist|build)/[\\w./@+~-]+ +${amount}(?: +│ gzip: +${amount})? *$`, "u");
const total = new RegExp(`^ℹ ${format}(\\d+) files?, total: ${amount} *$`, "u");
const done = /^✔ Build complete in \d+ms$/u;
const codedWarning = /^(?:\([^()]{1,100} plugin\) )?\[(SOURCEMAP_BROKEN|MIXED_EXPORTS|PLUGIN_TIMINGS|INEFFECTIVE_DYNAMIC_IMPORT)\]/u;
const warning = /^(?:\[WARN\]|WARN\b|⚠|Warning:|\(node:\d+\) (?:\[\w+\] )?\w*Warning:|\d+:\d+ +warning +)/iu;

export function turboWarnings(rows: readonly TaskPayload[]): Map<string, Span> {
  const examples = new Map<string, Span>();
  for (const row of rows) {
    const headline = row.text.trim();
    const code = codedWarning.exec(headline)?.[1];
    if (!code && !warning.test(headline)) continue;
    const key = code ?? headline;
    if (!examples.has(key)) examples.set(key, row.span);
  }
  return examples;
}

const sgr = /\x1b\[([\d;]*)m/gu;

// Styles that can hide text (conceal, blink, reverse) cannot be copied into a plain preview,
// even when inherited from an earlier row rather than written on the warning itself.
export function readableTurboWarnings(output: string): boolean {
  const style = /^(?:|0|1|2|3|4|9|21|22|23|24|29|3[0-7]|39|4[0-7]|49|9[0-7]|10[0-7]|(?:38|48);(?:5;\d+|2;\d+;\d+;\d+))$/u;
  for (const match of output.matchAll(sgr)) if (!style.test(match[1]!)) return false;
  return true;
}


/** Only drop lines whose controls leave the incoming foreground and intensity unchanged. */
export function removableTurboStyles(rows: readonly Line[]): Set<number> {
  const removable = new Set<number>();
  let defaultForeground = false;
  let defaultIntensity = false;
  for (const row of rows) {
    const enteredDefaultForeground = defaultForeground;
    const enteredDefaultIntensity = defaultIntensity;
    let foreground = false, intensity = false, known = true;
    for (const match of row.text.matchAll(sgr)) {
      const code = match[1]!;
      if (/^(?:3[0-7]|39|9[0-7])$/u.test(code)) {
        foreground = true;
        defaultForeground = code === "39";
      } else if (/^(?:1|2|22)$/u.test(code)) {
        intensity = true;
        defaultIntensity = code === "22";
      } else {
        known = false;
        defaultForeground = defaultIntensity = code === "" || code === "0";
      }
    }
    if (known && (!foreground || enteredDefaultForeground && defaultForeground) &&
        (!intensity || enteredDefaultIntensity && defaultIntensity)) removable.add(row.span[0]);
  }
  return removable;
}

/** The original diagnostic keeps its SGR and context. Copy only text into the preview. */
export function warningPreview(output: string, span: Span): Span[] {
  const parts: Span[] = [];
  let start = span[0];
  for (const control of output.slice(...span).matchAll(sgr)) {
    const at = span[0] + control.index;
    if (start < at) parts.push([start, at]);
    start = at + control[0].length;
  }
  if (start < span[1]) parts.push([start, span[1]]);
  return parts;
}

/** Only collapse complete artifact tables in an identified, completed tsdown build. */
export function turboArtifactRows(rows: readonly TaskPayload[]): Set<number> {
  const omitted = new Set<number>();
  let inReporter = false;
  let building = false;
  let pending: number[] = [];
  let runStart = -1;
  let runFormat: string | undefined;
  for (const [index, row] of rows.entries()) {
    if (reporter.test(row.text)) {
      inReporter = true;
      building = false;
      pending = [];
      runStart = -1;
    } else if (inReporter && row.text === "ℹ Build start") {
      building = true;
      pending = [];
      runStart = -1;
    }
    if (!building) continue;
    const entry = file.exec(row.text);
    if (entry) {
      if (runStart === -1) {
        runStart = index;
        runFormat = entry[1];
      } else if (runFormat !== entry[1]) {
        // Leave a mixed table intact even if its final count happens to match.
        runFormat = "";
      }
      continue;
    }
    const summary = total.exec(row.text);
    if (runStart !== -1 && summary && summary[1] === runFormat && Number(summary[2]) === index - runStart) {
      for (let at = runStart; at < index; at++) pending.push(rows[at]!.span[0]);
    }
    runStart = -1;
    if (done.test(row.text)) {
      for (const offset of pending) omitted.add(offset);
      building = false;
      inReporter = false;
    }
  }
  return omitted;
}
