import { tokenizeCommand } from "../core/command.js";
import { lines } from "../core/lines.js";
import { renderPieces } from "../core/structured-render.js";
import type { Piece, Span } from "../core/types.js";

export type BunSessionCommand = "install" | "build" | "test";
type Streams = { readonly stdout: string; readonly stderr: string };
const formatting = new Set([" ", "+ "]);
const elapsed = String.raw`[0-9]{1,8}(?:\.[0-9]{1,3})?(?:ms|s)`;
const number = String.raw`(?:0|[1-9][0-9]{0,6})`;
const banner = String.raw`v(?:1\.3\.14 \(0d9b296a\)|1\.4\.5 \(a7733435c\))`;
const installBanner = new RegExp("^bun install " + banner + "$", "u");
const testBanner = new RegExp("^bun test " + banner + "\\n{1,2}(?![\\s\\S])", "u");
const checkInstall = new RegExp("^Checked (" + number + ") installs across (" + number + ") packages \\(no changes\\) \\[" + elapsed + "\\]$", "u");
const installed = new RegExp("^(" + number + ") packages? installed \\[" + elapsed + "\\]$", "u");
const dependency = /^\+ ((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)@([A-Za-z0-9@._/+:-]+)$/u;
const built = new RegExp("^Bundled (" + number + ") modules? in " + elapsed + "$", "u");
const bundleRow = /^  ([\p{L}\p{M}\p{N}_.@/-]+)( {2,})([0-9]{1,9}(?:\.[0-9]{1,3})? (?:bytes|KB|MB|GB))(  )(\(entry point\))$/u;
const fileHeading = /^([\p{L}\p{M}\p{N}._@/-]+\.(?:test|spec)\.[cm]?[jt]sx?):$/u;
const testSummary = new RegExp("^Ran (" + number + ") tests? across (" + number + ") files?\\. \\[" + elapsed + "\\]$", "u");
const passTotal = new RegExp("^ (" + number + ") pass$", "u");
const expects = new RegExp("^ " + number + " expect\\(\\) calls$", "u");
const printable = /^[^\x00-\x09\x0b-\x1f\x7f-\x9f\p{Cf}\p{Zl}\p{Zp}]*$/u;
const argumentPath = /^(?:\.\/)?[A-Za-z0-9_@][A-Za-z0-9_@./+-]*$/u;

export function matchBunSession(argv: readonly string[]): BunSessionCommand | undefined {
  if (argv[0] !== "bun") return undefined;
  const operation = argv[1];
  if (operation === "install" && (argv.length === 2 || (argv.length === 3 && argv[2] === "--frozen-lockfile"))) return operation;
  if (operation === "test" && (argv.length === 2 || (argv.length === 3 && argumentPath.test(argv[2]!) &&
      fileHeading.test(argv[2] + ":")))) return operation;
  if (operation === "build") {
    const paths = argv.slice(2, -2), directory = argv.at(-1);
    if (argv.at(-2) === "--outdir" && directory && argumentPath.test(directory) && paths.length > 0 &&
        paths.every(path => argumentPath.test(path) && /\.[cm]?[jt]sx?$/u.test(path))) return operation;
  }
}

/** Fast refusal for live diagnostics. Full count/path/stream validation still runs at EOF. */
export function knownBunSessionLine(operation: BunSessionCommand, stream: keyof Streams, row: string): boolean {
  if (!printable.test(row)) return false;
  if (operation === "install") {
    return stream === "stderr" ? row === "Saved lockfile"
      : row === "" || installBanner.test(row) || dependency.test(row) || checkInstall.test(row) || installed.test(row);
  }
  if (operation === "build") return row === "" || built.test(row) || bundleRow.test(row);
  if (stream === "stdout") return row === "" || testBanner.test(row + "\n");
  return row === "" || fileHeading.test(row) || (row.startsWith("(pass) ") && !!row.slice(7).trim()) ||
    passTotal.test(row) || row === " 0 fail" || expects.test(row) || testSummary.test(row);
}

function install(output: string, stderr: string): string | undefined {
  if (stderr !== "" && stderr !== "Saved lockfile\n") return undefined;
  const rows = lines(output);
  if (rows.length < 3 || !installBanner.test(rows[0]!.text) || rows[1]!.text !== "") return undefined;
  const footer = rows.at(-1)!;
  const names = new Set<string>();
  if (rows.length === 3) {
    if (!checkInstall.test(footer.text)) return undefined;
  } else {
    const summary = installed.exec(footer.text);
    if (!summary || rows.at(-2)!.text !== "") return undefined;
    for (const row of rows.slice(2, -2)) {
      const entry = dependency.exec(row.text);
      if (!entry || names.has(entry[1]!)) return undefined;
      names.add(entry[1]!);
    }
    if (names.size === 0 || names.size > Number(summary[1])) return undefined;
  }
  const retained = rows.filter((_, index) => index !== 1 && (names.size === 0 || index !== rows.length - 2)).map(row => row.span);
  return renderPieces(output, retained, retained, formatting);
}

function build(output: string, stderr: string, entries: number): string | undefined {
  if (stderr !== "") return undefined;
  const rows = lines(output);
  const header = built.exec(rows[0]?.text ?? "");
  if (!header || Number(header[1]) < entries || rows.length !== entries + 3 ||
      rows[1]!.text !== "" || rows.at(-1)!.text !== "") return undefined;
  const pieces: Piece[] = [rows[0]!.span], required: Span[] = [rows[0]!.span];
  const names = new Set<string>();
  for (const row of rows.slice(2, -1)) {
    const match = bundleRow.exec(row.text);
    if (!match || names.has(match[1]!)) return undefined;
    names.add(match[1]!);
    const start = row.span[0] + 2;
    const end = start + match[1]!.length;
    const size = end + match[2]!.length;
    const role = size + match[3]!.length + match[4]!.length;
    const retained: Span[] = [[start, end], [size, role - match[4]!.length], [role, row.span[1]]];
    required.push(...retained);
    pieces.push(retained[0]!, { text: " " }, retained[1]!, { text: " " }, retained[2]!);
  }
  return renderPieces(output, pieces, required, formatting);
}

function testReport(stdout: string, output: string, target?: string): string | undefined {
  if (!testBanner.test(stdout)) return undefined;
  const rows = lines(output);
  if (rows.length < 7 || rows[0]!.text !== "") return undefined;
  const summary = testSummary.exec(rows.at(-1)!.text);
  const passed = passTotal.exec(rows.at(-4)!.text);
  if (!summary || !passed || rows.at(-3)!.text !== " 0 fail" || !expects.test(rows.at(-2)!.text)) return undefined;
  const pieces: Piece[] = [rows[0]!.span], required: Span[] = [rows[0]!.span];
  const files = new Set<string>();
  let count = 0, testsInFile = 0, needsHeading = true;
  for (const row of rows.slice(1, -4)) {
    const heading = fileHeading.exec(row.text);
    if (heading) {
      const file = heading[1]!.replace(/^\.\//u, "");
      if (!needsHeading || files.has(file) || (target && file !== target.replace(/^\.\//u, ""))) return undefined;
      files.add(file);
      needsHeading = false;
      testsInFile = 0;
    } else if (!needsHeading && row.text.startsWith("(pass) ") && row.text.slice(7).trim()) {
      const evidence: Span = [row.span[0] + 7, row.span[1]];
      pieces.push({ text: "+ " }, evidence);
      required.push(evidence);
      count++;
      testsInFile++;
      continue;
    } else {
      if (row.text !== "" || needsHeading || testsInFile === 0) return undefined;
      needsHeading = true;
    }
    pieces.push(row.span);
    required.push(row.span);
  }
  if (count === 0 || testsInFile === 0 || !needsHeading ||
      count !== Number(passed[1]) || count !== Number(summary[1]) || files.size !== Number(summary[2])) return undefined;
  for (const row of rows.slice(-4)) {
    pieces.push(row.span);
    required.push(row.span);
  }
  return renderPieces(output, pieces, required, formatting);
}

export function filterBunSession(command: string, streams: Streams, code: unknown, complete: boolean): Partial<Streams> | undefined {
  if (code !== 0 || !complete) return undefined;
  const argv = tokenizeCommand(command);
  if (!argv) return undefined;
  const operation = matchBunSession(argv);
  if (!operation) return undefined;
  const { stdout, stderr } = streams;
  if (Buffer.byteLength(stdout) + Buffer.byteLength(stderr) > 4 * 1024 * 1024 ||
      [stdout, stderr].some(stream => (stream && !stream.endsWith("\n")) || !printable.test(stream))) return undefined;
  if (operation === "test") {
    const replacement = testReport(stdout, stderr, argv[2]);
    return replacement !== undefined && Buffer.byteLength(replacement) < Buffer.byteLength(stderr) ? { stderr: replacement } : undefined;
  }
  const replacement = operation === "install" ? install(stdout, stderr) : build(stdout, stderr, argv.length - 4);
  return replacement !== undefined && Buffer.byteLength(replacement) < Buffer.byteLength(stdout) ? { stdout: replacement } : undefined;
}
