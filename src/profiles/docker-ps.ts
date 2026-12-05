import { isIP } from "node:net";
import { lines } from "../core/lines.js";
import type { Observation, Piece, Profile, Reduction, Span } from "../core/types.js";

const headers = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"] as const;
const commands = new Set(["docker ps", "docker ps -a", "docker ps --all"]);
const headerPattern = /^CONTAINER ID( {3,})IMAGE( {3,})COMMAND( {3,})CREATED( {3,})STATUS( {3,})PORTS( {3,})NAMES$/u;
const duration = "(?:Less than a second|1 second|[1-9][0-9]* seconds|About a minute|[1-9][0-9]* minutes|About an hour|[1-9][0-9]* hours|[1-9][0-9]* days|[1-9][0-9]* weeks|[1-9][0-9]* months|[1-9][0-9]* years)";
const created = new RegExp(`^${duration} ago$`, "u");
const status = new RegExp(`^(?:Created|Dead|Removal In Progress|Up ${duration}(?: \\(Paused\\)| \\(healthy\\)| \\(unhealthy\\)| \\(health: starting\\))?|(?:Exited|Restarting) \\(-?[0-9]+\\) ${duration} ago)$`, "u");
const name = "[A-Za-z0-9][A-Za-z0-9_.-]*(?:/[A-Za-z0-9][A-Za-z0-9_.-]*)*";
const names = new RegExp(`^${name}(?:,${name})*$`, "u");

function portRange(value: string): boolean {
  const values = value.split("-").map(Number);
  return values.length <= 2 && values.every(port => Number.isInteger(port) && port > 0 && port <= 65535) &&
    (values.length === 1 || values[0]! <= values[1]!);
}

function ports(value: string): boolean {
  if (!value) return true;
  return value.split(", ").every(entry => {
    const match = /^(?:(\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-fA-F:]+\]|[0-9a-fA-F:]*:):([0-9]+(?:-[0-9]+)?)->)?([0-9]+(?:-[0-9]+)?)\/(?:tcp|udp|sctp)$/u.exec(entry);
    if (!match || !portRange(match[3]!) || (match[2] !== undefined && !portRange(match[2]))) return false;
    const address = match[1];
    // isIP is a pure string validator; the profile never opens a socket.
    return !address || isIP(address.startsWith("[") ? address.slice(1, -1) : address) !== 0;
  });
}

function container(cells: readonly string[]): boolean {
  return /^[a-f0-9]{12}$/u.test(cells[0]!) &&
    /^(?:<no image>|[A-Za-z0-9][A-Za-z0-9._:/@+-]*)$/u.test(cells[1]!) &&
    /^"(?:[^"\\]|\\(?:[abfnrtv\\"]|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}))*"$/u.test(cells[2]!) &&
    created.test(cells[3]!) && status.test(cells[4]!) && ports(cells[5]!) && names.test(cells[6]!);
}

function reduce(output: string, observation: Observation): Reduction | undefined {
  if (observation.source !== "shell" || observation.completeness !== "complete" ||
      observation.termination.kind !== "exited" || observation.termination.code !== 0 ||
      observation.presentation !== "unknown" || !commands.has(observation.command) ||
      !output.endsWith("\n") || /[^\x20-\x7e\r\n]|\r(?!\n)/u.test(output)) return;
  // Native Unicode column widths are outside this first slice. Decline before
  // interpreting offsets; every accepted character has one UTF-16 code unit.
  const rows = lines(output), heading = rows[0];
  if (rows.length < 2 || !heading || !headerPattern.test(heading.text)) return;
  const ending = output.slice(heading.span[0] + heading.text.length, heading.span[1]);
  const starts = headers.map(label => heading.text.indexOf(label));
  const maxima: number[] = headers.map(label => label.length);
  const pieces: Piece[] = [], required: Span[] = [], seen = new Set<string>();
  function keep(start: number, end: number): void {
    if (start === end) return; // The adjacent separators retain an empty cell.
    const span: Span = [start, end];
    pieces.push(span);
    required.push(span);
  }
  for (const [rowIndex, row] of rows.entries()) {
    if (row.text.length < starts[6]! ||
        output.slice(row.span[0] + row.text.length, row.span[1]) !== ending) return;
    const cells: string[] = [];
    for (let column = 0; column < headers.length; column++) {
      const start = starts[column]!, stop = starts[column + 1] ?? row.text.length;
      const padded = row.text.slice(start, stop), cell = padded.replace(/ +$/u, "");
      // Only native column padding can disappear. Last-column padding, leading
      // spaces in a nonempty cell, and short/misaligned boundaries are unknown.
      if (cell.startsWith(" ") || (column < 6 ? padded.length - cell.length < 3 : padded !== cell)) return;
      cells.push(cell);
      maxima[column] = Math.max(maxima[column]!, cell.length);
      if (column) pieces.push({ text: "\t" });
      keep(row.span[0] + start, row.span[0] + start + cell.length);
    }
    if (rowIndex === 0) {
      if (cells.some((cell, column) => cell !== headers[column])) return;
    } else {
      if (!container(cells) || seen.has(cells[0]!)) return;
      seen.add(cells[0]!);
    }
    keep(row.span[0] + row.text.length, row.span[1]);
  }
  // Docker's default table uses minimum width 10 and three padding spaces.
  // Check against every row so a shifted or extra column cannot hide as padding.
  for (let column = 0; column < 6; column++) {
    if (starts[column + 1]! - starts[column]! !== Math.max(10, maxima[column]! + 3)) return;
  }
  return { pieces, required };
}

export const dockerPsProfile: Profile = {
  id: "docker-ps",
  match: argv => argv[0] === "docker" && argv[1] === "ps" &&
    (argv.length === 2 || (argv.length === 3 && (argv[2] === "-a" || argv[2] === "--all"))),
  reduce,
};
