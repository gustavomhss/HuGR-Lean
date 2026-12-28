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
          !strcmp(*item, "NODE_DEBUG_NATIVE=") || !strcmp(*item, "NODE_REDIRECT_WARNINGS=") ||
          !strcmp(*item, "NODE_ENV=production"))) continue;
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

async function compileSource(output: string, contents: string, retainLinkEvidence = false): Promise<boolean> {
  const input = output + ".c";
  await writeFile(input, contents, { mode: 0o600 });
  try {
    // Node 22.17.1's util import opens stderr through its diagnostic color setup.
    // This module is also loaded on native fallback; defer that I/O to activation.
    const { promisify } = await import("node:util");
    const exec = promisify(execFile);
    const options = { env: { PATH: "/usr/bin:/bin", LC_ALL: "C", TMPDIR: dirname(output) }, timeout: 10_000, maxBuffer: 256 * 1024 };
    const flags = ["-std=c11", "-O2", "-static", "-Wall", "-Wextra", "-Werror"];
    if (retainLinkEvidence) {
      // Link the actual retained object; the map inventories the archives/CRT
      // used by the distributed static helper. Global runtime builds unchanged.
      await exec(compiler, [...flags, "-c", input, "-o", output + ".o"], options);
      await exec(compiler, ["-static", output + ".o", "-Wl,-Map," + output + ".map", "-o", output], options);
    } else await exec(compiler, [...flags, input, "-o", output], options);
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

// Node represents the environment as Unicode strings and unique property
// names. Validate the entire envp before starting it: malformed UTF-8 cannot
// round-trip, and duplicate names cannot be represented by process.env.
static int valid_utf8(const unsigned char *p) {
  while (*p) {
    unsigned char first = *p++;
    if (first <= 0x7f) continue;
    unsigned char low = 0x80, high = 0xbf;
    int more;
    if (first >= 0xc2 && first <= 0xdf) more = 1;
    else if (first >= 0xe0 && first <= 0xef) {
      more = 2;
      if (first == 0xe0) low = 0xa0;
      if (first == 0xed) high = 0x9f;
    } else if (first >= 0xf0 && first <= 0xf4) {
      more = 3;
      if (first == 0xf0) low = 0x90;
      if (first == 0xf4) high = 0x8f;
    } else return 0;
    if (*p < low || *p > high) return 0;
    ++p;
    for (int i = 1; i < more; ++i, ++p)
      if (*p < 0x80 || *p > 0xbf) return 0;
  }
  return 1;
}

static int ordinary_environment(void) {
  size_t count = 0;
  for (char **item = environ; *item; ++item) {
    // Bound duplicate detection; unusually large environments stay native.
    if (++count > 1024) return 0;
    const unsigned char *start = (const unsigned char *)*item, *p = start;
    if (!((*p >= 'A' && *p <= 'Z') || (*p >= 'a' && *p <= 'z') || *p == '_')) return 0;
    for (; *p && *p != '='; ++p)
      if (!((*p >= 'A' && *p <= 'Z') || (*p >= 'a' && *p <= 'z') ||
            (*p >= '0' && *p <= '9') || *p == '_')) return 0;
    if (*p != '=' || !valid_utf8(p + 1)) return 0;
    size_t name_length = (size_t)(p - start);
    for (char **prior = environ; prior < item; ++prior)
      if (strcspn(*prior, "=") == name_length && !memcmp(*prior, start, name_length)) return 0;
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
// A universal archive has two known package-owned architecture roots.
// Recognize only those sibling entries; a distinct directory/file remains native.
static char *sibling_root(const char *root) {
  const char *arch = strrchr(root, '/');
  if (!arch) return NULL;
  const char *other = !strcmp(arch,"/x64") ? "/arm64" : !strcmp(arch,"/arm64") ? "/x64" : NULL;
  if (!other) return NULL;
  char *parent = strndup(root,(size_t)(arch-root));
  char *sibling = parent ? concat(parent,other) : NULL;
  free(parent);
  return sibling;
}

static int managed_target(const char *target, const char *root) {
  if (same_file_path(target, "/proc/self/exe")) return 1;
  char *sibling = sibling_root(root);
  // Both packaged native roots are known at build time. An ambiguous helper
  // location is not authority to dispatch to another potentially managed file.
  if (!sibling) return 1;
  const char *roots[] = {root,sibling};
  const char *suffixes[] = {"/bash/bash","/sh/sh","/shell/shell"};
  int matched = 0;
  for (size_t j=0;j<sizeof roots/sizeof roots[0] && !matched;++j)
    for (size_t i=0;i<sizeof suffixes/sizeof suffixes[0];++i) {
      char *path=concat(roots[j],suffixes[i]);
      if (!path) { matched=1; break; }
      matched=same_file_path(target,path);
      free(path);
      if (matched) break;
    }
  free(sibling);
  return matched;
}

static int strip_alias_paths(const char *root) {
  const char *path = getenv("PATH");
  if (!path) path = "/usr/bin:/bin";
  char *kept = malloc(strlen(path) + 1);
  char *sibling = sibling_root(root);
  char *owned[] = {concat(root,"/bash"),concat(root,"/sh"),
                  sibling ? concat(sibling,"/bash") : NULL,sibling ? concat(sibling,"/sh") : NULL};
  free(sibling);
  if (!kept || !owned[0] || !owned[1] || !owned[2] || !owned[3]) {
    free(kept);
    for (size_t i=0;i<sizeof owned/sizeof owned[0];++i) free(owned[i]);
    return 0;
  }
  size_t offset = 0;
  int count = 0;
  for (const char *start = path;;) {
    const char *end = strchr(start, ':');
    size_t len = end ? (size_t)(end - start) : strlen(start), key = len;
    while (key && start[key-1] == '/') --key;
    int managed = 0;
    for (size_t i=0;i<sizeof owned/sizeof owned[0];++i)
      if (key == strlen(owned[i]) && !memcmp(start,owned[i],key)) { managed=1; break; }
    if (!managed) {
      char *component = len ? strndup(start,len) : strdup(".");
      if (!component) {
        free(kept);
        for (size_t i=0;i<sizeof owned/sizeof owned[0];++i) free(owned[i]);
        return 0;
      }
      for (size_t i=0;i<sizeof owned/sizeof owned[0];++i)
        if (same_file_path(component,owned[i])) { managed=1; break; }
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
  free(kept);
  for (size_t i=0;i<sizeof owned/sizeof owned[0];++i) free(owned[i]);
  return okay;
}

static int native_exec(const char *target, char **argv) {
  execvp(target, argv);
  int error = errno;
  dprintf(STDERR_FILENO, "%s: %s\n", target, strerror(error));
  return error == ENOENT ? 127 : 126;
}

// Metadata-free native lookup must skip FILE aliases to these helpers too,
// but unrelated directories belong in the actual child's PATH. Delegate
// search/error/ENOEXEC semantics to libc instead of reimplementing execvp.
// Linux execvpe searches the calling process's PATH, not its envp argument.
static int native_path_exec(const char *name, char **argv, const char *root) {
  const char *path = getenv("PATH");
  if (!path) path = "/usr/bin:/bin";
  char *lookup = malloc(strlen(path) + 1);
  char **original = NULL;
  size_t envc = 0, offset = 0;
  int count = 0, changed = 0, error = ENOMEM;
  if (!lookup) goto failed;
  for (const char *start = path;;) {
    const char *end = strchr(start, ':');
    size_t len = end ? (size_t)(end - start) : strlen(start);
    char *component = len ? strndup(start, len) : NULL;
    char *prefix = component ? concat(component, "/") : NULL;
    char *candidate = len ? (prefix ? concat(prefix, name) : NULL) : strdup(name);
    free(component); free(prefix);
    if (!candidate) goto failed;
    int managed = managed_target(candidate, root);
    free(candidate);
    if (managed) changed = 1;
    else {
      if (count++) lookup[offset++] = ':';
      memcpy(lookup + offset, start, len); offset += len;
    }
    if (!end) break;
    start = end + 1;
  }
  lookup[offset] = 0;
  if (!count) { error = ENOENT; goto failed; }
  if (!changed) { free(lookup); return native_exec(name, argv); }

  // Preserve every original envp byte (including duplicates) before any
  // temporary lookup-only mutation. No child sees the filtered PATH.
  while (environ[envc]) ++envc;
  original = calloc(envc + 1, sizeof(char *));
  if (!original) goto failed;
  for (size_t i = 0; i < envc; ++i) {
    original[i] = strdup(environ[i]);
    if (!original[i]) goto failed;
  }
  if (setenv("PATH", lookup, 1) == 0) {
    execvpe(name, argv, original);
    error = errno;
  } else error = errno;
failed:
  if (original) {
    for (size_t i = 0; i < envc; ++i) free(original[i]);
    free(original);
  }
  free(lookup);
  dprintf(STDERR_FILENO, "%s: %s\n", name, strerror(error));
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
  // The package entry is an unprivileged executable, not a privileged
  // dispatcher. Never transfer an elevated or secure-execution identity.
  if (getauxval(AT_SECURE) || getuid() != geteuid() || getgid() != getegid()) return 126;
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
  int ordinary_argv0 = shell_entry ? (!strcmp(argv[0],execfn) || !strcmp(argv[0],entry)) : !strcmp(argv[0],name);
  const char *target = getenv(key);
  if (!target || !*target) {
    // Metadata-free aliases delegate using the caller's actual remaining PATH,
    // not an invented alternative executable.
    if (shell_entry) {
      if (ordinary_argv0) argv[0] = "/bin/sh";
      return native_exec("/bin/sh",argv);
    }
    if (!strip_alias_paths(root)) return 127;
    return native_path_exec(name,argv,root);
  }
  // Nonempty but malformed metadata must not select some different program.
  if (target[0] != '/' || managed_target(target,root)) return 126;
  const char *node = getenv("HUGR_LEAN_LAUNCH_NODE");
  const char *collector = getenv("HUGR_LEAN_LAUNCH_COLLECTOR");
  int literal = ascii(target);
  for (int i=1;i<argc;++i) if (!ascii(argv[i])) literal=0;
  if (ordinary_argv0 && literal && executable_file(target) && !unsafe_environment(1) &&
      ordinary_environment() && ordinary_signals() && ordinary_descriptors() &&
      executable_file(node) && collector && collector[0]=='/' && access(collector,R_OK)==0) {
    enter_collector(node,collector,target,shell_entry ? "" : name,argc,argv);
  }
  // Exact native fallback before Bash, Dash or Node can consume the environment.
  // Translate only the ordinary explicit SHELL alias; custom argv0 and
  // login-shell markers belong to the caller and must survive native exec.
  if (shell_entry && ordinary_argv0) argv[0]=(char *)target;
  return native_exec(target,argv);
}
`;

/** Build a relocatable Linux entry, using the existing optional static compiler. */
export async function buildLaunchPreservingEntry(output: string): Promise<boolean> {
  return available() && compileSource(output, launchSource, true);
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
