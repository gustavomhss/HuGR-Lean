import { realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, delimiter, dirname, join } from "node:path";
import type { TerminalReport } from "./foreground-terminal.js";
import { resolveProgram } from "./launch.js";
import { configCanRedirect, hasOnlyYamlKeys, readLocalText, registryOnly } from "./package-script-config.js";
import { framedRunReport, localRunScript } from "./package-script.js";

const classicVersion = /^1\.22\.\d+$/u;
const modernVersion = /^4\.\d+\.\d+$/u;
const corepackPin = /^yarn@(\d+\.\d+\.\d+)(?:\+sha(?:224\.[\da-f]{56}|512\.[\da-f]{128}))?$/u;
const outputPrefix = "\x1b[2K\x1b[1G";
const done = /^(?:✨ {2})?Done in \d+\.\d{2}s\.$/u;
const yarnYaml = new Set(["nodeLinker", "pnpMode", "pnpFallbackMode", "enableStrictSsl", "enableGlobalCache",
  "enableImmutableInstalls", "enableTelemetry", "enableScripts", "enableNetwork", "cacheFolder", "compressionLevel",
  "nmHoistingLimits", "nmMode", "checksumBehavior", "npmRegistryServer", "npmPublishRegistry", "npmAuditRegistry",
  "npmAlwaysAuth", "npmAuthToken", "npmAuthIdent", "npmScopes", "npmRegistries", "packageExtensions"]);
const yarnEnv = new Set(["YARN_NODE_LINKER", "YARN_ENABLE_IMMUTABLE_INSTALLS", "YARN_ENABLE_TELEMETRY",
  "YARN_ENABLE_NETWORK", "YARN_CACHE_FOLDER", "YARN_ENABLE_COLORS", "YARN_ENABLE_HYPERLINKS"]);
const corepackEnv = new Set(["COREPACK_HOME", "COREPACK_ENABLE_NETWORK", "COREPACK_ENABLE_DOWNLOAD_PROMPT"]);
const npmEnv = /^(?:registry|cache|audit|fund|user_agent|update_notifier)$/iu;

function legacyRc(source: string): boolean {
  if (/\r(?!\n)|[\x00-\x08\x0b\x0c\x0e-\x1f]/u.test(source)) return false;
  return source.split(/\r?\n/u).every(line => {
    const text = line.trim();
    return !text || text.startsWith("#") ||
      /^(?:registry|yarn-offline-mirror|yarn-offline-mirror-pruning|cache-folder|disable-self-update-check)[ \t]+(?:"[^"\\]*"|[^\s"'#\\]+)(?:[ \t]+#.*)?$/u.test(text);
  });
}

function directoryOrLegacyRc(path: string): boolean {
  try {
    if (statSync(path).isDirectory()) return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
  }
  return !configCanRedirect(path, legacyRc);
}

function readManifest(path: string): { name?: string; version?: string; packageManager?: unknown; devEngines?: { packageManager?: unknown } } | undefined {
  try {
    const source = readLocalText(path);
    if (source === undefined) throw new Error("Unreadable Yarn manifest");
    return JSON.parse(source) ?? undefined;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

function corepackVersion(cwd: string): string | undefined {
  for (const name of Object.keys(process.env)) {
    if (name.startsWith("COREPACK_") && !corepackEnv.has(name)) return;
  }
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (basename(dir) === "node_modules" || configCanRedirect(join(dir, ".corepack.env"), () => false)) return;
    const manifest = readManifest(join(dir, "package.json"));
    if (manifest?.devEngines?.packageManager !== undefined) return;
    if (manifest?.packageManager !== undefined) {
      return typeof manifest.packageManager === "string" ? corepackPin.exec(manifest.packageManager)?.[1] : undefined;
    }
    // A default selection may only match the explicit Classic output frame.
    if (dir === dirname(dir)) return "1.22.22";
  }
}

function yarnVersion(executable: string, cwd: string): string | undefined {
  const entry = realpathSync(executable);
  const bin = dirname(entry);
  if (basename(entry) !== "yarn.js") return;
  const manifest = readManifest(join(dirname(bin), "package.json"));
  if (basename(bin) === "bin" && (manifest?.name === "yarn" || manifest?.name === "@yarnpkg/cli-dist")) return manifest.version;
  if (basename(bin) === "dist" && manifest?.name === "corepack" && /^0\.33\.\d+$/u.test(manifest.version ?? "")) {
    return corepackVersion(cwd);
  }
}

function nativeConfig(cwd: string): boolean {
  for (const name of Object.keys(process.env)) {
    if (/^(?:PREFIX|DESTDIR)$/iu.test(name) ||
        (/^yarn_/iu.test(name) && !yarnEnv.has(name.toUpperCase())) ||
        (/^npm_config_/iu.test(name) && !npmEnv.test(name.slice("npm_config_".length)))) return false;
  }
  const home = homedir();
  const node = resolveProgram("node", (process.env.PATH ?? "/usr/bin:/bin").split(delimiter)) ?? process.execPath;
  const prefix = dirname(dirname(realpathSync(node)));
  const rc = ["/etc/yarn/config", "/etc/yarnrc", join(prefix, "etc", "yarnrc"),
    join(home, ".config", "yarn", "config"), join(home, ".config", "yarn"), join(home, ".yarn", "config"),
    join(process.env.XDG_CONFIG_HOME || join(home, ".config"), "yarn"), join(home, ".yarnrc")];
  if (!rc.every(directoryOrLegacyRc) ||
      [join(home, ".npmrc"), join(prefix, "etc", "npmrc")].some(path => configCanRedirect(path, registryOnly)) ||
      configCanRedirect(join(home, ".yarnrc.yml"), source => hasOnlyYamlKeys(source, yarnYaml))) return false;
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (configCanRedirect(join(dir, ".yarnrc"), legacyRc) ||
        configCanRedirect(join(dir, ".yarnrc.yml"), source => hasOnlyYamlKeys(source, yarnYaml)) ||
        configCanRedirect(join(dir, ".npmrc"), registryOnly) ||
        configCanRedirect(join(dir, ".env.yarn"), () => false)) return false;
    if (dir === dirname(dir)) return true;
  }
}

function classicReport(report: TerminalReport, version: string, command: string, columns: number): TerminalReport {
  const banner = "yarn run v" + version;
  const script = "$ " + command;
  const clearLine = columns > 0 && columns <= 4096 ? "\r" + " ".repeat(columns - 1) + "\r" : "";
  const frame = (text: string, style: string) => [text, clearLine + text, outputPrefix + text,
    outputPrefix + style + text + "\x1b[22m"];
  function footerStart(line: string): number | undefined {
    if (done.test(line)) return 0;
    for (const prefix of [outputPrefix, clearLine]) {
      if (!prefix) continue;
      const at = line.lastIndexOf(prefix);
      if (at >= 0 && done.test(line.slice(at + prefix.length)) &&
          (at === 0 || report.forwardTail?.(line.slice(0, at)))) return at;
    }
  }
  const framed = framedRunReport(report, [frame(banner, "\x1b[1m"), frame(script, "\x1b[2m")]);
  return {
    ...framed,
    knownLine: line => footerStart(line) !== undefined || framed.knownLine(line),
    reduce(output) {
      if (!output.endsWith("\n")) return;
      const row = output.lastIndexOf("\n", output.length - 2) + 1;
      const footer = footerStart(output.slice(row).replace(/\r?\n$/u, ""));
      if (footer === undefined) return;
      const at = row + footer;
      const reduced = framed.reduce(output.slice(0, at));
      if (reduced !== undefined) return reduced + output.slice(at);
    },
  };
}

export function yarnRunTerminalReport(args: readonly string[], executable: string, columns = process.stdout.columns): TerminalReport | undefined {
  const script = localRunScript(args, "yarn");
  if (!script || /[\p{Cc}\p{Cf}]/u.test(script.command)) return;
  try {
    const cwd = process.cwd();
    const version = yarnVersion(executable, cwd);
    if (!version || !nativeConfig(cwd)) return;
    if (classicVersion.test(version)) return classicReport(script.report, version, script.command, columns);
    if (modernVersion.test(version)) return script.report;
  } catch {
    // Yarn owns discovery and diagnostics whenever configuration is opaque.
  }
}
