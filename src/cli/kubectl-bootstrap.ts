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
const preservationChecks = String.raw`
static int unsafe_environment(int launch) {
  for (char **item = environ; *item; ++item) {
    if (!strncmp(*item, "BASH_", 5) || !strncmp(*item, "NODE_", 5) || !strncmp(*item, "LD_", 3) ||
        !strncmp(*item, "SHELLOPTS=", 10) || !strncmp(*item, "BASHOPTS=", 9) || !strncmp(*item, "ENV=", 4)) {
      // Explicit empty startup options already admitted by process launch
      // carry no setting. Never admit exported function names, even empty.
      if (launch && (!strcmp(*item, "SHELLOPTS=") || !strcmp(*item, "BASHOPTS=") ||
          !strcmp(*item, "BASH_ENV=") || !strcmp(*item, "NODE_OPTIONS=") ||
          !strcmp(*item, "NODE_V8_COVERAGE=") || !strcmp(*item, "NODE_DEBUG=") ||
          !strcmp(*item, "NODE_DEBUG_NATIVE=") || !strcmp(*item, "NODE_REDIRECT_WARNINGS="))) continue;
      return 1;
    }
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

`;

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

${preservationChecks}int main(int argc, char **argv) {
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
  if (ordinary_argv0 && literal && !unsafe_environment(0) && ordinary_signals() && ordinary_descriptors() &&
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
  return compileSource(output, declarations + "\n" + source);
}

async function compileSource(output: string, contents: string): Promise<boolean> {
  const input = output + ".c";
  await writeFile(input, contents, { mode: 0o600 });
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

// Process-scoped launch uses the same native preservation checks before a
// language runtime can consume inherited shell state. This relocatable
// helper's route is derived from the actual kernel executable path, not argv0.
const launchSource = String.raw`
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/auxv.h>
#include <sys/stat.h>
#include <unistd.h>
extern char **environ;

${preservationChecks}

static int executable_file(const char *path) {
  struct stat info;
  return path && path[0] == '/' && stat(path, &info) == 0 &&
      S_ISREG(info.st_mode) && access(path, X_OK) == 0;
}

static int ordinary_environment_names(void) {
  for (char **item = environ; *item; ++item) {
    const unsigned char *p = (const unsigned char *)*item;
    if (!((*p >= 'A' && *p <= 'Z') || (*p >= 'a' && *p <= 'z') || *p == '_')) return 0;
    for (; *p && *p != '='; ++p)
      if (!((*p >= 'A' && *p <= 'Z') || (*p >= 'a' && *p <= 'z') ||
            (*p >= '0' && *p <= '9') || *p == '_')) return 0;
    if (*p != '=') return 0;
  }
  return 1;
}

static char *concat(const char *a, const char *b) {
  size_t x = strlen(a), y = strlen(b);
  char *out = malloc(x + y + 1);
  if (out) { memcpy(out,a,x); memcpy(out+x,b,y+1); }
  return out;
}

static int same_file_path(const char *a, const char *b) {
  struct stat x, y;
  return stat(a, &x) == 0 && stat(b, &y) == 0 && x.st_dev == y.st_dev && x.st_ino == y.st_ino;
}

// Match the existing metadata-free native fallback: remove only this
// package's alias directories, including repeated trailing slashes.
static int managed_target(const char *target, const char *root) {
  const char *suffixes[] = {"/bash/bash","/sh/sh","/shell/shell"};
  for (size_t i=0;i<sizeof suffixes/sizeof suffixes[0];++i) {
    char *path=concat(root,suffixes[i]);
    if (!path) return 1;
    int same=same_file_path(target,path);
    free(path);
    if (same) return 1;
  }
  return 0;
}

static int strip_alias_paths(const char *root) {
  const char *path = getenv("PATH");
  if (!path) path = "/usr/bin:/bin";
  char *kept = malloc(strlen(path) + 1);
  char *bash = concat(root,"/bash"), *sh = concat(root,"/sh");
  if (!kept || !bash || !sh) {
    free(kept); free(bash); free(sh); return 0;
  }
  size_t offset = 0;
  int count = 0;
  for (const char *start = path;;) {
    const char *end = strchr(start, ':');
    size_t len = end ? (size_t)(end - start) : strlen(start), key = len;
    while (key && start[key-1] == '/') --key;
    int managed = (key == strlen(bash) && !memcmp(start, bash, key)) ||
                  (key == strlen(sh) && !memcmp(start, sh, key));
    if (!managed) {
      char *component = len ? strndup(start,len) : strdup(".");
      if (!component) { free(kept); free(bash); free(sh); return 0; }
      managed = same_file_path(component,bash) || same_file_path(component,sh);
      free(component);
    }
    if (!managed) {
      if (count++) kept[offset++] = ':';
      memcpy(kept + offset, start, len); offset += len;
    }
    if (!end) break;
    start = end + 1;
  }
  kept[offset] = 0;
  int okay = count > 0 && setenv("PATH", kept, 1) == 0;
  free(kept); free(bash); free(sh);
  return okay;
}

static int native_exec(const char *target, char **argv) {
  execvp(target, argv);
  int error = errno;
  dprintf(STDERR_FILENO, "%s: %s\n", target, strerror(error));
  return error == ENOENT ? 127 : 126;
}

// Construct collector-only metadata without modifying the original environment.
// If execve fails, the producer has not started and native fallback inherits
// exactly the old environment, descriptors, arguments and signal dispositions.
static void enter_collector(const char *node, const char *collector, const char *target,
                            const char *alias, int argc, char **argv) {
  size_t envc = 0, kept = 0;
  while (environ[envc]) ++envc;
  char **nextenv = calloc(envc + 3, sizeof(char *));
  char **next = calloc((size_t)argc + 2, sizeof(char *));
  char *targetvar = concat("HUGR_LEAN_LAUNCH_TARGET=",target);
  char *arg0var = concat("HUGR_LEAN_LAUNCH_ARGV0=",alias);
  if (nextenv && next && targetvar && arg0var) {
    for (size_t i = 0; i < envc; ++i) {
      if (strncmp(environ[i], "HUGR_LEAN_LAUNCH_TARGET=", 24) &&
          strncmp(environ[i], "HUGR_LEAN_LAUNCH_ARGV0=", 23)) nextenv[kept++] = environ[i];
    }
    nextenv[kept++] = targetvar; nextenv[kept++] = arg0var;
    next[0] = (char *)node; next[1] = (char *)collector;
    for (int i = 1; i < argc; ++i) next[i+1] = argv[i];
    execve(node, next, nextenv);
  }
  free(nextenv); free(next); free(targetvar); free(arg0var);
}

int main(int argc, char **argv) {
  const char *execfn = (const char *)getauxval(AT_EXECFN);
  char *entry = execfn ? realpath(execfn, NULL) : NULL;
  if (!entry || argc < 1) return 126;
  const char *name = strrchr(entry, '/');
  if (!name) return 126;
  ++name;
  int shell_entry = !strcmp(name,"shell");
  const char *key = shell_entry ? "HUGR_LEAN_LAUNCH_SHELL" :
    !strcmp(name,"bash") ? "HUGR_LEAN_LAUNCH_BASH" :
    !strcmp(name,"sh") ? "HUGR_LEAN_LAUNCH_SH" : NULL;
  if (!key) return 126;
  char *root = strdup(entry);
  if (!root) return 126;
  char *slash = strrchr(root,'/');
  if (!slash) return 126;
  *slash = 0; slash = strrchr(root,'/');
  if (!slash) return 126;
  *slash = 0;
  const char *target = getenv(key);
  if (!target || !*target) {
    // Metadata-free aliases delegate using the caller's actual remaining PATH,
    // not an invented alternative executable.
    if (shell_entry) { argv[0] = "/bin/sh"; return native_exec("/bin/sh",argv); }
    if (!strip_alias_paths(root)) return 127;
    return native_exec(name,argv);
  }
  // Nonempty but malformed metadata must not select some different program.
  if (target[0] != '/' || managed_target(target,root)) return 126;
  const char *node = getenv("HUGR_LEAN_LAUNCH_NODE");
  const char *collector = getenv("HUGR_LEAN_LAUNCH_COLLECTOR");
  int ordinary_argv0 = shell_entry ? (!strcmp(argv[0],execfn) || !strcmp(argv[0],entry)) : !strcmp(argv[0],name);
  int literal = ascii(target);
  for (int i=1;i<argc;++i) if (!ascii(argv[i])) literal=0;
  if (ordinary_argv0 && literal && executable_file(target) && !unsafe_environment(1) &&
      ordinary_environment_names() && ordinary_signals() && ordinary_descriptors() &&
      executable_file(node) && collector && collector[0]=='/' && access(collector,R_OK)==0) {
    enter_collector(node,collector,target,shell_entry ? "" : name,argc,argv);
  }
  // Exact native fallback before Bash, Dash or Node can consume the environment.
  // The explicit SHELL entry historically delegates with the native shell argv0.
  if (shell_entry) argv[0]=(char *)target;
  return native_exec(target,argv);
}
`;

/** Build a relocatable Linux entry, using the existing optional static compiler. */
export async function buildLaunchPreservingEntry(output: string): Promise<boolean> {
  return available() && compileSource(output, launchSource);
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
