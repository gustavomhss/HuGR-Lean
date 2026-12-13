// Repository-owned synthetic TAP fixtures (MIT). No production parser is reused.
// These reports test presentation economics; their timings are synthetic data.
export const utf8Bytes = text => Buffer.byteLength(text, "utf8");

export function makeTapReport({ count = 24, failures = [4, 17], stem = "harbor sample",
  diagnosticPadding = "", firstPassDurationPadding = "", newline = "\n", finalNewline = true } = {}) {
  const failed = new Set(failures), blocks = [], failureBlocks = [], passBlocks = [], passNames = [];
  let firstPass = true;
  for (let number = 1; number <= count; number++) {
    const name = `${stem} ${number}`, failure = failed.has(number);
    const duration = !failure && firstPass ? `0.25${firstPassDurationPadding}` : "0.25";
    if (!failure) firstPass = false;
    const rows = [`# Subtest: ${name}`, `${failure ? "not ok" : "ok"} ${number} - ${name}`,
      "  ---", `  duration_ms: ${duration}`, "  type: 'test'"];
    if (failure) rows.push("  location: '/work/雪.mjs:12:4'", "  failureType: 'testCodeFailure'",
      "  error: |-", `    literal diagnostic 🧭 ${number}${diagnosticPadding}`,
      "  code: 'ERR_ASSERTION'", "  stack: |-", "    at original_frame (雪.mjs:12:4)",
      "    at repeated_frame (雪.mjs:13:4)", "    at repeated_frame (雪.mjs:13:4)");
    const block = [...rows, "  ...", ""].join(newline);
    blocks.push(block);
    if (failure) failureBlocks.push(block);
    else { passBlocks.push(block); passNames.push(name); }
  }
  const footer = [`1..${count}`, `# tests ${count}`, "# suites 0", `# pass ${count - failed.size}`,
    `# fail ${failed.size}`, "# cancelled 0", "# skipped 0", "# todo 0", "# duration_ms 42.75"].join(newline) +
    (finalNewline ? newline : "");
  const header = `TAP version 13${newline}`, passed = passBlocks.length;
  const notice = `# lean: ${passed} passing test${passed === 1 ? "" : "s"} without diagnostics omitted.${newline}`;
  return { output: header + blocks.join("") + footer, header, footer, blocks, failureBlocks, passBlocks, passNames,
    omitted: header + notice + failureBlocks.join("") + footer };
}

/** Keep the pinned capture literal; only append synthetic passes before its footer. */
export function expandPinnedCapture(raw, extraPasses = 100) {
  if (!Number.isSafeInteger(extraPasses) || extraPasses < 1) throw new RangeError("extraPasses must be positive");
  const footerAt = raw.lastIndexOf("\n1..5\n") + 1;
  if (!footerAt || !raw.slice(footerAt).startsWith("1..5\n# tests 5\n# suites 0\n# pass 2\n")) {
    throw new Error("Expected the pinned five-test LF capture");
  }
  const blocks = [];
  for (let number = 6; number < 6 + extraPasses; number++) {
    const name = `synthetic silent success ${number}`;
    blocks.push([`# Subtest: ${name}`, `ok ${number} - ${name}`, "  ---", "  duration_ms: 0.25",
      "  type: 'test'", "  ...", ""].join("\n"));
  }
  const footer = raw.slice(footerAt).replace(/^1\.\.5\n/, `1..${5 + extraPasses}\n`)
    .replace(/^# tests 5$/m, `# tests ${5 + extraPasses}`).replace(/^# pass 2$/m, `# pass ${2 + extraPasses}`);
  return raw.slice(0, footerAt) + blocks.join("") + footer;
}

export function tapEconomicsCases(raw) {
  const mixed = (id, options, expected) => ({ id, ...makeTapReport(options), exit: 1, expected });
  const sparse = makeTapReport({ count: 80, failures: [17, 59], stem: "delta ledger 🧭" });
  const cases = [
    { id: "pinned", output: raw, exit: 1, expected: "unchanged" },
    { id: "pinned-renamed", output: raw.replaceAll("reference", "référence🧭").replaceAll("collisions", "overlaps"),
      exit: 1, expected: "unchanged" },
    { id: "pinned-plus-100-passes", output: expandPinnedCapture(raw), exit: 1, expected: "summarized" },
    mixed("unseen-small-edge-failures", { count: 6, failures: [1, 6], stem: "copper ledger",
      diagnosticPadding: "x".repeat(2048) }, "unchanged"),
    { id: "unseen-sparse", ...sparse, exit: 1, expected: "summarized" },
    mixed("unseen-dense", { count: 80, failures: Array.from({ length: 79 }, (_, i) => i + 1),
      stem: "violet inventory", diagnosticPadding: "x".repeat(256) }, "unchanged"),
    mixed("noisy-mixed-1000", { count: 1000, failures: [1, 222, 500, 776, 1000],
      stem: "cobalt inventory", diagnosticPadding: "detail ".repeat(20) }, "summarized"),
    { id: "all-pass", ...makeTapReport({ count: 120, failures: [], stem: "green sample" }), exit: 0, expected: "summarized" },
    mixed("all-fail", { count: 8, failures: [1, 2, 3, 4, 5, 6, 7, 8] }, "unchanged"),
    mixed("crlf-unicode", { count: 60, failures: [9, 52], stem: "créneau 雪 🧭", newline: "\r\n" }, "summarized"),
    mixed("unterminated-final-line", { count: 40, failures: [2, 39], finalNewline: false }, "summarized"),
  ];
  for (const [id, output] of [
    ["nested", sparse.output.replace("# Subtest: delta ledger 🧭 1\n", "# Subtest: delta ledger 🧭 1\n    # Subtest: child\n")],
    ["skip", sparse.output.replaceAll("delta ledger 🧭 1\n", "delta ledger 🧭 1 # SKIP optional\n")],
    ["todo", sparse.output.replaceAll("delta ledger 🧭 17\n", "delta ledger 🧭 17 # TODO optional\n")],
    ["stderr-suffix", sparse.output + "stderr: separate diagnostic was appended\n"],
    ["stderr-prefix", "stderr: separate diagnostic was prepended\n" + sparse.output],
    ["malformed", sparse.output.replace("# pass 78\n", "# pass 79\n")],
    ["mixed-line-endings", sparse.output.replace("\n", "\r\n")],
    ["truncated-block", sparse.output.slice(0, sparse.output.indexOf("# Subtest: delta ledger 🧭 59\n") + 40)],
  ]) cases.push({ id, output, exit: 1, expected: "unchanged" });
  for (const metadata of [{ exit: 1, truncated: true }, { exit: 1 }, { truncated: false }, { exit: 2, truncated: false }]) {
    cases.push({ id: `execution-facts-${cases.length}`, ...sparse, exit: metadata.exit, metadata, expected: "unchanged" });
  }
  return cases;
}

/** Offline alternative only: keep each pass result line, omit its other rows. */
export function compactPassIdentities(raw) {
  const newline = raw.includes("\r\n") ? "\r\n" : "\n";
  const chunks = raw.split(/(?=^# Subtest: )/m);
  return chunks.map(chunk => {
    const rows = chunk.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    if (!rows[1]?.startsWith("ok ")) return chunk;
    const end = rows.findIndex(row => row === `  ...${newline}`);
    return end < 0 ? chunk : rows[1] + rows.slice(end + 1).join("");
  }).join("");
}
