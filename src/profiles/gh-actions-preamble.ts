/**
 * Qualified POSIX gh 2.79.0 progress preamble. Formatting sources and pinned
 * licenses are recorded in fixtures/gh-actions/SOURCES.md; no donor code copied.
 * Every accepted character remains in the original first-row source span.
 */
export function ghActionsPreambleLength(output: string): number | undefined {
  const hide = "\x1b[?25l", show = "\x1b[?25h", erase = "\r\x1b[K";
  const cyan = "\x1b[36m", reset = "\x1b[0m", frames = "⣾⣽⣻⢿⡿⣟⣯⣷";
  if (!output.startsWith(hide)) return 0;
  let offset = 0, color: boolean | undefined;
  const take = (literal: string): boolean => {
    if (!output.startsWith(literal, offset)) return false;
    offset += literal.length;
    return offset <= 64 * 1024;
  };
  // The admitted explicit-run and job-only paths each start/stop three
  // unlabelled indicators. Prompting and other commands are outside admission.
  for (let episode = 0; episode < 3; episode++) {
    if (!take(hide)) return;
    let frame = 0;
    while (!output.startsWith(show, offset)) {
      if (!take(erase + "\r")) return;
      const colored = output.startsWith(cyan, offset);
      if (color !== undefined && colored !== color) return;
      color = colored;
      if (colored && !take(cyan)) return;
      if (!take(frames[frame++ % frames.length]!)) return;
      if (colored && !take(reset)) return;
    }
    if (!take(show) || !take(erase)) return;
  }
  if (output.startsWith(hide, offset)) return;
  return offset;
}
