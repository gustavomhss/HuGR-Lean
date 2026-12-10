// Bound cold tokenization without blocking signal delivery or the output relay.
// The worker computes only. A separately owned local storage process handles
// Docker publication/readback and is never killed on a display timeout.
import { existsSync } from "node:fs";
import { fork, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { performance } from "node:perf_hooks";
import { tokenizeCommand } from "../core/command.js";
import { turboProfile } from "../profiles/turbo.js";
import { decodeStructuralDocument } from "../profiles/structural/document.js";
import { MAX_BYTES } from "../profiles/structural/work.js";
import { canonicalDockerCommand, dockerStructuralFamily, dockerObservation, object, storageRequest,
  storageReply, verifiedDockerView, type StorageReceipt, type StorageRequest } from "./structural-docker-protocol.js";

export { dockerStructuralFamily };
export const structuralReplyMs = 1500;
const tokenizerAvailable = () => existsSync(new URL("./structural-tokenizer-assets/tokenizer.cjs", import.meta.url));

export function structuralRouteEnabled(command: string): boolean {
  // Route ownership is independent of asset availability: a refused Docker
  // observation must not fall back to the historical conservative renderer.
  if (dockerStructuralFamily(command)) return true;
  const argv = tokenizeCommand(command);
  return !!argv && turboProfile.match(argv) && tokenizerAvailable();
}

/** A one-shot worker never owns a producer, stdout descriptor or storage lock. */
export function boundedStructuralView(command: string, output: string, signal?: AbortSignal,
  budgetMs = structuralReplyMs): Promise<string | undefined> {
  const size = Buffer.byteLength(output, "utf8");
  const docker = dockerStructuralFamily(command);
  if (signal?.aborted || size < (docker ? 1 : 1024) || size > MAX_BYTES ||
      !structuralRouteEnabled(command) || !tokenizerAvailable() ||
      (docker && !canonicalDockerCommand(command)) ||
      !Number.isSafeInteger(budgetMs) || budgetMs < 1 || budgetMs > structuralReplyMs) return Promise.resolve(undefined);
  const observation = canonicalDockerCommand(command) ? dockerObservation(command, output) : undefined;
  const deadline = performance.now() + budgetMs;
  return new Promise(resolve => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./structural-worker.js", import.meta.url), {
        workerData: { command, output }, execArgv: [], resourceLimits: { maxOldGenerationSizeMb: 128 },
      });
    } catch { resolve(undefined); return; }
    let finished = false, replied = false;
    let storage: ChildProcess | undefined, receipt: StorageReceipt | undefined, request: StorageRequest | undefined;
    const closeStorage = () => {
      if (!storage) return;
      // Disconnect requests cooperative cancellation; never kill an owner
      // of an in-flight publication. Its separate PID can finish cleanup.
      try { if (storage.connected) storage.disconnect(); } catch { /* Already closed. */ }
      storage.unref();
    };
    const stop = (view?: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      closeStorage();
      worker.unref();
      void worker.terminate().catch(() => {});
      resolve(view);
    };
    const abort = () => stop();
    const expired = () => finished || signal?.aborted || performance.now() >= deadline;
    const timer = setTimeout(abort, Math.max(1, deadline - performance.now()));
    worker.on("error", abort);
    worker.once("exit", abort);
    // Boot the independent storage owner concurrently with cold tokenization.
    // It receives no observation and cannot acquire a lock before a validated
    // persistence request. Both starts and the reply share the original budget.
    if (observation && !expired()) {
      try {
        storage = fork(fileURLToPath(new URL("./structural-docker-storage-child.js", import.meta.url)), [], {
          detached: true, execArgv: [], stdio: ["ignore", "ignore", "ignore", "ipc"],
          env: { ...process.env, NODE_OPTIONS: undefined },
        });
        storage.on("error", () => { if (!replied) stop(); });
        storage.once("exit", () => { if (!replied) stop(); });
        storage.once("message", (value: unknown) => {
          if (expired() || !request) return stop();
          const reply = storageReply(value, request.kind);
          if (!reply) return stop();
          replied = true;
          receipt = { request, reply };
          closeStorage();
          try { worker.postMessage(reply); } catch { stop(); }
        });
      } catch { stop(); return; }
    }
    worker.on("message", (message: unknown) => {
      try {
        if (expired()) return stop();
        if (!observation) {
          if (typeof message !== "string" || Buffer.byteLength(message, "utf8") >= size ||
              decodeStructuralDocument(message) !== output || expired()) return stop();
          return stop(message);
        }
        const m = object(message);
        if (m?.type === "persist") {
          if (request || !storage?.connected) return stop();
          const next = storageRequest(m.request, output);
          if (!next || expired()) return stop();
          request = next;
          storage.send({ command, output, request: next }, error => { if (error && !replied) stop(); });
          return;
        }
        if (m?.type !== "decision") return stop();
        const view = verifiedDockerView(m.decision, observation, receipt);
        stop(expired() ? undefined : view);
      } catch { stop(); }
    });
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
  });
}
