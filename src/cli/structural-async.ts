// Bound cold tokenization without blocking signal delivery or the output relay.
// This uses a local Worker only after the existing capture has finished.
import { existsSync } from "node:fs";
import { Worker } from "node:worker_threads";
import { tokenizeCommand } from "../core/command.js";
import { turboProfile } from "../profiles/turbo.js";
import { decodeStructuralDocument } from "../profiles/structural/document.js";
import { MAX_BYTES } from "../profiles/structural/work.js";
import { dockerHybridCommand } from "./structural-docker-family.js";
import { boundedDockerHybrid } from "./structural-docker-async.js";

export const structuralReplyMs = 1500;

export function structuralRouteEnabled(command: string): boolean {
  const argv = tokenizeCommand(command);
  // The Docker family owns refusal even without a tokenizer asset.
  return !!dockerHybridCommand(command) || !!argv && turboProfile.match(argv) &&
    existsSync(new URL("./structural-tokenizer-assets/tokenizer.cjs", import.meta.url));
}

/** A one-shot worker never owns a producer or a stdout descriptor. */
export function boundedStructuralView(command: string, output: string, signal?: AbortSignal,
  budgetMs = structuralReplyMs): Promise<string | undefined> {
  const size = Buffer.byteLength(output, "utf8");
  const docker=dockerHybridCommand(command);
  if (signal?.aborted || size > MAX_BYTES || !structuralRouteEnabled(command) ||
      !Number.isSafeInteger(budgetMs) || budgetMs < 1 || budgetMs > structuralReplyMs) return Promise.resolve(undefined);
  if(docker){
    if(size===0||!existsSync(new URL("./structural-tokenizer-assets/tokenizer.cjs", import.meta.url)))return Promise.resolve(undefined);
    return boundedDockerHybrid(docker,output,signal,budgetMs);
  }
  if(size<1024)return Promise.resolve(undefined);
  return new Promise(resolve => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./structural-worker.js", import.meta.url), {
        workerData: { command, output }, execArgv: [], resourceLimits: { maxOldGenerationSizeMb: 128 },
      });
    } catch { resolve(undefined); return; }
    let finished = false;
    const stop = (view?: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      // A cancelled or failed worker may never publish. No stdout belongs to it.
      worker.unref();
      void worker.terminate().catch(() => {});
      resolve(view);
    };
    const abort = () => stop();
    const timer = setTimeout(abort, budgetMs);
    worker.on("error", abort);
    worker.once("exit", abort);
    worker.once("message", (message: unknown) => {
      try {
        if (signal?.aborted || typeof message !== "string" || Buffer.byteLength(message, "utf8") >= size ||
          decodeStructuralDocument(message) !== output) return stop();
        stop(message);
      } catch { stop(); }
    });
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
  });
}
