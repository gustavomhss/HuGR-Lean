import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

// A real interactive PTY receives one line per prompt, never a shell -c body.
export const interactiveDockerTerminal = String.raw`
import errno, fcntl, json, os, pty, re, select, signal, struct, sys, termios, time
shell, work, encoded = sys.argv[1:]
commands = json.loads(encoded)
pid, fd = pty.fork()
if pid == 0:
    os.chdir(work)
    os.closerange(3, os.sysconf("SC_OPEN_MAX"))
    os.execve(shell, [shell, "-il"], dict(os.environ))
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 37, 240, 0, 0))
prompt = re.compile(rb"\x1eLEAN_PROMPT ([0-9]+)\x1f")
pending = b""
def read_prompt():
    global pending
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        found = prompt.search(pending)
        if found:
            output, pending = pending[:found.start()], pending[found.end():]
            return {"output": output.decode("utf-8"), "status": int(found[1])}
        if select.select([fd], [], [], 0.1)[0]:
            data = os.read(fd, 65536)
            assert data, pending
            pending += data
    raise AssertionError(("No shell prompt", pending))
try:
    initial = read_prompt()
    results = []
    for command in commands:
        os.write(fd, command.encode("utf-8") + b"\n")
        results.append(read_prompt())
    os.write(fd, b"exit 0\n")
    deadline = time.monotonic() + 5
    completed = False
    while time.monotonic() < deadline:
        child, status = os.waitpid(pid, os.WNOHANG)
        if child:
            completed = True
            pid = 0
            assert os.waitstatus_to_exitcode(status) == 0
            break
        if select.select([fd], [], [], 0.1)[0]:
            try: os.read(fd, 65536)
            except OSError as error:
                if error.errno != errno.EIO: raise
    assert completed, "Shell did not exit"
    print(json.dumps({"initial": initial, "results": results}))
finally:
    os.close(fd)
    if pid:
        try: os.kill(pid, signal.SIGKILL)
        except ProcessLookupError: pass
        os.waitpid(pid, 0)
`;


export type DockerTerminalResult = { output: string; status: number };
/** Measure the shell's native DEBUG behavior independently from generated startup. */
export function dockerBashContextSupported(shell: string): boolean {
  const result = spawnSync(shell, ["--noprofile", "--norc", "-c",
    "builtin trap ':' DEBUG\nbuiltin false | builtin true\nbuiltin printf '%s\\n' \"${PIPESTATUS[*]}\""],
  { env: { PATH: "/usr/bin:/bin" }, encoding: "utf8", timeout: 5000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  return result.stdout === "1 0\n";
}

export function runDockerTerminal(shell: string, work: string, env: NodeJS.ProcessEnv, commands: string[]): DockerTerminalResult[] {
  const result = spawnSync("python3", ["-c", interactiveDockerTerminal, shell, work, JSON.stringify(commands)],
    { env, cwd: work, encoding: "utf8", timeout: 35_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  return (JSON.parse(result.stdout) as { results: DockerTerminalResult[] }).results;
}
