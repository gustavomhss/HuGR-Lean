// New prospective OTLP receiver: unchanged selection/accounting, bounded socket drain.
// Derived from repository utility-client.mjs at 18649ab; historical bytes unchanged.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { selectSpans, accessBlock } from "./utility-client-evidence.mjs";

export const RECEIVER_DRAIN_MILLISECONDS = 1000;
const LIMIT = 16 * 1024 * 1024, json = value => JSON.stringify(value);
const remaining = deadline => { const ms = deadline - performance.now(); assert(Number.isFinite(ms) && ms > 0, "Native session deadline exhausted"); return ms; };
export async function lifecycleReceiver(onAccessBlock = () => {}) {
  const spans = [], errors = [], accessBlocks = [], listeners = new Set(), sockets = new Set(), requests = new Set();
  let bytes = 0, closing, closeReceipt;
  const changed = () => { for (const listener of listeners) listener(); };
  const recordBlock = block => { if (block && !accessBlocks.includes(block)) { accessBlocks.push(block); onAccessBlock(block); } };
  const handle = async (req, res) => {
    if (req.method !== "POST" || !["/v1/traces", "/v1/logs"].includes(req.url)) { res.writeHead(404).end(); return; }
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; assert(size <= LIMIT, "OTLP request too large"); chunks.push(chunk); }
      if (req.url === "/v1/traces") {
        assert(/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? ""), "Expected JSON OTLP exporter");
        bytes += size; assert(bytes <= LIMIT * 4, "OTLP session limit exhausted");
        const added = selectSpans(JSON.parse(Buffer.concat(chunks).toString("utf8"))); spans.push(...added);
        for (const span of added) for (const event of span.events) recordBlock(event.accessBlock);
      } else {
        const logs = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        for (const resource of logs.resourceLogs ?? []) for (const scope of resource.scopeLogs ?? []) for (const log of scope.logRecords ?? [])
          if (log.severityNumber >= 17 || /^(?:ERROR|FATAL)$/.test(log.severityText ?? "")) recordBlock(accessBlock(json(log.body ?? {})));
      }
      res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
    } catch (e) { errors.push(e.message); res.writeHead(400).end(); }
    finally { changed(); }
  };
  const server = createServer((req, res) => {
    const work = handle(req, res); requests.add(work); work.finally(() => requests.delete(work));
  });
  server.on("connection", socket => { sockets.add(socket); socket.once("close", () => sockets.delete(socket)); });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return { spans, errors, accessBlocks, endpoint: `http://127.0.0.1:${server.address().port}`,
    waitFor: (predicate, { deadline, signal }) => new Promise((resolve, reject) => {
      let timer;
      const finish = (error, result) => { clearTimeout(timer); listeners.delete(update); signal?.removeEventListener("abort", update); error ? reject(error) : resolve(result); };
      const update = () => {
        try {
          assert(!signal?.aborted, "Native evidence collection aborted"); assert(!closing, "Native evidence receiver closed"); remaining(deadline);
          assert(!errors.length && !accessBlocks.length, "Native collector/access failure");
          const result = predicate(); assert(!result || typeof result.then !== "function", "Evidence predicate must be synchronous");
          if (result) finish(null, result);
          else { clearTimeout(timer); timer = setTimeout(update, Math.max(1, Math.ceil(deadline - performance.now()))); }
        } catch (e) { finish(e); }
      };
      listeners.add(update); signal?.addEventListener("abort", update, { once: true });
      timer = setTimeout(update, Math.max(0, deadline - performance.now())); update();
    }),
    status: () => ({ ...closeReceipt, openConnections: sockets.size, pendingRequests: requests.size }),
    close: () => {
      if (closing) return closing;
      closeReceipt = { drainMilliseconds: RECEIVER_DRAIN_MILLISECONDS, closeRequestedAt: new Date().toISOString(), forced: false, destroyedConnections: 0, closedAt: null };
      closing = new Promise(resolve => {
        const timer = setTimeout(() => {
          closeReceipt.destroyedConnections = sockets.size; closeReceipt.forced = sockets.size > 0;
          if (closeReceipt.forced) errors.push("OTLP receiver drain exceeded its bound; owned active sockets destroyed");
          server.closeAllConnections(); for (const socket of sockets) socket.destroy();
        }, RECEIVER_DRAIN_MILLISECONDS);
        server.close(async () => {
          clearTimeout(timer); await Promise.allSettled([...requests]);
          closeReceipt.closedAt = new Date().toISOString(); resolve({ ...closeReceipt });
        });
      });
      changed(); return closing;
    } };

}
