import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";

const fileLimit = 1024 * 1024;

export function readLocalText(path: string): string | undefined {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const file = fstatSync(fd);
    if (!file.isFile() || file.size > fileLimit) return;
    const bytes = Buffer.alloc(file.size + 1);
    if (readSync(fd, bytes, 0, bytes.length, 0) !== file.size) return;
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, file.size));
  } finally { closeSync(fd); }
}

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
