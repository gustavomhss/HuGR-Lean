import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
// @ts-expect-error Prospective developer-only diagnostic has no declarations.
import { execute, startNativeServer, OBSERVER_ABORT_REASONS } from "../scripts/observed-output/native-stop-diagnostic/process.mjs";
// @ts-expect-error The diagnostic reuses the immutable historical cleanup gates.
import { closeNativeObservation, lifecycleProblems, normalBackendReceipt } from "../scripts/observed-output/native-stop-diagnostic/observer.mjs";
// @ts-expect-error Immutable developer-only native SSE reader.
import { subscribeNativeEvents } from "../scripts/observed-output/utility-client-native-events.mjs";

type Data = Record<string, any>;
const linux = { skip: process.platform !== "linux" };
// No inherited credentials, host configuration, provider, or OpenCode process.
const local = { cwd: process.cwd(), env: { PATH: "/usr/bin:/bin", LANG: "C.UTF-8" } };
function signalOwned(ownership: Data, signal: NodeJS.Signals) {
  const worker = ownership.worker;
  const stat = readFileSync(`/proc/${worker.pid}/stat`, "utf8");
  const parts = stat.slice(stat.lastIndexOf(") ") + 2).split(" ");
  assert.equal(Number(parts[1]), ownership.supervisorPID);
  assert.equal(Number(parts[2]), worker.pgid);
  assert.equal(parts[19], worker.starttime);
  process.kill(worker.pid, signal);
}

test("fixed observer reasons survive fetch stack annotation without a request", async () => {
  for (const reason of [OBSERVER_ABORT_REASONS.sseFailure, OBSERVER_ABORT_REASONS.backendExit]) {
    const stop = new AbortController(); stop.abort(reason);
    await assert.rejects(fetch("http://127.0.0.1:1/", { signal: stop.signal }), error => error === reason);
  }
  assert.equal(OBSERVER_ABORT_REASONS.sseFailure.name, "AbortError");
});

// The sentinel prints only after its parent has exited and it has been adopted.
// Its output is processed before the supervisor's close event, so the secondary
// abort is synchronized to worker death without racing a guessed sleep delay.
const racingWorker = `
import os, signal, sys, time
signal.signal(signal.SIGUSR1, lambda *_: sys.exit(0))
leader = os.getpid()
if os.fork() == 0:
    deadline = time.monotonic() + 4
    while os.getppid() == leader and time.monotonic() < deadline:
        time.sleep(0.001)
    if os.getppid() != leader:
        os.write(1, b"worker-exit-observed\\n")
        os._exit(0)
    os._exit(2)
signal.alarm(4)
print("worker-ready", flush=True)
while True:
    signal.pause()
`;

async function raceAfterWorkerExit(mode: "kill" | "natural", reason: unknown) {
  const stop = new AbortController();
  let ownership: Data | undefined, output = "", requestedAt: number | undefined, observedAt: number | undefined;
  const trigger = () => {
    if (!ownership || !output.includes("worker-ready\n") || requestedAt !== undefined) return;
    requestedAt = Date.now();
    signalOwned(ownership, mode === "kill" ? "SIGKILL" : "SIGUSR1");
  };
  const receipt = await execute("python3", ["-u", "-c", racingWorker], { ...local, timeout: 6000, signal: stop.signal,
    onIdentity: (ready: Data) => { ownership = ready; trigger(); },
    onStdout: (chunk: string) => {
      output += chunk; trigger();
      if (output.includes("worker-exit-observed\n") && observedAt === undefined) {
        observedAt = Date.now(); stop.abort(reason);
        // A second stop cause must not overwrite the first, even in this callback.
        throw new Error("controlled callback failure after worker exit");
      }
    } });
  assert.notEqual(requestedAt, undefined); assert.notEqual(observedAt, undefined);
  assert.equal(receipt.stdout, "worker-ready\nworker-exit-observed\n");
  assert.equal(receipt.stderr, ""); assert.equal(receipt.timedOut, false);
  assert.equal(receipt.forced, false); assert.equal(receipt.cleanupComplete, true);
  assert.deepEqual(receipt.killedPids, []); assert.deepEqual(receipt.remainingChildren, []);
  assert.match(receipt.failure, /controlled callback failure after worker exit/);
  const request = receipt.stopRequest;
  assert.equal(request.requestedSignal, "SIGTERM");
  assert.equal(request.supervisorPID, receipt.supervisor.pid);
  assert.equal(typeof request.supervisorExitObserved, "boolean");
  assert.equal(typeof request.killReturnValue, "boolean"); assert.equal(request.killErrorCode, null);
  assert(Date.parse(request.requestedAt) >= observedAt!);
  assert(observedAt! >= requestedAt!);
  assert(request.requestedElapsedMilliseconds >= 0 && request.requestedElapsedMilliseconds <= receipt.elapsedMilliseconds);
  assert.equal(receipt.exitCode, mode === "kill" ? null : 0);
  assert.equal(receipt.signal, mode === "kill" ? "SIGKILL" : null);
  return receipt;
}

for (const mode of ["kill", "natural"] as const) {
  test(`secondary JS stop retains the original ${mode} worker result and first fixed cause`, linux, async () => {
    const receipt = await raceAfterWorkerExit(mode, OBSERVER_ABORT_REASONS.sseFailure);
    assert.equal(receipt.stopRequest.reason, "native-sse-failure");
    // The observed worker result stays distinct from a possibly later supervisor signal.
    assert.notEqual(receipt.signal, receipt.stopRequest.requestedSignal);
  });
}

test("unknown abort reasons are not copied into stop-request diagnostics", linux, async () => {
  const untrusted = { message: "untrusted-content-must-not-be-recorded", credential: "fixture-only-value" };
  const receipt = await raceAfterWorkerExit("natural", untrusted);
  assert.equal(receipt.stopRequest.reason, "abort-signal");
  assert(!JSON.stringify(receipt.stopRequest).includes(untrusted.message));
  assert(!JSON.stringify(receipt.stopRequest).includes(untrusted.credential));
});

test("a process with no JS stop request has no invented stop provenance", linux, async () => {
  const receipt = await execute("python3", ["-c", "print('literal-output')"], { ...local, timeout: 6000 });
  assert.equal(receipt.exitCode, 0); assert.equal(receipt.signal, null); assert.equal(receipt.failure, undefined);
  assert.equal(receipt.stdout, "literal-output\n"); assert.equal(receipt.stopRequest, null);
});

const sseBackend = `
import http.server, json, signal, sys, time
class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def do_GET(self):
        if not self.path.startswith("/event?"):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        event = {"id": "evt_ready", "type": "server.connected", "properties": {}}
        self.wfile.write(("data: " + json.dumps(event) + "\\n\\n").encode())
        self.wfile.flush()
        while True:
            time.sleep(0.01)
signal.signal(signal.SIGUSR1, lambda *_: sys.exit(0))
signal.alarm(5)
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
print("opencode server listening on http://127.0.0.1:" + str(server.server_port), flush=True)
server.serve_forever()
`;

for (const mode of ["kill", "natural"] as const) {
  test(`premature fake backend ${mode} remains unqualified after real SSE abort and cleanup`, linux, async () => {
    const stop = new AbortController(), deadline = performance.now() + 6000;
    let backend: Data | undefined, stream: Data | undefined, failureAt: number | undefined, onFailure = () => {};
    const failed = new Promise<void>(resolve => { onFailure = () => {
      failureAt ??= Date.now(); stop.abort(OBSERVER_ABORT_REASONS.sseFailure); resolve();
    }; });
    try {
      backend = await startNativeServer("python3", { ...local, deadline, signal: stop.signal, argv: ["-u", "-c", sseBackend] });
      const current = backend!;
      stream = await subscribeNativeEvents(current.url, { cwd: local.cwd, deadline,
        signal: AbortSignal.any([stop.signal, current.signal]), onFailure });
      assert.equal(stream!.status().ready, true);
      signalOwned(current.ownership, mode === "kill" ? "SIGKILL" : "SIGUSR1");
      await failed;
      const receipt = await current.result;
      assert.equal(receipt.signal, mode === "kill" ? "SIGKILL" : null);
      assert.equal(receipt.exitCode, mode === "kill" ? null : 0);
      assert.equal(receipt.cleanupRequested, false); assert.equal(receipt.timedOut, false);
      assert.equal(receipt.forced, false); assert.deepEqual(receipt.killedPids, []);
      // OS scheduling determines whether SSE failure precedes supervisor close.
      // When it does, the separate request must retain its actual fixed cause.
      if (receipt.stopRequest) {
        assert.equal(receipt.stopRequest.reason, "native-sse-failure");
        assert(Date.parse(receipt.stopRequest.requestedAt) >= failureAt!);
      }
      const closed = await closeNativeObservation({ stream, backend: current, observer: { close: async () => ({ forced: false }) } });
      assert.equal(closed.backendReceipt, receipt);
      assert.equal(normalBackendReceipt(receipt, current.url), false);
      const problems = lifecycleProblems({ backendReceipt: receipt, backendURL: current.url,
        eventsStatus: stream!.status(), lifecycle: closed.lifecycle });
      assert(problems.includes("native backend cleanup failed or exceeded its bound"));
      assert(problems.includes("native SSE cleanup incomplete"));
      assert.equal(stream!.status().termination.afterIntentionalClose, false);
    } finally {
      await stream?.close(); await backend?.close();
    }
  });
}
