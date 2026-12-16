import { execFile } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { chmod, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const compiler = "/usr/bin/cc";
// Encode UTF-8 bytes into C literals without allowing escapes to absorb a following digit.
const quote = (value: string) => '"' + [...Buffer.from(value)].map(byte =>
  byte >= 32 && byte <= 126 && byte !== 34 && byte !== 63 && byte !== 92 ? String.fromCharCode(byte) : "\\" + byte.toString(8).padStart(3, "0")).join("") + '"';

function available(): boolean {
  if (process.platform !== "linux") return false;
  try { accessSync(compiler, constants.X_OK); return statSync(compiler).isFile(); }
  catch { return false; }
}

// No language runtime may consume BASH_FUNC_*, change inherited signals, or
// reopen closed standard descriptors before deciding whether Node is safe.
const source = String.raw`
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
extern char **environ;

static int same_file(const struct stat *a, const struct stat *b) {
  return a->st_dev == b->st_dev && a->st_ino == b->st_ino;
}

static char *find_native(void) {
  if (native_shell) return strdup(native_shell);
  const char *path = getenv("PATH");
  if (!path) path = "/usr/bin:/bin";
  struct stat own, info;
  int have_own = stat(installed, &own) == 0;
  char *blocked = NULL;
  for (const char *start = path;;) {
    const char *end = strchr(start, ':');
    size_t length = end ? (size_t)(end - start) : strlen(start);
    char *candidate = malloc((length ? length : 1) + strlen(program) + 2);
    if (!candidate) { free(blocked); return NULL; }
    if (length) memcpy(candidate, start, length);
    else { candidate[0] = '.'; length = 1; }
    candidate[length] = '/';
    strcpy(candidate + length + 1, program);
    if (stat(candidate, &info) == 0 && S_ISREG(info.st_mode) && (!have_own || !same_file(&own, &info))) {
      if (access(candidate, X_OK) == 0) { free(blocked); return candidate; }
      if (!blocked) { blocked = candidate; candidate = NULL; }
    }
    free(candidate);
    if (!end) break;
    start = end + 1;
  }
  return blocked;
}

static int unsafe_environment(void) {
  for (char **item = environ; *item; ++item) {
    if (!strncmp(*item, "BASH_", 5) || !strncmp(*item, "NODE_", 5) || !strncmp(*item, "LD_", 3) ||
        !strncmp(*item, "SHELLOPTS=", 10) || !strncmp(*item, "BASHOPTS=", 9) || !strncmp(*item, "ENV=", 4)) return 1;
  }
  return 0;
}

static int ordinary_signals(void) {
  sigset_t blocked;
  if (sigprocmask(SIG_BLOCK, NULL, &blocked) != 0) return 0;
  for (int number = 1; number < NSIG; ++number) {
    struct sigaction action;
    if (sigismember(&blocked, number) == 1) return 0;
    if (sigaction(number, NULL, &action) == 0) {
      if (action.sa_handler == SIG_IGN) return 0;
    } else if (errno != EINVAL) return 0;
  }
  return 1;
}

static int ordinary_descriptors(void) {
  for (int fd = 0; fd <= 2; ++fd) if (fcntl(fd, F_GETFD) < 0) return 0;
  DIR *directory = opendir("/proc/self/fd");
  if (!directory) return 0;
  int own = dirfd(directory), okay = 1;
  struct dirent *entry;
  while ((entry = readdir(directory))) {
    char *end;
    long fd = strtol(entry->d_name, &end, 10);
    if (entry->d_name != end && !*end && fd > 2 && fd != own) { okay = 0; break; }
  }
  closedir(directory);
  return okay;
}

static int ascii(const char *text) {
  for (const unsigned char *p = (const unsigned char *)text; *p; ++p) if (*p < 32 || *p > 126) return 0;
  return 1;
}

int main(int argc, char **argv) {
  int ordinary_argv0 = argc > 0 && !strcmp(argv[0], native_shell ? installed : program);
  char *context = NULL;
  if (!native_shell) {
    char prefix[64];
    snprintf(prefix, sizeof prefix, "v1:%ld:kubectl ", (long)getppid());
    const char *value = getenv("HUGR_LEAN_KUBECTL_CONTEXT");
    if (value && !strncmp(value, prefix, strlen(prefix))) {
      context = strdup(value);
      unsetenv("HUGR_LEAN_KUBECTL_CONTEXT");
    }
  }
  char *target = find_native();
  if (!target) { dprintf(STDERR_FILENO, "%s: command not found\n", program); return 127; }
  if (native_shell) {
    const char *shell = getenv("SHELL");
    if (shell && !strcmp(shell, installed)) setenv("SHELL", target, 1);
    if (argc > 0 && !strcmp(argv[0], installed)) argv[0] = target;
  }
  int literal = ascii(target);
  for (int i = 1; i < argc; ++i) if (!ascii(argv[i])) literal = 0;
  struct stat enabled;
  if (ordinary_argv0 && literal && !unsafe_environment() && ordinary_signals() && ordinary_descriptors() &&
      stat(state, &enabled) == 0 && S_ISREG(enabled.st_mode) && access(launcher, X_OK) == 0 && access(script, R_OK) == 0) {
    char **next = calloc((size_t)argc + 10, sizeof(char *));
    if (next) {
      int n = 0;
      next[n++] = (char *)launcher; next[n++] = (char *)script;
      if (native_shell) next[n++] = "--shell-entry";
      else { next[n++] = "--kubectl-context"; next[n++] = context ? context : ""; }
      next[n++] = (char *)state; next[n++] = (char *)program; next[n++] = target;
      for (int i = 1; i < argc; ++i) next[n++] = argv[i];
      execve(launcher, next, environ);
      free(next);
    }
  }
  execve(target, argv, environ);
  // Preserve the established native-shell handling of missing interpreters and ENOEXEC.
  char **retry = calloc((size_t)argc + 8, sizeof(char *));
  if (retry) {
    int n = 0;
    retry[n++] = "/bin/bash"; retry[n++] = "-p"; retry[n++] = "-c"; retry[n++] = (char *)fallback;
    retry[n++] = argv[0]; retry[n++] = target;
    for (int i = 1; i < argc; ++i) retry[n++] = argv[i];
    execve("/bin/bash", retry, environ);
  }
  return 126;
}
`;

/** Compile only inside activation's private temporary directory; failure leaves the route native. */
export async function buildPreservingEntry(output: string, directory: string, program: string, launcher: string,
  script: string, fallback: string, nativeShell?: string): Promise<boolean> {
  if (!available()) return false;
  const config = { installed: join(directory, program), state: join(dirname(directory), "enabled"),
    program, launcher, script, fallback, native_shell: nativeShell };
  const declarations = Object.entries(config).map(([name, value]) =>
    `static const char *${name} = ${value === undefined ? "0" : quote(value)};`).join("\n");
  const input = output + ".c";
  await writeFile(input, declarations + "\n" + source, { mode: 0o600 });
  try {
    // Node 22.17.1's util import opens stderr through its diagnostic color setup.
    // This module is also loaded on native fallback; defer that I/O to activation.
    const { promisify } = await import("node:util");
    const exec = promisify(execFile);
    await exec(compiler, ["-std=c11", "-O2", "-static", "-Wall", "-Wextra", "-Werror", input, "-o", output], {
      env: { PATH: "/usr/bin:/bin", LC_ALL: "C", TMPDIR: dirname(output) }, timeout: 10_000, maxBuffer: 256 * 1024,
    });
    await chmod(output, 0o700);
    return true;
  } catch { return false; }
}

/** An unavailable optional compiler creates a native symlink and restores the advertised SHELL. */
export function preservingShellStartup(native: string, entry: string): string {
  if (process.platform !== "linux") return "";
  const shellQuote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
  return `# >>> hugr-lean preserving SHELL >>>
if [ "\${SHELL-}" = ${shellQuote(entry)} ] && [ -L ${shellQuote(entry)} ]; then
  export SHELL=${shellQuote(native)}
fi
# <<< hugr-lean preserving SHELL <<<
`;
}
