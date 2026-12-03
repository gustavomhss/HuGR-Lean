import { readLocalText } from "./package-script.js";

const registryKey = /^(?:registry|@[^\s=]+:registry|\/\/[^\s=]+:(?:_authToken|_auth|username|_password|certfile|keyfile))$/iu;

export function configCanRedirect(path: string, safe: (source: string) => boolean): boolean {
  try {
    const source = readLocalText(path);
    return source === undefined || !safe(source);
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ENOENT";
  }
}

export function registryOnly(source: string): boolean {
  if (/\r(?!\n)|[\x00-\x08\x0b\x0c\x0e-\x1f]/u.test(source)) return false;
  return source.split(/\r?\n/u).every(line => {
    const text = line.trim();
    return !text || /^[#;]/u.test(text) || registryKey.test(text.split("=", 1)[0]!.trim());
  });
}

export function hasOnlyYamlKeys(source: string, keys: ReadonlySet<string>): boolean {
  // Recognize ordinary data mappings. YAML directives, flow mappings, merge
  // keys, quoted keys and other settings leave reporting to pnpm.
  if (/\r(?!\n)|[^\S \t\r\n]|[\x00-\x08\x0e-\x1f\x7f-\x9f]/u.test(source)) return false;
  let hasKey = false;
  for (const line of source.split(/\r?\n/u)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (hasKey && line.startsWith(" ")) continue;
    const key = /^([A-Za-z_][A-Za-z0-9_-]*):(?:[ \t]|$)/u.exec(line)?.[1];
    if (!key || !keys.has(key)) return false;
    hasKey = true;
  }
  return true;
}
