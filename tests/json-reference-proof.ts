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

/** Independent test/benchmark reader. Every expanded scalar retains its original spelling. */
export function expandJsonReferences(view: string): string {
  const sections = view.split("\n---\n");
  assert.equal(sections.length, 2, "compact JSON framing");
  const [definitions, body] = sections;
  assert.ok(definitions && body);
  const [heading, ...lines] = definitions.split("\n");
  assert.ok(heading?.startsWith("Lean JSON |"));
  const dictionary = new Map<string, string>();
  for (const line of lines) {
    const match = /^([@%^][1-9]\d*) = (.+)$/su.exec(line);
    assert.ok(match);
    assert.ok(!dictionary.has(match[1]!), "duplicate reference");
    const [label, definition] = [match[1]!, match[2]!];
    const parsed: unknown = JSON.parse(definition);
    if (label.startsWith("%")) assert.ok(Array.isArray(parsed) && parsed.every(value => typeof value === "string"), "invalid schema");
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
      const keys = literals(definition).filter(isString);
      const cells = list("]", value);
      assert.equal(cells.length, keys.length, "schema width");
      return "{" + keys.map((key, index) => key + ":" + cells[index]).join(",") + "}";
    }
    return token;
  }
  const result = value();
  assert.equal(position, stream.length, "unused body tokens");
  JSON.parse(result);
  return result;
}
