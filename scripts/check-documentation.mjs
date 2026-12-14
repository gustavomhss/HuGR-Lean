// Check current documentation on every normal root test run, not only a one-off audit branch.
// Deliberately limited to local/current-branch inline links and ATX headings.
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const current = [
  "README.md", "PLAN.md", "CHANGELOG.md", "AGENTS.md", "CONTRIBUTING.md", "SECURITY.md",
  "docs/COVERAGE.md", "docs/DELIVERY.md", "docs/DISTRIBUTION.md", "docs/EXTENSIONS.md",
  "docs/PERFORMANCE-LEDGER.md", "docs/plans/NOISE-CAMPAIGN-CLOSEOUT-20261213.md",
  "docs/BENCHMARK_REAL.md",
  "docs/KUBECTL-PODS-BRIEF.md", "docs/OUTPUT-QUALITY.md", "docs/RELEASE.md", "docs/RESEARCH.md",
  "docs/benchmark/EXTENSION-RESULTS.md", "docs/benchmark/EVIDENCE-AVAILABILITY.md", "docs/STRUCTURED-TOOLS.md", "docs/OPENCODE.md",
  "docs/PLUG-AND-PLAY-PLAN.md", "docs/FEATURES.md", "docs/ARCHITECTURE.md",
  "docs/NATIVE-PROCESS-CONTRACT.md", "docs/SHOWCASE-0.8.0.md", "docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md",
  "docs/GH-ACTIONS-LOGS-QUALIFICATION-AXES.md",
  "docs/GH-ACTIONS-LOGS-ACCEPTANCE.md", "docs/plans/GH-GENERIC-CAPTURE-CANDIDATE.md",
  "docs/TEST-REPORTS.md", "docs/IAC-PLAN-EVENTS.md",
  "docs/plans/operation-dominance/W03-TEST-REPORTS-DELIVERY.md",
  "docs/plans/operation-dominance/W04-IAC-DELIVERY.md",
  "docs/plans/operation-dominance/CLOSEOUT-2026-12.md",
  "skills/hugr-lean/SKILL.md",
  "docs/plans/observed-output/GIT-GUARDED-MATCHED-GATE.md",
  "docs/plans/observed-output/GIT-GUARDED-MATCHED-RESULTS.md",
];
const deliveryURL = /^https:\/\/github\.com\/gustavomhss\/HuGR-Lean\/(?:blob|tree)\/delivery\/github-ready\//;

function outsideFences(text, file) {
  const result = [];
  let fence;
  for (const line of text.split(/\r?\n/)) {
    const m = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (m && !fence) { fence = m[1]; continue; }
    if (fence) {
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length && /^\s*$/.test(m[2])) fence = undefined;
      continue;
    }
    result.push(line);
  }
  if (fence) throw new Error(file + ": unclosed Markdown fence");
  return result;
}
function headingIDs(lines) {
  const ids = new Set();
  for (const line of lines) {
    const m = /^#{1,6}\s+(.+?)(?:\s+#+)?$/.exec(line);
    if (!m) continue;
    const slug = m[1].replace(/[\x60*_~]/g, "").toLowerCase().trim()
      .replace(/[^\p{L}\p{N}_\- ]/gu, "").replace(/ /g, "-");
    let id = slug, duplicate = 0;
    while (ids.has(id)) id = slug + "-" + ++duplicate;
    ids.add(id);
  }
  return ids;
}
function tracked(root) {
  return execFileSync("git", ["ls-files", "-z"], {
    cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
  }).split("\0").filter(Boolean);
}
export function checkDocumentation(root, inventory = tracked(root), active) {
  root = resolve(root);
  const paths = new Set(inventory);
  const dirs = new Set(["."]);
  for (const path of paths) {
    let dir = posix.dirname(path);
    while (!dirs.has(dir)) { dirs.add(dir); dir = posix.dirname(dir); }
  }
  const documents = active ?? [...current, ...[...paths].filter(p => /^src\/[^/]+\/[^/]+\.md$/.test(p)).sort()];
  const cache = new Map(), errors = [];
  function lines(path) {
    if (!cache.has(path)) cache.set(path, outsideFences(readFileSync(join(root, path), "utf8"), path));
    return cache.get(path);
  }
  let links = 0;
  for (const file of documents) {
    if (!paths.has(file)) { errors.push("Missing current document: " + file); continue; }
    for (const line of lines(file)) {
      for (const match of line.matchAll(/\]\(([^)\s]+)\)/g)) {
        let ref;
        try { ref = decodeURIComponent(match[1]); } catch { errors.push(file + ": invalid encoded link " + match[1]); continue; }
        const absolute = deliveryURL.test(ref);
        if (absolute) ref = ref.replace(deliveryURL, "");
        else if (/^(?:https?:|mailto:)/i.test(ref)) continue;
        const hash = ref.indexOf("#"), name = hash === -1 ? ref : ref.slice(0, hash);
        const anchor = hash === -1 ? "" : ref.slice(hash + 1);
        const target = name ? posix.normalize(absolute ? name : posix.join(posix.dirname(file), name)).replace(/\/$/, "") : file;
        links++;
        if (!(paths.has(target) || dirs.has(target))) { errors.push(file + ": missing tracked link target " + ref); continue; }
        try {
          const stat = statSync(join(root, target));
          if (paths.has(target) ? !stat.isFile() : !stat.isDirectory()) throw new Error("wrong target kind");
          if (anchor && /\.md$/i.test(target) && !headingIDs(lines(target)).has(anchor)) errors.push(file + ": missing heading " + ref);
        } catch (e) { errors.push(file + ": unreadable or invalid target " + ref + " (" + e.message + ")"); }
      }
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return { documents: documents.length, links };
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { console.log(JSON.stringify(checkDocumentation(process.argv[2] ?? process.cwd()))); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
