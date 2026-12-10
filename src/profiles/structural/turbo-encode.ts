// Typed port of #229's bounded fixed-policy Turbo encoder.
import { boundFields, byteSize as size, commonPrefix as prefix, createWorkBudget, MAX_BYTES, requireShape, StructuralRefusal, type WorkBudget } from "./work.js";
import { decodeStructuralTurbo } from "./turbo-decode.js";

type Scalar = string | number;
type Vector = ["v" | "c", ...Scalar[]] | ["r", number, number, number?] | ["@", number];
type Pattern = string | (string | Vector)[] | { g: [number, Vector, Pattern][] };
type Config = { n: number; prefix: string; suffix: string; parts: Pattern[] };
const guide = 'Row i: join parts; strings literal; ["v",...] values (numbers decimal); ["r",start,step,width?] decimal range; ["c",...] cycle; {"g":[[count,indices,pattern],...]} groups (0-based indices); ["@",id] vector alias.';
const cost = (x: Pattern | Vector): number => size(JSON.stringify(x));
function scalar(s: string): Scalar {
  const n = Number(s);
  return Number.isSafeInteger(n) && Math.abs(n) <= 1e12 && String(n) === s ? n : s;
}
function pick<T extends Pattern | Vector>(options: T[]): T {
  return options.reduce((a, b) => cost(b) < cost(a) ? b : a);
}
function vector(values: string[], work: WorkBudget): Vector {
  work.charge(40 * values.reduce((sum, v) => sum + v.length + 1, 0));
  const opts: Vector[] = [["v", ...values.map(scalar)]];
  for (let p = 1; p < Math.min(values.length, 32); p++) {
    if (values.every((v, i) => v === values[i % p])) {
      opts.push(["c", ...values.slice(0, p).map(scalar)]); break;
    }
  }
  if (values.every(v => /^[0-9]{1,16}$/.test(v) && Number.isSafeInteger(Number(v)) && Number(v) <= 1e12)) {
    const start = Number(values[0]), step = values.length === 1 ? 0 : Number(values[1]) - start;
    for (const width of new Set([0, values[0]!.length])) {
      if (values.every((s, i) => s === String(start + i * step).padStart(width, "0")))
        opts.push(width ? ["r", start, step, width] : ["r", start, step]);
    }
  }
  return pick(opts);
}
const suffix = (values: string[]): string => [...prefix(values.map(v => [...v].reverse().join("")))].reverse().join("");
const part = (values: string[], work: WorkBudget): string | Vector => values.every(v => v === values[0]) ? values[0]! : vector(values, work);
const shape = (s: string): string => JSON.stringify(s.split(/([0-9]+)/).filter((_, i) => i % 2 === 0));
function pattern(values: string[], work: WorkBudget, allowGroups = true): Pattern {
  boundFields(values, work);
  if (values.every(v => v === values[0])) return values[0]!;
  const opts: Pattern[] = [[vector(values, work)]];
  const p = prefix(values), q = suffix(values);
  for (const [a, b] of [[p, ""], ["", q], [p, q]] as const) {
    if ((!a && !b) || a.length + b.length > Math.min(...values.map(s => s.length))) continue;
    const inner = values.map(s => s.slice(a.length, s.length - b.length));
    opts.push([...(a ? [a] : []), part(inner, work), ...(b ? [b] : [])]);
  }
  const splits = values.map(v => v.split(/([0-9]+)/));
  if (splits.every(row => row.length === splits[0]!.length && row.every((x, i) => i % 2 === 1 || x === splits[0]![i]))) {
    const parts: (string | Vector)[] = [];
    for (let i = 0; i < splits[0]!.length; i++) {
      const value = part(splits.map(row => row[i]!), work);
      if (value === "") continue;
      if (typeof value === "string" && typeof parts.at(-1) === "string") parts[parts.length - 1] = (parts.at(-1) as string) + value;
      else parts.push(value);
    }
    if (parts.length) opts.push(parts);
  }
  if (allowGroups) {
    const groups = new Map<string, number[]>();
    values.forEach((v, i) => { const key = shape(v); if (!groups.has(key)) groups.set(key, []); groups.get(key)!.push(i); });
    if (groups.size >= 2 && groups.size <= 8 && groups.size < values.length) {
      opts.push({ g: [...groups.values()].map(ids => [ids.length, vector(ids.map(String), work), pattern(ids.map(i => values[i]!), work, false)]) });
    }
  }
  return pick(opts);
}
function render(config: Config, defs: Vector[]): string {
  const lines = ["Turbo " + config.n + " blocks", guide];
  for (const [id, v] of defs.entries()) lines.push("@" + (id + 1) + "=" + JSON.stringify(v));
  lines.push("Prefix=" + JSON.stringify(config.prefix));
  for (const p of config.parts) lines.push("Part=" + JSON.stringify(p));
  lines.push("Suffix=" + JSON.stringify(config.suffix));
  return lines.join("\n") + "\n";
}
function mapVectors(config: Config, fn: (v: Vector) => Vector): Config {
  function mapPattern(p: Pattern): Pattern {
    if (typeof p === "string") return p;
    if (Array.isArray(p)) return p.map(v => typeof v === "string" ? v : fn(v));
    return { g: p.g.map(([n, idx, body]) => [n, fn(idx), mapPattern(body)]) };
  }
  return { ...config, parts: config.parts.map(mapPattern) };
}
function share(initial: Config, work: WorkBudget): string {
  // Preserve property order from the research Config for its deterministic work charge.
  let config = initial, defs: Vector[] = [], view = render(config, defs), best = size(view);
  for (let step = 0; step < 32; step++) {
    // The research config included the fixed kind field; charge its bytes too.
    const shapeSize = JSON.stringify({ kind: "turbo", ...config }).length + JSON.stringify(defs).length + 1;
    work.charge(shapeSize * 4);
    const counts = new Map<string, number>();
    mapVectors(config, v => { if (v[0] !== "@") { const key = JSON.stringify(v); counts.set(key, (counts.get(key) ?? 0) + 1); } return v; });
    let winner: { config: Config; defs: Vector[]; view: string; tokens: number } | undefined;
    for (const [key, n] of counts) {
      if (n < 2 || defs.some(v => JSON.stringify(v) === key)) continue;
      work.charge(shapeSize * 6 + key.length * 2);
      // key originates only from a typed vector produced above.
      const nextDefs = [...defs, JSON.parse(key) as Vector];
      const trial = mapVectors(config, v => JSON.stringify(v) === key ? ["@", nextDefs.length] : v);
      const next = render(trial, nextDefs), tokens = size(next);
      if (tokens < best && (!winner || tokens < winner.tokens)) winner = { config: trial, defs: nextDefs, view: next, tokens };
    }
    if (!winner) break;
    ({ config, defs, view, tokens: best } = winner);
  }
  return view;
}
function propose(raw: string): string | undefined {
  if (typeof raw !== "string" || size(raw) > MAX_BYTES || !raw.endsWith("\n")) return;
  const preflight = raw.split("\n");
  if (preflight.length > 4096 || preflight.some(x => size(x) > 2048) || preflight.filter(x => x.startsWith("::group::")).length > 64) return;
  const work = createWorkBudget();
  const lines = raw.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  requireShape(lines.join("") === raw);
  const start = lines.findIndex(line => /^::group::[^\r\n]+\r?\n$/.test(line));
  if (start < 0) return;
  const blocks: string[][] = [];
  let i = start;
  while (i < lines.length && /^::group::[^\r\n]+\r?\n$/.test(lines[i]!)) {
    const begin = i++;
    while (i < lines.length && !/^::endgroup::\r?\n$/.test(lines[i]!)) {
      if (/^::group::/.test(lines[i]!)) return;
      i++;
    }
    if (i >= lines.length) return;
    blocks.push(lines.slice(begin, ++i));
  }
  if (blocks.length < 2 || blocks.length > 256 || blocks.some(b => b.length !== blocks[0]!.length) || blocks[0]!.length > 1024) return;
  if (lines.slice(i).some(l => /^::(?:group|endgroup)::/.test(l))) return;
  const parts: Pattern[] = [];
  for (let k = 0; k < blocks[0]!.length; k++) {
    const p = pattern(blocks.map(b => b[k]!), work);
    if (typeof p === "string" && typeof parts.at(-1) === "string") parts[parts.length - 1] = (parts.at(-1) as string) + p;
    else parts.push(p);
  }
  const view = share({ n: blocks.length, prefix: lines.slice(0, start).join(""), suffix: lines.slice(i).join(""), parts }, work);
  requireShape(decodeStructuralTurbo(view).raw === raw, "native inverse mismatch");
  return view;
}
export function encodeStructuralTurbo(raw: string): string | undefined {
  try {
    const view = propose(raw);
    if (view && size(view) < size(raw)) return view;
  } catch (error) {
    if (!(error instanceof StructuralRefusal)) throw error;
  }
}
