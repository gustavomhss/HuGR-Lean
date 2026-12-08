import assert from "node:assert/strict";
import test from "node:test";
import { createGhActionsView, parseGhActionsLog } from "../src/profiles/gh-actions.js";
import { ghActionsPreambleLength } from "../src/profiles/gh-actions-preamble.js";

const hide = "\x1b[?25l", show = "\x1b[?25h", erase = "\r\x1b[K";
const glyphs = "⣾⣽⣻⢿⡿⣟⣯⣷";
function episode(count: number, colored: boolean): string {
  return hide + Array.from({ length: count }, (_, n) => erase + "\r" +
    (colored ? "\x1b[36m" : "") + glyphs[n % glyphs.length] + (colored ? "\x1b[0m" : "")).join("") + show + erase;
}
const row = (body: string) => `windows\tUNKNOWN STEP\t\ufeff2026-12-05T10:00:00.000Z ${body}\r\n`;
const original = row("##[group]Run go test ./...") + Array.from({ length: 80 }, (_, n) => row(`detail ${n} ${"x".repeat(60)}`)).join("") +
  row("--- FAIL: TestNativeProgress (0.01s)") + row("    config_test.go:42: expected café 🌍, received nil") + row("FAIL\tacme/pkg\t0.001s");

test("qualified colored and uncolored native spinner sequences preserve source spans and line numbers", () => {
  for (const colored of [false, true]) {
    const prefix = episode(0, colored) + episode(11, colored) + episode(1, colored);
    const source = prefix + original, log = parseGhActionsLog(source), view = createGhActionsView(source);
    assert.equal(ghActionsPreambleLength(source), prefix.length);
    assert.ok(log && view);
    assert.deepEqual(log.terminalPreamble, [0, prefix.length]);
    assert.equal(source.slice(...log.rows[0]!.bodySpan), "##[group]Run go test ./...");
    assert.equal(log.rows.map(record => source.slice(...record.span)).join(""), source);
    assert.equal(log.rows[0]!.line, 1);
    assert.equal(log.rows[0]!.job, "windows");
    assert.deepEqual(view.failureLines, [82, 84]);
    assert.match(view.text, /native progress controls retained in original source line 1/u);
    assert.doesNotMatch(view.text, /[\x00-\x08\x0b-\x1f\x7f]/u);
    for (const excerpt of view.excerpts) {
      assert.equal(source.slice(...excerpt.span), source.split(/(?<=\n)/u).slice(excerpt.lineStart - 1, excerpt.lineEnd).join(""));
    }
  }
});

test("normal no-preamble logs retain the existing exact spans", () => {
  assert.equal(ghActionsPreambleLength(original), 0);
  assert.equal(parseGhActionsLog(original)!.terminalPreamble, undefined);
});

test("unknown warnings, colors, controls, incomplete episodes and invalid ordering remain native", () => {
  const valid = episode(3, true).repeat(3);
  const invalid = [
    valid.replace("\x1b[36m", "\x1b[35m"), valid.replace("⣽", "⡿"), valid.replace("⣾", "⠋"),
    valid.replace("\x1b[0m", ""), valid.replace(show, ""), valid.replace(erase, ""),
    valid.replace(show, "\x1b]52;c;Y2xpcGJvYXJk\x07" + show), valid.replace(erase, "\n" + erase),
    episode(3, true).repeat(2), episode(3, true).repeat(4), episode(2, true) + episode(2, false) + episode(2, true),
    valid + "warning: native diagnostic\n", "warning: native diagnostic\n" + valid,
    valid + "\x1b[2J", valid.slice(0, -1), valid + hide,
  ];
  for (const prefix of invalid) assert.equal(createGhActionsView(prefix + original), undefined, JSON.stringify(prefix));
  assert.equal(createGhActionsView(row("first") + valid + original), undefined);
});

test("a progress-only capture or an oversized preamble is not a log boundary", () => {
  assert.equal(createGhActionsView(episode(0, true).repeat(3)), undefined);
  assert.equal(createGhActionsView(episode(5000, true).repeat(3) + original), undefined);
});
