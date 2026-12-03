// Recognize a bounded statement and literal vocabulary. There is no config
// execution in Lean; the native CLI still loads the user's actual config.
const token = /(?:[ \t\r\n]+|\/\/[^\r\n\u2028\u2029]*|\/\*[\s\S]*?\*\/)|([A-Za-z_$][\w$]*|'[@\w/.-]+'|"[@\w/.-]+"|[()[\]{},:;])/gyu;
const configuration = /^(?:(import react from "@vitejs\/plugin-react"(?: ;)?) )?import \{ defineConfig(?: ,)? \} from "(vite|vitest\/config)"(?: ;)?(?: (import react from "@vitejs\/plugin-react"(?: ;)?))? export default defineConfig \( \{ (.+?) \} \)(?: ;)?$/u;
const configField = /(?:^| , )(plugins : \[ react \( \)(?: ,)? \]|test : \{ [^{}]+ \})(?= , |$)/gyu;
const testField = /(?:^| , )(environment : "(?:node|jsdom)"|globals : (?:true|false)|reporters : (?:"default"|\[ "default"(?: ,)? \]))(?= , |$)/gyu;

function literalFields(body: string, pattern: RegExp): Map<string, string> | undefined {
  const source = body.replace(/ ,$/u, "");
  const fields = new Map<string, string>();
  let consumed = 0;
  for (const match of source.matchAll(pattern)) {
    const field = match[1]!;
    const key = field.split(" ", 1)[0]!;
    if (fields.has(key)) return;
    fields.set(key, field);
    consumed += match[0].length;
  }
  if (fields.size && consumed === source.length) return fields;
}

export function recognizeReactConfig(source: string, kind: "vite" | "vitest"):
  { configPackage: "vite" | "vitest"; react: boolean } | undefined {
  if (source.length > 8192) return;
  const parts: string[] = [];
  let consumed = 0;
  for (const item of source.matchAll(token)) {
    const value = item[1];
    if (value) parts.push(value.startsWith("'") ? '"' + value.slice(1, -1) + '"' : value);
    consumed += item[0].length;
  }
  if (consumed !== source.length) return;
  const match = configuration.exec(parts.join(" "));
  if (!match || (match[1] && match[3])) return;
  const fields = literalFields(match[4]!, configField);
  if (!fields) return;
  const react = fields.has("plugins");
  if (react !== Boolean(match[1] || match[3]) || (!react && kind === "vite")) return;
  const options = fields.get("test");
  if (options && !literalFields(options.slice("test : { ".length, -" }".length), testField)) return;
  return { configPackage: match[2] === "vite" ? "vite" : "vitest", react };
}
