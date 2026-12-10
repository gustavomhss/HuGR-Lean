// Independent reader: never imports the Docker encoder.
import { byteSize, integer, MAX_BYTES, requireShape, wellFormed } from "./work.js";

const headers = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
const fields = ["ID", ...headers.slice(1)];
const guide = "ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";

export function decodeStructuralDocker(view: string): { raw: string; tsv: string } {
  requireShape(typeof view === "string" && wellFormed(view) && view.endsWith("\n") && byteSize(view) <= MAX_BYTES);
  let expanded = 0;
  function reserve(part: string): string {
    expanded += byteSize(part);
    requireShape(expanded <= MAX_BYTES, "expanded byte budget");
    return part;
  }
  const lines = view.slice(0, -1).split("\n");
  const head = /^Docker ([1-9][0-9]*) rows (LF|CRLF)$/.exec(lines.shift() ?? "");
  requireShape(head);
  const n = Number(head[1]);
  requireShape(integer(n) && n <= 256);
  requireShape(lines.shift() === guide);
  const at = lines.findIndex(x => x === "Data" || x.startsWith("Data\t"));
  requireShape(at >= 0);
  const dataHeader = lines[at]!.split("\t").slice(1);
  requireShape(dataHeader.length <= 128 && dataHeader.every((s, i) => s === "s" + (i + 1)));
  const data = lines.slice(at + 1).map(line => line.split("\t"));
  requireShape(data.length === (dataHeader.length ? n : 0));
  requireShape(data.every(r => r.length === dataHeader.length && r.every(s => /^[\x20-\x7e]*$/.test(s))));
  const matrix = Array.from({ length: n }, () => new Array<string | undefined>(7).fill(undefined));
  const used = new Set<number>();

  function indices(selector: string | undefined): number[] {
    if (selector === undefined) return Array.from({ length: n }, (_, i) => i);
    const seq = /^([0-9]+)\/([1-9][0-9]*)$/.exec(selector);
    if (seq) {
      const start = Number(seq[1]), step = Number(seq[2]);
      requireShape(integer(start) && start < n && integer(step) && step <= n);
      return Array.from({ length: n }, (_, i) => i).filter(i => i >= start && (i - start) % step === 0);
    }
    requireShape(/^[0-9]+(?:,[0-9]+)*$/.test(selector));
    const arr = selector.split(",").map(Number);
    requireShape(arr.every((x, i) => integer(x) && x < n && (i === 0 || arr[i - 1]! < x)));
    return arr;
  }

  function expand(template: string, i: number): string {
    return template.split(/(\{[^{}]+\})/).map(part => {
      if (!part.startsWith("{")) { requireShape(!/[{}]/.test(part)); return part; }
      requireShape(part.endsWith("}"));
      const key = part.slice(1, -1), slot = /^s([1-9][0-9]*)$/.exec(key);
      if (slot) {
        const col = Number(slot[1]) - 1;
        requireShape(integer(col) && col < dataHeader.length);
        used.add(col);
        return data[i]![col]!;
      }
      const m = /^(?:(-?[0-9]+)\*)?i([+-][0-9]+)?(?:%([1-9][0-9]*))?(?::([1-9][0-9]*))?$/.exec(key);
      requireShape(m, "unknown placeholder");
      const a = m[1] === undefined ? 1 : Number(m[1]), b = Number(m[2] ?? 0);
      const mod = Number(m[3] ?? 0), w = Number(m[4] ?? 0);
      requireShape([a, b, mod, w].every(integer) && w <= 16);
      let v = a * i + b;
      requireShape(integer(v) && v >= 0);
      if (mod) v %= mod;
      return String(v).padStart(w, "0");
    }).map(reserve).join("");
  }
  for (const line of lines.slice(0, at)) {
    const m = /^([A-Z]+)(?:@([^=]+))?=(.*)$/.exec(line);
    requireShape(m && fields.includes(m[1]!));
    const col = fields.indexOf(m[1]!);
    for (const i of indices(m[2])) {
      requireShape(matrix[i]![col] === undefined, "duplicate field");
      matrix[i]![col] = expand(m[3]!, i);
    }
  }
  requireShape(matrix.every(row => headers.every((_, i) => typeof row[i] === "string" && /^[\x20-\x7e]*$/.test(row[i]!))), "missing or invalid field");
  requireShape(used.size === dataHeader.length, "unused data slot");
  const rows = [headers, ...matrix.map(row => row.map(s => s!))];
  const eol = head[2] === "LF" ? "\n" : "\r\n";
  const widths = headers.map((_, i) => Math.max(10, ...rows.map(r => r[i]!.length + 3)));
  const paddedBytes = rows.reduce((sum, r) => sum + widths.slice(0, 6).reduce((a, b) => a + b, 0) + r[6]!.length + eol.length, 0);
  requireShape(paddedBytes <= MAX_BYTES, "padded byte budget");
  return {
    raw: rows.map(r => r.map((v, i) => i === 6 ? v : v.padEnd(widths[i]!)).join("")).join(eol) + eol,
    tsv: rows.map(r => r.join("\t")).join(eol) + eol,
  };
}
