import { closeSync, constants, openSync, readSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, delimiter, dirname, join } from "node:path";
import { resolveProgram } from "./launch.js";
import { framedRunReport, localRunScript, readLocalText } from "./package-script.js";
import type { TerminalReport } from "./foreground-terminal.js";

const registryKey = /^(?:registry|@[^\s=]+:registry|\/\/[^\s=]+:(?:_authToken|_auth|username|_password|certfile|keyfile))$/iu;
const dataOnlyYaml = new Set(["packages", "catalog", "catalogs", "overrides", "packageExtensions",
  "peerDependencyRules", "allowBuilds", "onlyBuiltDependencies", "ignoredBuiltDependencies",
  "neverBuiltDependencies", "patchedDependencies", "nodeLinker", "hoist", "hoistPattern",
  "publicHoistPattern", "shamefullyHoist", "sharedWorkspaceLockfile", "autoInstallPeers",
  "strictPeerDependencies", "saveExact", "savePrefix", "enablePrePostScripts", "registries", "_auth"]);
const benignEnv = new Set(["registry", "cache", "audit", "fund", "user-agent", "update-notifier"]);

function configCanRedirect(path: string, safe: (source: string) => boolean): boolean {
  try {
    const source = readLocalText(path);
    return source === undefined || !safe(source);
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ENOENT";
  }
}

function registryOnly(source: string): boolean {
  return source.split(/\r?\n/u).every(line => {
    const text = line.trim();
    return !text || /^[#;]/u.test(text) || registryKey.test(text.split("=", 1)[0]!.trim());
  });
}

function dataOnly(source: string): boolean {
  // Recognize ordinary data mappings. YAML directives, flow mappings, merge
  // keys, quoted keys and other settings leave reporting to pnpm.
  if (/\r(?!\n)|[^\S \t\r\n]|[\x00-\x08\x0e-\x1f\x7f-\x9f]/u.test(source)) return false;
  let hasKey = false;
  for (const line of source.split(/\r?\n/u)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (hasKey && line.startsWith(" ")) continue;
    const key = /^([A-Za-z_][A-Za-z0-9_-]*):(?:[ \t]|$)/u.exec(line)?.[1];
    if (!key || !dataOnlyYaml.has(key)) return false;
    hasKey = true;
  }
  return true;
}

function installationConfig(executable: string): string | null | undefined {
  const resolved = realpathSync(executable);
  const name = basename(resolved);
  const bin = dirname(resolved);
  if (basename(bin) === "bin" && /^pnpm\.[cm]js$/u.test(name)) {
    const installation = dirname(bin);
    const source = readLocalText(join(installation, "package.json"));
    const manifest = source ? JSON.parse(source) : undefined;
    if (manifest?.name === "pnpm" && /^(?:10|11)\./u.test(manifest.version)) return join(installation, "dist", "pnpmrc");
  }

  // The standalone pnpm binary has no package-local INI file. Shell and Node
  // launchers may select an installation in another directory at runtime.
  if (name !== "pnpm" && name !== "pnpm-native") return;
  const fd = openSync(resolved, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const header = Buffer.alloc(4);
    if (readSync(fd, header, 0, header.length, 0) !== header.length) return;
    const magic = header.readUInt32BE();
    if (magic === 0x7f454c46 || magic === 0xcffaedfe || magic === 0xfeedfacf ||
        magic === 0xcafebabe || magic === 0xbebafeca) return null;
  } finally { closeSync(fd); }
}

function nativeConfig(cwd: string, executable: string): boolean {
  for (const [name, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (/^(?:PREFIX|DESTDIR|PNPM_HOME_DIR)$/iu.test(name)) return false;
    const key = /^(?:npm|pnpm)_config_(.+)$/iu.exec(name)?.[1]?.toLowerCase().replaceAll("_", "-");
    if (key && !benignEnv.has(key)) return false;
  }

  const home = homedir();
  const config = process.env.XDG_CONFIG_HOME ? join(process.env.XDG_CONFIG_HOME, "pnpm")
    : process.platform === "darwin" ? join(home, "Library", "Preferences", "pnpm")
    : join(home, ".config", "pnpm");
  const node = resolveProgram("node", (process.env.PATH ?? "/usr/bin:/bin").split(delimiter)) ?? process.execPath;
  const builtin = installationConfig(executable);
  if (builtin === undefined) return false;
  const system = join(dirname(dirname(realpathSync(node))), "etc", "npmrc");
  if ([join(home, ".npmrc"), system, join(config, "rc"), ...(builtin ? [builtin] : [])]
      .some(file => configCanRedirect(file, registryOnly)) ||
      configCanRedirect(join(config, "config.yaml"), dataOnly)) return false;

  // A workspace can supply both a shell configuration and executable hooks.
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (configCanRedirect(join(dir, ".npmrc"), registryOnly) ||
        configCanRedirect(join(dir, "pnpm-workspace.yaml"), dataOnly) ||
        [".pnpmfile.cjs", ".pnpmfile.mjs", "package.yaml", "package.json5"]
          .some(file => configCanRedirect(join(dir, file), () => false))) return false;
    if (dir === dirname(dir)) return true;
  }
}

export function pnpmRunTerminalReport(args: readonly string[], executable: string): TerminalReport | undefined {
  const script = localRunScript(args);
  if (!script) return;
  try {
    const cwd = process.cwd();
    if (/[\p{Cc}\p{Cf}]/u.test(cwd + script.command) || !nativeConfig(cwd, executable)) return;
    const { command, name, packageName, version, report } = script;
    const id = `${packageName ?? ""}@${version ?? ""}`;
    const legacy = /^[^\s\p{Cc}\p{Cf}]+$/u.test(id)
      ? framedRunReport(report, [[""], [`> ${id} ${name} ${cwd}`], [`> ${command}`], [""]])
      : undefined;
    const modern = framedRunReport(report, [[`$ ${command}`, `\x1b[2m$ ${command}\x1b[22m`]]);
    return {
      holdCompleteLines: true,
      knownLine: line => modern.knownLine(line) || legacy?.knownLine(line) === true,
      reduce: output => (output.startsWith("$ ") || output.startsWith("\x1b[2m$ ") ? modern : legacy)?.reduce(output),
    };
  } catch {
    // pnpm owns discovery and diagnostics whenever its configuration is opaque.
  }
}
