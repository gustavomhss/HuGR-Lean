// Recognize a bounded statement and literal vocabulary. There is no config
// execution in Lean; the native CLI still loads the user's actual config.
const token = /(?:[ \t\r\n]+|\/\/[^\r\n\u2028\u2029]*|\/\*[\s\S]*?\*\/)|([A-Za-z_$][\w$]*|'[@\w/.-]+'|"[@\w/.-]+"|[()[\]{},:;])/gyu;
const configuration = /^import \{ defineConfig(?: ,)? \} from "(vite|vitest\/config)"(?: ;)?( import react from "@vitejs\/plugin-react"(?: ;)?)? export default defineConfig \( \{ (.+?) \} \)(?: ;)?$/u;
const pluginList = /^plugins : \[ react \( \)(?: ,)? \](?: , (.+))?$/u;

function literalTestOptions(value: string): boolean {
  const body = /^test : \{ (.+?) \}$/u.exec(value)?.[1];
  if (!body) return false;
  const options = new Set<string>();
  for (const field of body.replace(/ ,$/u, "").split(" , ")) {
    const option = /^(environment : "(?:node|jsdom)"|globals : (?:true|false)|reporters : (?:"default"|\[ "default" \]))$/u.exec(field);
    const name = option?.[1]?.split(" ", 1)[0];
    if (!name || options.has(name)) return false;
    options.add(name);
  }
  return true;
}

export function recognizeReactConfig(source: string, kind: "vite" | "vitest"): "react" | "test" | undefined {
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
  if (!match || (kind === "vite" && match[1] !== "vite")) return;
  const body = match[3]!.replace(/ ,$/u, "");
  if (match[2]) {
    const plugins = pluginList.exec(body);
    if (plugins && (!plugins[1] || literalTestOptions(plugins[1]))) return "react";
  } else if (kind === "vitest" && literalTestOptions(body)) return "test";
}
