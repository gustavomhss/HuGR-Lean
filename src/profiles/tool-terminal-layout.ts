const sgr = /\x1b\[(?:0|1|1;2|2|22|30|32|33|34|35|36|39|46|49|90)m/gu;
const control = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

export function terminalText(raw: string): string | undefined {
  const text = raw.replace(sgr, "");
  return control.test(text) ? undefined : text;
}

/** Delete only ASCII spaces at the supplied UTF-16 offsets in the visible row. */
export function withoutPadding(raw: string, remove: (visibleIndex: number) => boolean): string {
  let result = "", cursor = 0, column = 0;
  for (const escape of [...raw.matchAll(sgr), { index: raw.length, 0: "" }]) {
    const end = escape.index ?? raw.length;
    for (; cursor < end; cursor++, column++) {
      if (raw[cursor] !== " " || !remove(column)) result += raw[cursor];
    }
    result += escape[0];
    cursor += escape[0].length;
  }
  return result;
}
