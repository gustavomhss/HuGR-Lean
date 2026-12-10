// Independent bounded reader for the Turbo vector format. No encoder import.
import { byteSize, integer, MAX_BYTES, requireShape, wellFormed } from "./work.js";

const guide = 'Row i: join parts; strings literal; ["v",...] values (numbers decimal); ["r",start,step,width?] decimal range; ["c",...] cycle; {"g":[[count,indices,pattern],...]} groups (0-based indices); ["@",id] vector alias.';

function scalar(x: unknown): string {
  requireShape(typeof x === "string" || integer(x), "invalid vector value");
  return String(x);
}
function reader(defs: Map<number, unknown>) {
  let expanded = 0;
  function reserve(value: string, count = 1): string {
    requireShape(wellFormed(value), "invalid Unicode");
    expanded += byteSize(value) * count;
    requireShape(expanded <= MAX_BYTES, "expanded byte budget");
    return value;
  }
  const values = (a: string[]): string[] => a.map(s => reserve(s));
  const used = new Set<number>();
  function vector(v: unknown, n: number, allowRef = true): string[] {
    requireShape(Array.isArray(v) && n >= 1 && n <= 256);
    const [tag, ...args]: unknown[] = v;
    if (tag === "@") {
      requireShape(allowRef && args.length === 1 && integer(args[0]) && defs.has(args[0]), "invalid vector alias");
      used.add(args[0]);
      return vector(defs.get(args[0]), n, false);
    }
    if (tag === "v") {
      requireShape(args.length === n, "vector count");
      return values(args.map(scalar));
    }
    if (tag === "c") {
      requireShape(args.length >= 1 && args.length < n, "cycle size");
      const a = args.map(scalar);
      return values(Array.from({ length: n }, (_, i) => a[i % a.length]!));
    }
    if (tag === "r") {
      requireShape(args.length === 2 || args.length === 3, "range arity");
      const [start, step, width = 0] = args;
      requireShape(integer(start) && integer(step) && integer(width) && width >= 0 && width <= 16, "range values");
      return values(Array.from({ length: n }, (_, i) => {
        const x = start + i * step;
        requireShape(integer(x) && x >= 0, "range bounds");
        return String(x).padStart(width, "0");
      }));
    }
    requireShape(false, "unknown vector tag");
  }
  function pattern(p: unknown, n: number, depth = 0): string[] {
    requireShape(depth <= 4, "nested pattern bound");
    if (typeof p === "string") return new Array<string>(n).fill(reserve(p, n));
    if (Array.isArray(p)) {
      requireShape(p.length > 0 && p.length <= 256);
      const parts = (p as unknown[]).map(part => typeof part === "string"
        ? new Array<string>(n).fill(reserve(part, n)) : vector(part, n));
      return Array.from({ length: n }, (_, i) => parts.map(v => v[i]!).join(""));
    }
    requireShape(p !== null && typeof p === "object" && Object.keys(p).length === 1 && "g" in p && Array.isArray(p.g), "invalid group pattern");
    const groups: unknown[] = p.g;
    requireShape(groups.length >= 2 && groups.length <= 16);
    const result = new Array<string>(n), seen = new Set<number>();
    for (const group of groups) {
      requireShape(Array.isArray(group) && group.length === 3);
      const [count, indices, body]: unknown[] = group;
      requireShape(integer(count) && count >= 1 && count <= n);
      const ids = vector(indices, count).map(s => {
        requireShape(/^(?:0|[1-9][0-9]*)$/.test(s));
        const x = Number(s);
        requireShape(integer(x) && x < n && !seen.has(x), "duplicate or out-of-range row");
        seen.add(x);
        return x;
      });
      requireShape(ids.every((x, i) => i === 0 || ids[i - 1]! < x), "unordered group indices");
      const expanded = pattern(body, count, depth + 1);
      ids.forEach((id, i) => { result[id] = expanded[i]!; });
    }
    requireShape(seen.size === n, "missing row");
    return result;
  }
  return { pattern, reserve, finish: () => requireShape(used.size === defs.size, "unused vector alias") };
}
export function decodeStructuralTurbo(view: string): { raw: string } {
  requireShape(typeof view === "string" && wellFormed(view) && view.endsWith("\n") && byteSize(view) <= MAX_BYTES);
  const lines = view.slice(0, -1).split("\n");
  const t = /^Turbo ([1-9][0-9]*) blocks$/.exec(lines.shift() ?? "");
  requireShape(t, "invalid view title");
  const n = Number(t[1]);
  requireShape(integer(n) && n <= 256);
  requireShape(lines.shift() === guide, "invalid guide");
  const defs = new Map<number, unknown>();
  while (lines[0]?.startsWith("@")) {
    const m = /^@([1-9][0-9]*)=(.+)$/.exec(lines.shift() ?? "");
    requireShape(m && Number(m[1]) === defs.size + 1 && defs.size < 64, "invalid alias definition");
    const v: unknown = JSON.parse(m[2]!);
    requireShape(Array.isArray(v) && ["v", "c", "r"].includes(v[0]));
    defs.set(Number(m[1]), v);
  }
  const r = reader(defs);
  function parse(line: string | undefined, key: string): unknown {
    requireShape(line?.startsWith(key + "="), "unexpected field: " + key);
    return JSON.parse(line!.slice(key.length + 1)) as unknown;
  }
  const prefix = parse(lines.shift(), "Prefix"), suffix = parse(lines.pop(), "Suffix");
  requireShape(typeof prefix === "string" && typeof suffix === "string");
  r.reserve(prefix); r.reserve(suffix);
  requireShape(lines.length > 0 && lines.length <= 1024);
  const parts = lines.map(line => r.pattern(parse(line, "Part"), n));
  r.finish();
  const blocks = Array.from({ length: n }, (_, i) => parts.map(part => part[i]!).join(""));
  requireShape(blocks.every(b => /^::group::[^\r\n]+\r?\n/.test(b) && /::endgroup::\r?\n$/.test(b)), "invalid task block");
  return { raw: prefix + blocks.join("") + suffix };
}
