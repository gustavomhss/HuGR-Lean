// Typed production-candidate port of the work-bounded #229 pilot.
export const MAX_BYTES = 131072;
export const MAX_WORK = 64 * 1024 * 1024;

export class StructuralRefusal extends Error {}
export class EncoderWorkLimit extends StructuralRefusal {}

export function requireShape(condition: unknown, message = "invalid structural representation"): asserts condition {
  if (!condition) throw new StructuralRefusal(message);
}

export const byteSize = (s: string): number => Buffer.byteLength(s, "utf8");
export const integer = (x: unknown): x is number =>
  typeof x === "number" && Number.isSafeInteger(x) && Math.abs(x) <= 1e12;

export function wellFormed(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

export interface WorkBudget {
  charge(units: number): void;
  readonly used: number;
}

export function createWorkBudget(): WorkBudget {
  let remaining = MAX_WORK;
  return {
    charge(units) {
      if (!Number.isSafeInteger(units) || units < 0 || units > remaining) throw new EncoderWorkLimit("structural work limit");
      remaining -= units;
    },
    get used() { return MAX_WORK - remaining; },
  };
}

export function boundFields(values: readonly string[], work: WorkBudget): void {
  for (const value of values) {
    work.charge(value.length + 1);
    let runs = 0, inDigits = false;
    for (let i = 0; i < value.length; i++) {
      const c = value.charCodeAt(i), digit = c >= 48 && c <= 57;
      if (digit && !inDigits && ++runs > 32) throw new EncoderWorkLimit("numeric run limit");
      inDigits = digit;
    }
  }
}

export function commonPrefix(values: readonly string[]): string {
  let p = values[0] ?? "";
  for (const v of values) {
    let i = 0;
    const n = Math.min(p.length, v.length);
    while (i < n && p.charCodeAt(i) === v.charCodeAt(i)) i++;
    p = p.slice(0, i);
  }
  return p;
}
