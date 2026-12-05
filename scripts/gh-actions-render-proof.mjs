/** Independent capture-to-display oracle. Never uses parser rows, spans or excerpt metadata. */
import assert from 'node:assert/strict';

function displayed(value) {
  return Array.from(value, character => {
    const point = character.codePointAt(0);
    const control = (point < 32 && point !== 9 && point !== 10) || (point >= 127 && point <= 159) ||
      (point >= 0x2028 && point <= 0x202e) || (point >= 0x2066 && point <= 0x2069);
    if (!control) return character;
    return point < 256 ? '\\x' + point.toString(16).padStart(2, '0') : '\\u' + point.toString(16).padStart(4, '0');
  }).join('');
}

function sourceRow(lines, number) {
  assert.ok(Number.isSafeInteger(number) && number > 0 && number <= lines.length, 'rendered line outside capture');
  let source = lines[number - 1].replace(/\r$/u, '');
  // Native progress precedes the first physical row without a newline. Permit
  // only its observed control/frame alphabet here; parser admission is separate.
  if (number === 1) {
    if (source.startsWith('\x1b[?25l')) {
      const progress = /^(?:\x1b\[\?25l(?:\r|\x1b\[(?:K|36m|0m)|[⣾⣽⣻⢿⡿⣟⣯⣷])*\x1b\[\?25h\r\x1b\[K){3}/u.exec(source);
      assert.ok(progress, 'unverified native progress boundary');
      source = source.slice(progress[0].length);
    }
    source = source.replace(/^\ufeff/u, '');
  }
  const fields = /^([^\t]+)\t([^\t]+)\t(.*)$/su.exec(source);
  assert.ok(fields, 'rendered line has no native job/step frame');
  const timestamp = /^(\ufeff?\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z) ?(.*)$/su.exec(fields[3]);
  return { job: fields[1], step: fields[2], timestamp: timestamp?.[1] ?? '[timestamp unavailable]',
    body: timestamp?.[2] ?? fields[3] };
}

/** Verify every rendered source row and its advertised job, step and inclusive range. */
export function verifyGhActionsRenderedEvidence(original, viewText) {
  assert.equal(typeof original, 'string');
  assert.equal(typeof viewText, 'string');
  const source = original.split('\n');
  if (original.endsWith('\n')) source.pop();
  let occurrence = 0, previousJob, previousTime = '';
  const rows = source.map((_, index) => {
    const row = sourceRow(source, index + 1);
    const time = row.timestamp === '[timestamp unavailable]' ? '' : row.timestamp.replace(/^\ufeff/u, '');
    // Independently derive observed blocks from physical frames. Equal labels
    // do not merge a return, clock rollback or a new runner announcement.
    if (!index || row.job !== previousJob || (time && time < previousTime) ||
        /^(?:##\[group\])?Current runner version:/u.test(row.body)) occurrence++;
    previousJob = row.job;
    if (time) previousTime = time;
    return { ...row, occurrence };
  });
  const view = viewText.split('\n');
  let renderedRows = 0, renderedExcerpts = 0;
  let excerptSection = true;
  const excerptHeading = /^(?:Emitted failure|Emitted (?:package|test) result|Observed command(?: or first source row| anchor)|Observed Run script|Last source row|Exact common (?:command anchor|Run script)|Same (?:command anchor|observed Run script); observed (?:package|test) result|Reported step comparison: .+) — #[1-9]\d* /u;
  for (let index = 0; index < view.length; index++) {
    const heading = view[index];
    if (heading === 'Observed blocks (labels may repeat; each occurrence stays separate)' ||
        heading === 'Shared payloads (exact text; source occurrences below)') excerptSection = false;
    // Shared payloads contain arbitrary native text, which can resemble a heading.
    if (!excerptSection) continue;
    assert.ok(!heading.startsWith('  L'), 'rendered source row lacks an excerpt heading');
    if (!excerptHeading.test(heading)) continue;
    if (/^Emitted failure — .+ \| L[1-9]\d* \(body in original\)$/u.test(heading)) continue;
    const location = / \| L([1-9]\d*)(?:–L([1-9]\d*))?$/u.exec(heading);
    assert.ok(location, 'rendered excerpt heading lacks an exact source range');
    const start = Number(location[1]), end = Number(location[2] ?? location[1]);
    assert.ok(Number.isSafeInteger(end) && end >= start && end <= source.length, 'invalid rendered excerpt range');
    const first = rows[start - 1];
    assert.ok(heading.endsWith(` — #${first.occurrence} ${displayed(first.job)} | ${displayed(first.step)} | L${start}` +
      (end === start ? '' : `–L${end}`)), 'rendered job/step differs from capture');
    index++;
    for (let number = start; number <= end; number++, index++) {
      const row = rows[number - 1];
      assert.ok(row.job === first.job, 'rendered excerpt crosses native job labels');
      assert.ok(row.occurrence === first.occurrence, 'rendered excerpt crosses observed native blocks');
      assert.ok(row.step === first.step, 'rendered excerpt crosses native step labels');
      assert.ok(view[index] === `  L${number} ${displayed(row.timestamp)} ${displayed(row.body)}`,
        `rendered source line L${number} differs from capture`);
      renderedRows++;
    }
    assert.ok(!view[index]?.startsWith('  L'), 'rendered source row exceeds its advertised excerpt range');
    renderedExcerpts++;
    index--;
  }
  assert.ok(renderedRows > 0, 'view contains no independently verified source evidence');
  return { renderedRows, renderedExcerpts };
}
