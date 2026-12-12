// Independent bounded reader for a research display; no product admission.
// Deliberately imports no encoder, product decoder or formatting helper.
const MAX_BYTES = 131072;
const MAX_ROWS = 256;
const LABELS = ['State (no elapsed)', 'Image', 'Command', 'Created', 'Ports'];
const NATIVE_LABELS = ['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES'];
const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const STATE = /^(?:Created|Dead|Removal In Progress|Up(?: \((?:Paused|healthy|unhealthy|health: starting)\))?|(?:Exited|Restarting) \(-?\d+\))$/;
const ELAPSED = '(?:Less than a second|About a minute|About an hour|[0-9]+ (?:seconds?|minutes?|hours?|days?|weeks?|months?|years?))';

function requireValue(condition) {
  if (!condition) throw new Error('Unsupported readable display');
}

function linesOf(text) {
  requireValue(typeof text === 'string' && Buffer.byteLength(text) <= MAX_BYTES);
  requireValue(text.length > 0 && text.endsWith('\n') && !/[\r\t\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/.test(text));
  requireValue(Buffer.from(text, 'utf8').toString('utf8') === text);
  const lines = text.slice(0, -1).split('\n');
  requireValue(lines.every(line => line.length > 0 && line === line.trimEnd()));
  return lines;
}

function stateOf(status) {
  if (/^(?:Created|Dead|Removal In Progress)$/.test(status)) return status;
  const ended = new RegExp('^(Exited|Restarting) \\((-?[0-9]+)\\) ' + ELAPSED + ' ago$').exec(status);
  if (ended) return ended[1] + ' (' + ended[2] + ')';
  const up = new RegExp('^Up ' + ELAPSED + '( \\((?:Paused|healthy|unhealthy|health: starting)\\))?$').exec(status);
  requireValue(up);
  return 'Up' + (up[1] ?? '');
}

function parseNative(text) {
  const lines = linesOf(text);
  requireValue(lines.length > 1 && lines.length <= MAX_ROWS + 1);
  const header = lines.shift();
  requireValue(/^CONTAINER ID +IMAGE +COMMAND +CREATED +STATUS +PORTS +NAMES$/.test(header));
  const starts = NATIVE_LABELS.map(label => header.indexOf(label));
  requireValue(starts[0] === 0 && starts.every((n, i) => i === 0 || n > starts[i - 1]));
  const rows = new Map();
  for (const line of lines) {
    requireValue(line.length > starts[6]);
    const cells = starts.map((start, i) => line.slice(start, starts[i + 1]).trimEnd());
    requireValue(cells.every(value => value === value.trimStart()));
    requireValue(/^[0-9a-f]{12}$/.test(cells[0]) && cells[1] && cells[2] && cells[3]);
    const name = cells[6];
    requireValue(NAME.test(name) && !name.includes('..') && name.length <= 256 && !rows.has(name));
    rows.set(name, new Map([
      [LABELS[0], stateOf(cells[4])], ['Image', cells[1]], ['Command', cells[2]],
      ['Created', cells[3]], ['Ports', cells[5]],
    ]));
  }
  return rows;
}

function referenceNames(text, prefix) {
  requireValue(text.length > 0 && !/\s/.test(text));
  const parts = text.split(',');
  requireValue(parts.length <= MAX_ROWS);
  const names = [];
  const push = suffix => {
    const name = prefix + suffix;
    requireValue(NAME.test(name) && !name.includes('..') && name.length <= 256);
    requireValue(names.length < MAX_ROWS && !names.includes(name));
    names.push(name);
  };
  for (const part of parts) {
    const range = /^([0-9]+)\.\.([0-9]+)$/.exec(part);
    if (!range) {
      requireValue(NAME.test(part) && !part.includes('..'));
      push(part);
      continue;
    }
    const [, first, last] = range;
    const a = Number(first), b = Number(last), distance = Math.abs(a - b);
    requireValue(Number.isSafeInteger(a) && Number.isSafeInteger(b) && distance >= 2 && distance < MAX_ROWS);
    const padded = /^0[0-9]/.test(first) || /^0[0-9]/.test(last);
    const width = padded ? first.length : 0;
    requireValue(!padded || first.length === last.length);
    const format = number => width ? String(number).padStart(width, '0') : String(number);
    requireValue(format(a) === first && format(b) === last);
    const step = a < b ? 1 : -1;
    for (let number = a; ; number += step) {
      push(format(number));
      if (number === b) break;
    }
  }
  return names;
}

function fieldValue(label, value) {
  requireValue(value.length > 0 && value === value.trim());
  if (label === LABELS[0]) requireValue(STATE.test(value));
  if (label === 'Ports' && value === '(none)') return '';
  return value;
}

/** Research syntax only. Undefined means unsupported or ambiguous input. */
export function readReadableView(view) {
  try {
    const lines = linesOf(view);
    const header = /^(docker ps(?: -a| --all)?) partial fields \(([1-9][0-9]*) rows\)$/.exec(lines.shift());
    requireValue(header);
    const command = header[1], n = Number(header[2]);
    requireValue(Number.isSafeInteger(n) && n <= MAX_ROWS);
    const footer = /^\[full output: hugr-lean recall ([0-9a-f]{32})\]$/.exec(lines.pop());
    requireValue(footer);
    let prefix = '';
    if (lines[0]?.startsWith('Name prefix=')) {
      const match = /^Name prefix=("(?:[^"\\]|\\.)*"); suffix ranges inclusive$/.exec(lines.shift());
      requireValue(match);
      prefix = JSON.parse(match[1]);
      requireValue(typeof prefix === 'string' && prefix.length > 0 && prefix.length < 256);
      requireValue(NAME.test(prefix) && !prefix.includes('..') && JSON.stringify(prefix) === match[1]);
    }
    const fields = new Map(), allValues = new Map();
    for (let i = 0; i < LABELS.length; i++) {
      const label = LABELS[i], first = lines.shift();
      requireValue(typeof first === 'string');
      if (first.startsWith(label + ' (all): ')) {
        allValues.set(label, fieldValue(label, first.slice(label.length + 8)));
        continue;
      }
      requireValue(first === label + ':');
      const map = new Map(), seenValues = new Set();
      const next = LABELS[i + 1];
      while (lines.length && !(next && (lines[0] === next + ':' || lines[0].startsWith(next + ' (all): ')))) {
        const line = lines.shift(), delimiter = line.lastIndexOf(': ');
        requireValue(delimiter > 0);
        const value = fieldValue(label, line.slice(0, delimiter));
        requireValue(!seenValues.has(value));
        seenValues.add(value);
        for (const name of referenceNames(line.slice(delimiter + 2), prefix)) {
          requireValue(!map.has(name) && map.size < n);
          map.set(name, value);
        }
      }
      requireValue(map.size === n);
      fields.set(label, map);
    }
    requireValue(lines.length === 0 && fields.size > 0);
    const names = [...fields.values().next().value.keys()];
    requireValue(names.length === n);
    for (const label of LABELS) {
      if (allValues.has(label)) fields.set(label, new Map(names.map(name => [name, allValues.get(label)])));
      const field = fields.get(label);
      requireValue(field?.size === n && names.every(name => field.has(name)));
    }
    return {command, n, id: footer[1], prefix, names, fields};
  } catch {
    return undefined;
  }
}

/** Verifies every visible field; never claims installed-reader or route admission. */
export function verifyReadableView(view, observation, id) {
  try {
    const parsed = readReadableView(view);
    requireValue(parsed && parsed.command === observation.command && parsed.id === id);
    const native = parseNative(observation.output);
    requireValue(native.size === parsed.n && parsed.names.every(name => native.has(name)));
    for (const label of LABELS) {
      const field = parsed.fields.get(label);
      requireValue(parsed.names.every(name => field.get(name) === native.get(name).get(label)));
    }
    return true;
  } catch {
    return false;
  }
}
