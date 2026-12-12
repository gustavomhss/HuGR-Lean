import assert from "node:assert/strict";

const stringToken = /"(?:[^"\\]|\\.)*"/u;
const tokenSource = stringToken.source + '|[@%^][1-9]\\d*|[^\\s"@%^,:[\\]{}]+|[,:\\[\\]{}]|[ \\t\\n\\r]+';
const isString = (token: string | undefined): token is string => token?.startsWith('"') === true;
function literals(source: string): string[] {
  const lexer = new RegExp(tokenSource, "yu");
  const tokens: string[] = [];
  while (lexer.lastIndex < source.length) {
    const match = lexer.exec(source);
    assert.ok(match, "unknown syntax in compact JSON");
    if (!/^[ \t\n\r]/u.test(match[0])) tokens.push(match[0]);
  }
  return tokens;
}

export function jsonLexemes(source: string): string {
  return source.replace(/("(?:[^"\\]|\\.)*")|[\t\n\r ]+/gu, (_, literal: string | undefined) => literal ?? "");
}

type Column =
  | { readonly key: string }
  | { readonly key: string; readonly literal: string }
  | { readonly key: string; readonly prefix: string; readonly anchor: string; readonly suffix: string };

function readSchema(definition: string, parsed: unknown): Column[] {
  assert.ok(Array.isArray(parsed) && parsed.every(value => typeof value === "string" ||
    Array.isArray(value) && typeof value[0] === "string" &&
      (value.length === 2 || value.length === 4 && value.every(item => typeof item === "string"))),
  "invalid schema");
  const stream = literals(definition).slice(1, -1);
  const columns: Column[] = [];
  for (let index = 0; index < stream.length;) {
    const token = stream[index++]!;
    if (isString(token)) columns.push({ key: token });
    else {
      assert.equal(token, "[");
      const key = stream[index++];
      assert.ok(isString(key));
      assert.equal(stream[index++], ",");
      const start = index, stack: string[] = [];
      do {
        const part = stream[index++];
        assert.ok(part, "unfinished fixed JSON value");
        if (part === "[" || part === "{") stack.push(part);
        else if (part === "]" || part === "}") assert.equal(stack.pop(), part === "]" ? "[" : "{");
      } while (stack.length);
      const value = stream.slice(start, index).join("");
      if (stream[index] !== ",") columns.push({ key, literal: value });
      else {
        index++;
        const anchor = stream[index++];
        assert.equal(stream[index++], ",");
        const suffix = stream[index++];
        assert.ok(isString(value) && isString(anchor) && isString(suffix));
        columns.push({ key, prefix: JSON.parse(value), anchor, suffix: JSON.parse(suffix) });
      }
      assert.equal(stream[index++], "]");
    }
    if (index < stream.length) assert.equal(stream[index++], ",");
  }
  return columns;
}

function expandRow(columns: readonly Column[], cells: readonly string[]): string {
  const keys = columns.filter(column => !("literal" in column) && !("anchor" in column));
  assert.equal(cells.length, keys.length, "schema width");
  const literalCells = new Map(keys.map((column, index) => [column.key, cells[index]!]));
  return "{" + columns.map(column => {
    if ("literal" in column) return column.key + ":" + column.literal;
    if ("anchor" in column) {
      const anchor = literalCells.get(column.anchor);
      assert.ok(anchor && (isString(anchor) || /^(?:0|[1-9]\d*)$/u.test(anchor)), "missing URL anchor");
      return column.key + ':"' + column.prefix + (isString(anchor) ? anchor.slice(1, -1) : anchor) + column.suffix + '"';
    }
    return column.key + ":" + literalCells.get(column.key);
  }).join(",") + "}";
}

/** Independent test/benchmark reader. Every expanded scalar retains its original spelling. */
export function expandJsonReferences(view: string): string {
  const sections = view.split("\n---\n");
  assert.equal(sections.length, 2, "compact JSON framing");
  const [definitions, body] = sections;
  assert.ok(definitions && body);
  const [heading, ...lines] = definitions.split("\n");
  assert.ok(heading?.startsWith("Lean JSON |"));
  const dictionary = new Map<string, string>();
  const schemas = new Map<string, Column[]>();
  for (const line of lines) {
    const match = /^([@%^][1-9]\d*) = (.+)$/su.exec(line);
    assert.ok(match);
    assert.ok(!dictionary.has(match[1]!), "duplicate reference");
    const [label, definition] = [match[1]!, match[2]!];
    const parsed: unknown = JSON.parse(definition);
    if (label.startsWith("%")) schemas.set(label, readSchema(definition, parsed));
    if (label.startsWith("^")) assert.equal(typeof parsed, "string", "invalid prefix");
    dictionary.set(label, definition);
  }

  const stream = literals(body);
  let position = 0;
  const next = () => stream[position++];
  function list(end: string, item: () => string): string[] {
    const output: string[] = [];
    if (stream[position] !== end) {
      output.push(item());
      while (stream[position] === ",") { position++; output.push(item()); }
    }
    assert.equal(next(), end);
    return output;
  }
  function value(): string {
    const token = next();
    assert.ok(token);
    if (token === "[") return "[" + list("]", value).join(",") + "]";
    if (token === "{") {
      return "{" + list("}", () => {
        const key = next();
        assert.ok(isString(key));
        assert.equal(next(), ":");
        return key + ":" + value();
      }).join(",") + "}";
    }
    if (/^[@%^]/u.test(token)) {
      const definition = dictionary.get(token);
      assert.ok(definition, "undefined reference");
      if (token.startsWith("@")) return definition;
      if (token.startsWith("^")) {
        const suffix = next();
        assert.ok(isString(suffix) && isString(definition));
        return definition.slice(0, -1) + suffix.slice(1);
      }
      assert.equal(next(), "[");
      return expandRow(schemas.get(token)!, list("]", value));
    }
    return token;
  }
  const result = value();
  assert.equal(position, stream.length, "unused body tokens");
  JSON.parse(result);
  return result;
}
