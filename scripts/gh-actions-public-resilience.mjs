/** Qualification-only transport recovery, never an installed/product command retry. */
import { performance } from "node:perf_hooks";

function jobs502(result, repository, runId) {
  if (result.error || result.signal != null || result.status !== 1 ||
      !Buffer.isBuffer(result.stdout) || result.stdout.length !== 0 ||
      !Buffer.isBuffer(result.stderr) || result.stderr.length > 4096) return false;
  const base = "https://api.github.com/repos/" + repository + "/actions/runs/" + runId;
  const text = result.stderr.toString("utf8").trim();
  return [base + "/jobs?per_page=100", base + "/attempts/1/jobs?per_page=100"]
    .some(url => text === "failed to get jobs: HTTP 502: Server Error (" + url + ")");
}

/** One extra read-only baseline attempt for the exact observed empty-stdout GitHub jobs 502.
 * No retry for partial bytes, signals, timeout, malformed output, other failures or any model.
 * The caller owns the receipt array so the first failure survives even if the retry throws. */
export async function capturePublicBaseline(native, args, repository, runId, attempts,
    delay = () => new Promise(resolve => setTimeout(resolve, 1000))) {
  for (let ordinal = 1; ordinal <= 2; ordinal++) {
    const started = performance.now();
    const result = native(args);
    const retryable = jobs502(result, repository, runId);
    const outcome = result.error ? "spawn-error" : result.signal != null ? "signal" :
      result.status === 0 ? "success" : retryable ? "github-jobs-http-502" : "other-failure";
    attempts.push({ ordinal, outcome, status: Number.isInteger(result.status) ? result.status : null,
      stdoutBytes: Buffer.isBuffer(result.stdout) ? result.stdout.length : null,
      stderrBytes: Buffer.isBuffer(result.stderr) ? result.stderr.length : null,
      elapsedMs: performance.now() - started });
    if (!retryable || ordinal === 2) return result;
    await delay();
  }
  throw new Error("unreachable baseline retry state");
}

/** Keep every sample's gate outcome. Independent later samples still run, but any failure
 * rejects the aggregate. No sample data or raw exception text is copied into the failure record. */
export async function collectPublicSamples(samples, report, collect, publish) {
  report.status = "started";
  report.sampleAttempts = [];
  for (const sample of samples) {
    const attempt = { name: sample[0], stage: "native-log", status: "started", nativeAttempts: [] };
    report.sampleAttempts.push(attempt);
    publish();
    try {
      await collect(sample, attempt);
      attempt.status = "passed";
      attempt.stage = "complete";
    } catch {
      attempt.status = "failed";
    }
    publish();
  }
  const failed = report.sampleAttempts.filter(item => item.status !== "passed");
  report.status = failed.length ? "failed" : "passed";
  publish();
  if (failed.length) throw new Error("public capture qualification failed: " +
    failed.map(item => item.name + "@" + item.stage).join(", "));
}
