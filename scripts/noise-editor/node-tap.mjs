// Research only: a readable view of a complete flat Node TAP report.
// No native interception, command changes, or product admission.
const safeCount = s => /^(0|[1-9]\d*)$/.test(s ?? "") && Number.isSafeInteger(Number(s));
const duration = s => /^(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s ?? "") && Number.isFinite(Number(s));
const footerKeys = ["tests", "suites", "pass", "fail", "cancelled", "skipped", "todo"];
export function projectTap(stdout, { exitCode, complete, stderr = "" }) {
  if (!complete || ![0,1].includes(exitCode) || stderr !== "" ||
      typeof stdout !== "string" || Buffer.byteLength(stdout) > 16*1024*1024 ||
      !stdout.endsWith("\n") || /[\r\x00-\x09\x0b-\x1f\x7f]/.test(stdout) ||
      Buffer.from(stdout).toString("utf8") !== stdout) return undefined;
  const lines = stdout.slice(0,-1).split("\n");
  if (lines[0] !== "TAP version 13") return undefined;
  const footer = lines.length - 9;
  if (footer < 1) return undefined;
  const plan = /^1\.\.([1-9]\d*)$/.exec(lines[footer]);
  if (!plan || !safeCount(plan[1])) return undefined;
  const counts = {};
  for (let j=0; j<footerKeys.length; j++) {
    const key = footerKeys[j], prefix = "# "+key+" ", line = lines[footer+j+1];
    if (!line?.startsWith(prefix) || !safeCount(line.slice(prefix.length))) return undefined;
    counts[key] = Number(line.slice(prefix.length));
  }
  if (!lines.at(-1)?.startsWith("# duration_ms ") || !duration(lines.at(-1).slice(14)) ||
      counts.suites !== 0 || counts.cancelled !== 0 || counts.tests !== Number(plan[1]) ||
      counts.tests !== counts.pass+counts.fail+counts.skipped+counts.todo ||
      (exitCode === 0) !== (counts.fail === 0)) return undefined;
  const seen = {pass:0,fail:0,skipped:0,todo:0};
  const blocks = [];
  let i=1, n=0, precedingComment=false;
  while (i<footer) {
    // Preserve arbitrary top-level reporter comments. Keep the next test too.
    if (lines[i].startsWith("# ") && !lines[i].startsWith("# Subtest: ")) {
      blocks.push({rows:[lines[i++]],remove:false});
      precedingComment=true;
      continue;
    }
    const header = /^# Subtest: (.+)$/.exec(lines[i]);
    if (!header) return undefined;
    const start=i++, name=header[1];
    // Explicitly refuse nested scopes and ambiguous names/directives.
    if (name.includes(" # ") || !name.trim()) return undefined;
    const outcome = /^(ok|not ok) ([1-9]\d*) - (.+)$/.exec(lines[i++] ?? "");
    if (!outcome || !safeCount(outcome[2]) || Number(outcome[2]) !== ++n) return undefined;
    const rest=outcome[3];
    const directive=rest===name ? "" : rest.startsWith(name+" # ") ? rest.slice(name.length+3) : null;
    if (directive === null || (directive && !/^(SKIP|TODO)(?: .*)?$/.test(directive))) return undefined;
    const kind = directive.startsWith("SKIP") ? "skipped" : directive.startsWith("TODO") ? "todo" : outcome[1]==="ok" ? "pass" : "fail";
    seen[kind]++;
    if (lines[i++] !== "  ---") return undefined;
    const timing = /^  duration_ms: (.+)$/.exec(lines[i++] ?? "");
    if (!timing || !duration(timing[1]) || lines[i++] !== "  type: 'test'") return undefined;
    const diagnosticStart=i;
    while (i<footer && lines[i] !== "  ...") {
      if (!lines[i].startsWith("  ")) return undefined;
      i++;
    }
    if (i>=footer || lines[i++] !== "  ...") return undefined;
    const silent = diagnosticStart===i-1;
    const commentsStart=i;
    while (i<footer && lines[i].startsWith("# ") && !lines[i].startsWith("# Subtest: ")) i++;
    const hasComments=i!==commentsStart;
    const remove = kind==="pass" && silent && !precedingComment && !hasComments;
    blocks.push({rows:lines.slice(start,i),remove});
    precedingComment=hasComments;
  }
  if (n!==counts.tests || Object.keys(seen).some(k=>seen[k]!==counts[k])) return undefined;
  const omitted=blocks.filter(b=>b.remove).length;
  if (!omitted) return undefined;
  const view = "Node test summary (not a TAP stream)\nRoutine passing tests omitted: "+omitted+"\n"+
    blocks.filter(b=>!b.remove).flatMap(b=>b.rows).concat(lines.slice(footer)).join("\n")+"\n";
  return {view,omitted,counts,removedBlocks:blocks.filter(b=>b.remove).map(b=>b.rows.join("\n")+"\n")};
}
export async function summarizeTap(stdout, meta, store, recoveryLine) {
  const candidate=projectTap(stdout,meta);
  if (!candidate) return {text:stdout,omitted:0,reason:"unsupported_or_no_noise"};
  try {
    const id=await store.put(stdout);
    if (await store.get(id)!==stdout) return {text:stdout,omitted:0,reason:"recovery_mismatch"};
    const text=candidate.view+recoveryLine(id)+"\n";
    if (Buffer.byteLength(text)>=Buffer.byteLength(stdout)) return {text:stdout,omitted:0,reason:"not_smaller"};
    return {...candidate,text,id,reason:"routine_passes_omitted"};
  } catch {
    return {text:stdout,omitted:0,reason:"recovery_unavailable"};
  }
}
