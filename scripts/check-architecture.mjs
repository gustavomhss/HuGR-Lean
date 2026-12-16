// Static production dependency admission. This is a source graph, not a runtime sandbox.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { isBuiltin } from "node:module";
import ts from "typescript";

const cross = Object.freeze({
  core: ["profiles"], profiles: ["core", "entry"], raw: [],
  opencode: ["core", "raw"], cli: ["core", "profiles", "raw"], entry: ["core", "opencode"],
});
const composition = new Set(["automatic-registry.ts", "automatic.ts", "engine.ts", "profile-selection.ts", "structured-registry.ts"].map(name => "src/core/" + name));
// Parsers may use pure core helpers, not public orchestration or registries.
const profileHelpers = new Set(["automatic-command.ts", "command.ts", "lines.ts", "normalize.ts", "structured-json.ts", "structured-render.ts"].map(name => "src/core/" + name));
const pureImports = new Map([["node:crypto", "createHash"], ["node:net", "isIP"], ["node:util", "isDeepStrictEqual"]]);
// Native CLI may not introduce agent-harness-specific interception or rewrite
// protocols. Historical public adapter lives outside this native layer.
const nativeHostEntry = /(?:^|[\/._-])(?:codex|opencode|openhands|claude(?:-code)?|cursor|aider|cline|windsurf)(?:[\/._-]|$)/i;
const nativeHostProtocol = /\b(?:PreToolUse|PostToolUse|updatedInput|updatedMCPToolOutput|permissionDecision|CODEX_HOME|CODEX_CI|CODEX_THREAD_ID|CODEX_EXEC_SERVER_URL)\b|\bhooks\.json\b|\bexecpolicy\b/u;
const moduleOf = file => file.split("/").length === 2 ? "entry" : file.split("/")[1];
const pure = file => ["core", "profiles"].includes(moduleOf(file));
function files(root, dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = dir + "/" + entry.name;
    if (entry.isSymbolicLink()) throw new Error("Unexpected source symlink: " + file);
    return entry.isDirectory() ? files(root, file) : /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(file) && !file.endsWith(".d.ts") ? [file] : [];
  }).sort();
}
function typeOnly(node) {
  if (ts.isImportDeclaration(node)) {
    const c = node.importClause;
    return !!c && (c.isTypeOnly || (!c.name && c.namedBindings && ts.isNamedImports(c.namedBindings) &&
      c.namedBindings.elements.length > 0 && c.namedBindings.elements.every(e => e.isTypeOnly)));
  }
  return ts.isExportDeclaration(node) && (node.isTypeOnly || (node.exportClause && ts.isNamedExports(node.exportClause) &&
    node.exportClause.elements.length > 0 && node.exportClause.elements.every(e => e.isTypeOnly)));
}
function pureBuiltin(node, specifier) {
  if (!ts.isImportDeclaration(node)) return false;
  const allowed = pureImports.get(specifier);
  const c = node.importClause;
  return !!allowed && !!c && !c.name && !!c.namedBindings && ts.isNamedImports(c.namedBindings) &&
    c.namedBindings.elements.length > 0 && c.namedBindings.elements.every(e => (e.propertyName ?? e.name).text === allowed);
}
export function inspectArchitecture(root) {
  root = resolve(root);
  const source = files(root, "src"), nodes = new Set(source), errors = [], edges = [], external = [];
  if (!source.length) throw new Error("Empty production source");
  const options = { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext };
  const graph = new Map(source.map(file => [file, new Set()]));
  for (const file of source) {
    const m = moduleOf(file);
    if (!Object.hasOwn(cross, m) || (m === "entry" && !["src/index.ts", "src/types.ts"].includes(file))) {
      errors.push("Unclassified production module: " + file);
    }
    const ast = ts.createSourceFile(file, readFileSync(join(root, file), "utf8"), ts.ScriptTarget.Latest, true);
    if (ast.parseDiagnostics.length) errors.push("Invalid source syntax: " + file);
    if (m === "cli" && nativeHostEntry.test(file)) errors.push("Native process boundary: harness-specific entry " + file);
    function inspect(node, spec, isTypeOnly, kind) {
      const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1, at = file + ":" + line;
      if (!spec || !ts.isStringLiteralLike(spec)) { errors.push("Nonliteral " + kind + " at " + at); return; }
      const name = spec.text;
      if (!name.startsWith(".")) {
        external.push({ from: file, name, typeOnly: !!isTypeOnly, kind });
        const executor = file === "src/cli/omni-executor.ts" && name === "hugr-omni" &&
          ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;
        if (!isTypeOnly && !executor && (!name.startsWith("node:") || !isBuiltin(name))) errors.push("Unexpected external runtime dependency " + name + " at " + at);
        if (pure(file) && !isTypeOnly && !pureBuiltin(node, name)) errors.push("Pure-layer external runtime dependency " + name + " at " + at);
        return;
      }
      const resolved = ts.resolveModuleName(name, join(root, file), options, ts.sys).resolvedModule;
      const to = resolved && relative(root, resolved.resolvedFileName).split(sep).join("/");
      if (!to || !nodes.has(to)) { errors.push("Unresolved/out-of-source import " + name + " at " + at); return; }
      const target = moduleOf(to);
      edges.push({ from: file, to, typeOnly: !!isTypeOnly, kind });
      if (m !== target && !cross[m]?.includes(target)) errors.push("Forbidden module edge " + file + " -> " + to);
      if (m === "core" && target === "profiles" && !composition.has(file)) errors.push("Profile import outside core composition seam: " + at);
      if (m === "profiles" && target === "core" && !isTypeOnly && !profileHelpers.has(to)) errors.push("Profile runtime import outside pure core helpers: " + at + " -> " + to);
      if (m === "profiles" && target === "entry" && (!isTypeOnly || to !== "src/types.ts")) errors.push("Profile entrypoint dependency: " + at);
      if (!isTypeOnly) graph.get(file).add(to);
    }
    function visit(node) {
      // Check actual identifiers and literal/template content, not comments or
      // historical documentation. This tripwire supplements semantic review.
      if (m === "cli" && (ts.isIdentifier(node) || ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) &&
          nativeHostProtocol.test(node.text)) errors.push("Native process boundary: host hook/rewrite protocol in " + file);
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) && node.moduleSpecifier) inspect(node, node.moduleSpecifier, typeOnly(node), "static");
      else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) inspect(node, node.moduleReference.expression, node.isTypeOnly, "import-equals");
      else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) inspect(node, node.argument.literal, true, "import-type");
      else if (ts.isCallExpression(node)) {
        const e = node.expression;
        if (e.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(e) && e.text === "require") inspect(node, node.arguments[0], false, "dynamic");
        const member = ts.isPropertyAccessExpression(e) ? e.name.text : ts.isElementAccessExpression(e) && ts.isStringLiteralLike(e.argumentExpression) ? e.argumentExpression.text : undefined;
        if (pure(file) && (ts.isIdentifier(e) && ["fetch", "eval"].includes(e.text) ||
          member !== undefined && ["fetch", "sendBeacon", "getBuiltinModule"].includes(member))) errors.push("Pure-layer dynamic I/O/code-loading call in " + file);
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  const active = new Set(), done = new Set(), stack = [], cycles = [];
  function walk(file) {
    if (active.has(file)) { cycles.push([...stack.slice(stack.indexOf(file)), file]); return; }
    if (done.has(file)) return;
    active.add(file); stack.push(file);
    for (const target of graph.get(file)) walk(target);
    stack.pop(); active.delete(file); done.add(file);
  }
  source.forEach(walk);
  if (cycles.length) errors.push(...cycles.map(c => "Runtime import cycle: " + c.join(" -> ")));
  const modules = {}, moduleEdges = {}, fanIn = new Map(source.map(f => [f, 0]));
  for (const from of source) {
    const m = moduleOf(from); modules[m] = (modules[m] ?? 0) + 1;
    for (const to of graph.get(from)) {
      fanIn.set(to, fanIn.get(to) + 1);
      if (m !== moduleOf(to)) { const key = m + " -> " + moduleOf(to); moduleEdges[key] = (moduleEdges[key] ?? 0) + 1; }
    }
  }
  return { files: source.length, modules, moduleEdges, edges, external, cycles, errors,
    runtimeEdges: [...graph.values()].reduce((n, targets) => n + targets.size, 0),
    fanIn: [...fanIn].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
}
export function checkArchitecture(root) {
  const report = inspectArchitecture(root);
  if (report.errors.length) throw new Error(report.errors.join("\n"));
  return report;
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const report = checkArchitecture(process.argv[2] ?? process.cwd());
    console.log(JSON.stringify(report, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
