import type { GhActionsJob, GhActionsRow } from "./gh-actions-parser.js";
import { ghActionsVisibleBody as visible } from "./gh-actions-parser.js";

interface RunScript {
  readonly rows: readonly GhActionsRow[];
  readonly signature: string;
  readonly headerEnd: number;
  readonly native: boolean;
  /** Preserve the established single-command presentation unless it loses context. */
  expanded: boolean;
}
export interface GhActionsCommandScope {
  anchor: GhActionsRow;
  rows: GhActionsRow[];
  key: string;
  run?: RunScript;
}
export interface GhActionsScopeIndex {
  readonly scopes: GhActionsCommandScope[];
  /** Complete verified Run headers are script source, not execution evidence. */
  readonly headerLines: ReadonlySet<number>;
}
const nativeEcho = /^\x1b\[36;1m([^\x00-\x08\x0b-\x1f\x7f-\x9f]*)\x1b\[0m$/u;
const controls = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/u;

/** Validate the entire native header before assigning any execution rows to it. */
function runScript(rows: readonly GhActionsRow[], start: number): RunScript | undefined {
  const first = rows[start]!;
  if (!first.body.startsWith("##[group]Run ")) return;
  const script: GhActionsRow[] = [first], variables = new Set<string>();
  let shell = false, directory = false, env = false, native = true;
  for (let i = start + 1; i < rows.length; i++) {
    const row = rows[i]!, body = row.body;
    if (row.step !== first.step) return;
    if (body === "##[endgroup]") {
      if (!shell || script.length < 2) return;
      return { rows: script, signature: JSON.stringify(script.map(item => item.body)), headerEnd: row.line, native,
        expanded: script.length > 2 };
    }
    const echoed = nativeEcho.exec(body);
    if (echoed) {
      if (!native || shell || directory || env || (script.length === 1 && echoed[1] !== first.body.slice("##[group]Run ".length))) return;
      script.push(row);
      continue;
    }
    // Keep the established one-command, uncolored header shape, but validate
    // its complete metadata too. It never gains native nested-command scope.
    if (script.length === 1 && body === first.body.slice("##[group]Run ".length)) {
      native = false;
      script.push(row);
      continue;
    }
    if (script.length < 2 || controls.test(body)) return;
    if (/^shell: \S.*\{0\}.*$/u.test(body)) {
      if (shell || directory || env) return;
      shell = true;
      continue;
    }
    if (!shell) return;
    if (/^working-directory: \S.*$/u.test(body)) {
      if (directory || env) return;
      directory = true;
      continue;
    }
    if (body === "env:") {
      if (env) return;
      env = true;
      continue;
    }
    const variable = env ? /^  ([A-Za-z_][A-Za-z0-9_]*): .*$/u.exec(body) : undefined;
    if (!variable || variables.has(variable[1]!)) return;
    variables.add(variable[1]!);
  }
  return undefined;
}

/** Index source headers and non-overlapping scopes in one traversal. */
export function ghActionsCommandScopes(job: GhActionsJob, isCommand: (body: string) => boolean): GhActionsScopeIndex {
  const result: GhActionsCommandScope[] = [], headerLines = new Set<number>();
  let current: GhActionsCommandScope | undefined, blocked = false, previousStep = job.rows[0]!.step, headerEnd = 0;
  const start = (row: GhActionsRow, header: boolean, index: number, run?: RunScript) => {
    current = { anchor: row, rows: [row], key: JSON.stringify([row.step, row.body]), ...(run ? { run } : {}) };
    result.push(current);
    const next = job.rows[index + 1];
    const headerIntent = header && next?.step === row.step &&
      (next.body.startsWith("\x1b[") || visible(next) === row.body.slice("##[group]Run ".length) ||
        /^(?:shell:|env:|working-directory:)/u.test(next.body));
    // Keep the anchor occurrence for ambiguity checks, but a broken native
    // header cannot recover a scope from its echoes or later execution rows.
    if (!run && headerIntent) { current = undefined; blocked = true; }
  };
  for (let index = 0; index < job.rows.length; index++) {
    const row = job.rows[index]!, body = visible(row);
    if (row.step !== previousStep) { current = undefined; blocked = false; previousStep = row.step; }
    if (row.line <= headerEnd) {
      headerLines.add(row.line);
      current?.rows.push(row);
      continue;
    }
    if (body.startsWith("##[group]")) {
      current = undefined; blocked = false;
      const header = body.startsWith("##[group]Run "), run = header ? runScript(job.rows, index) : undefined;
      // Structural header validation is independent of command admission. Even
      // an unsupported first command can contain failure/result-shaped literals.
      if (run) { headerEnd = run.headerEnd; headerLines.add(row.line); }
      if (isCommand(body)) start(row, header, index, run);
      continue;
    }
    // An explicit later Run is a boundary even if its command is unsupported.
    if (body.startsWith("Run ")) {
      current = undefined; blocked = false;
      if (isCommand(body)) start(row, false, index);
      continue;
    }
    if (blocked) continue;
    if (body === "##[endgroup]") {
      current?.rows.push(row);
      current = undefined;
      continue;
    }
    if (/^##\[error\]Process completed with exit code \d+\./u.test(body)) {
      current?.rows.push(row);
      current = undefined;
      continue;
    }
    if (current?.run?.native) {
      current.rows.push(row);
      if (isCommand(body)) current.run.expanded = true;
      continue;
    }
    if (isCommand(body)) {
      start(row, false, index);
      continue;
    }
    current?.rows.push(row);
  }
  return { scopes: result, headerLines };
}
