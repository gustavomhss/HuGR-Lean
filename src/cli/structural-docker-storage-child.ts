// A distinct local process owns persistence. Cancellation closes its IPC channel;
// it is NOT forcibly terminated while RawStore owns a lock. It completes cleanup
// and exits naturally, even if the observing process has already returned.
import { publishDockerStorage } from "./structural-docker-storage.js";

if (process.send && process.connected) {
  const controller = new AbortController();
  process.once("disconnect", () => controller.abort());
  process.once("message", async (value: unknown) => {
    let result: Awaited<ReturnType<typeof publishDockerStorage>>;
    try { result = await publishDockerStorage(value, controller.signal); }
    catch { /* Native refusal; no incomplete display. */ }
    if (!controller.signal.aborted && process.connected) {
      await new Promise<void>(resolve => {
        try { process.send?.(result ?? null, () => resolve()); }
        catch { resolve(); }
      });
    }
    if (process.connected) process.disconnect?.();
  });
}
