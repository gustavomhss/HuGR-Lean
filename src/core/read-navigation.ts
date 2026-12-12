/** Literal navigation aids, not a parser or a claim about complete declarations/scopes. */
const declaration = /^\s*(?:(?:export|default|declare|abstract|async)\s+)*(?:class|interface|type|function\s*\*?)\s+[$_\p{ID_Start}]/u;
const member = /^\s*(?:(?:private|public|protected|static|override|abstract|async|get|set)\s+)*([$_\p{ID_Start}][$\p{ID_Continue}]*)(?:<[^;]+>)?\s*\(/u;
const arrow = /^\s*(?:(?:export|declare)\s+)?(?:const|let|var)\s+[$_\p{ID_Start}][$\p{ID_Continue}]*\s*(?::[^=]+)?=\s*(?:async\s+)?(?:\([^;]*|[$_\p{ID_Start}][$\p{ID_Continue}]*\s*)=>/u;
const control = new Set(["if", "for", "while", "switch", "catch", "return", "throw", "with"]);
const bytes = (text: string) => Buffer.byteLength(text, "utf8");

export interface ReadLocator { readonly row: number; readonly text: string }

/** Each locator carries both coordinate systems; no scope end is inferred. */
export function readLocators(rows: readonly string[], sourceStart: number, physicalStart: number): ReadLocator[] {
  const locators: ReadLocator[] = [];
  for (const [row, line] of rows.entries()) {
    const method = member.exec(line);
    if (declaration.test(line) || arrow.test(line) ||
        method && !control.has(method[1]!) && line.trimEnd().endsWith("{")) {
      locators.push({ row, text: `${physicalStart + row} | ${sourceStart + row}: ${line}` });
    }
  }
  return locators;
}

/** Spread a partial index across the observation instead of hiding every late declaration. */
export function readNavigation(locators: readonly ReadLocator[], prefixRows: number, budget: number, completeOnly = false): string | undefined {
  const omitted = locators.filter(locator => locator.row >= prefixRows);
  if (omitted.length < 2) return;
  const heading = "[Navigation: literal matching lines outside the prefix, not complete declarations or bodies. Columns: recall --lines | source line.]";
  const render = (entries: readonly ReadLocator[]) => `${heading}\n${entries.map(entry => entry.text).join("\n")}\n[Navigation: ${entries.length}/${omitted.length} matching lines shown; other source rows omitted.]`;
  if (completeOnly) {
    const complete = render(omitted);
    return bytes(complete) <= budget ? complete : undefined;
  }
  // A huge single declaration must not displace the whole prefix or split its source row.
  const eligible = omitted.filter(locator => bytes(render([locator])) <= budget);
  for (let count = eligible.length; count >= 2; count = Math.min(count - 1, Math.floor(count * 0.8))) {
    const selected = Array.from({ length: count }, (_, i) => eligible[Math.floor(i * (eligible.length - 1) / (count - 1))]!);
    const text = render(selected);
    if (bytes(text) <= budget) return text;
  }
  return;
}
