import type { Line, Span } from "../core/types.js";

export interface TaskPayload {
  readonly span: Span;
  readonly text: string;
}

const reporter = /^ℹ tsdown v\d+\.\d+\.\d+ powered by rolldown v\d+\.\d+\.\d+$/u;
const decimal = String.raw`\d+\.\d{2}`;
const unit = "(?:kB|MB)";
const amount = `(${decimal}) (${unit})`;
const format = String.raw`(?:\[(CJS|ESM|IIFE|UMD)\] )?`;
const file = new RegExp(`^ℹ ${format}(?:dist|build)/[\\w./@+~-]+ +${amount}(?: +│ gzip: +${decimal} ${unit})? *$`, "u");
const total = new RegExp(`^ℹ ${format}(\\d+) files?, total: ${amount} *$`, "u");
const inventoryLine = /^ℹ (?:\[[^\]]+\] )?(?:\S+\/|\d+ files?\b)/u;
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
  let foreground = false;
  let background = false;
  for (const match of output.matchAll(sgr)) {
    const parameters = match[1]!;
    if (!style.test(parameters)) return false;
    if (parameters === "" || parameters === "0") {
      foreground = background = false;
      continue;
    }
    const color = parameters.split(";", 1)[0]!;
    if (/^(?:3[0-9]|9[0-7])$/u.test(color)) foreground = color !== "39";
    if (/^(?:4[0-9]|10[0-7])$/u.test(color)) background = color !== "49";
    // Terminal palettes can map different color codes to the same color.
    if (foreground && background) return false;
  }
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

/** Invert the kB/MB display used by tsdown 0.22's artifact reporter. */
function displayedBytes(value: string, unit: string): readonly [number, number] | undefined {
  const kilobytes = unit === "kB";
  const multiplier = kilobytes ? 1_000 : 1_000_000;
  const numerator = Number(value.replace(".", "")) * multiplier;
  if (!Number.isSafeInteger(2 * numerator + multiplier)) return;
  let lower = Math.max(kilobytes ? 0 : 1_000_001, Math.ceil((2 * numerator - multiplier) / 200));
  let upper = Math.floor((2 * numerator + multiplier) / 200);
  if (kilobytes) upper = Math.min(upper, 1_000_000);
  if (lower > upper) return;
  // A tie can round up or down in toFixed, depending on the binary representation.
  // Interior byte counts are strictly within the rounding interval.
  const shown = Number(value);
  if (Number((lower / multiplier).toFixed(2)) !== shown) lower++;
  if (Number((upper / multiplier).toFixed(2)) !== shown) upper--;
  if (lower <= upper) return [lower, upper];
}

/** Validate the whole inventory before deleting any contiguous output table. */
export function turboArtifactRows(rows: readonly TaskPayload[]): Set<number> | undefined {
  const omitted = new Set<number>();
  let inReporter = false;
  let building = false;
  let pending: number[] = [];
  let table: number[] = [];
  let format: string | undefined;
  let lower = 0;
  let upper = 0;
  let interleaved = false;
  for (const row of rows) {
    if (reporter.test(row.text)) {
      if (building) return;
      inReporter = true;
    } else if (inReporter && row.text === "ℹ Build start") {
      if (building) return;
      building = true;
      pending = [];
    }
    if (!building) continue;
    const entry = file.exec(row.text);
    if (entry) {
      const bytes = displayedBytes(entry[2]!, entry[3]!);
      if (!bytes || (table.length > 0 && format !== entry[1])) return;
      format = entry[1];
      table.push(row.span[0]);
      lower += bytes[0];
      upper += bytes[1];
      if (!Number.isSafeInteger(upper)) return;
      continue;
    }
    const summary = total.exec(row.text);
    if (summary) {
      const bytes = displayedBytes(summary[3]!, summary[4]!);
      if (!bytes || summary[1] !== format || Number(summary[2]) !== table.length ||
          lower > bytes[1] || upper < bytes[0]) return;
      // Diagnostics can interrupt the artifact writer. Validate that table too
      // and preserve every row when the artifact lines are interleaved.
      if (!interleaved) for (const offset of table) pending.push(offset);
      table = [];
      format = undefined;
      lower = upper = 0;
      interleaved = false;
      continue;
    }
    if (inventoryLine.test(row.text)) return;
    if (done.test(row.text)) {
      if (table.length > 0) return;
      for (const offset of pending) omitted.add(offset);
      building = false;
      inReporter = false;
    } else if (table.length > 0) {
      interleaved = true;
    }
  }
  if (!building) return omitted;
}
