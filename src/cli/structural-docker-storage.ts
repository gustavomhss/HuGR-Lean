// The storage adapter owns only completed observation bytes, never a producer.
import { RawStore } from "../raw/index.js";
import { persistBoundDocker, defaultBoundDockerDirectory } from "./structural-bound-docker.js";
import { storageRequest, validDockerInput, object, type RawPersistenceResult, type StorageReply } from "./structural-docker-protocol.js";

export async function persistRawDocker(raw: string, signal?: AbortSignal): Promise<RawPersistenceResult> {
  try {
    const store = new RawStore({ signal });
    const id = await store.put(raw);
    if (await store.get(id) !== raw || signal?.aborted) return { status: "readback" };
    return { status: "stored", id };
  } catch { return { status: "storage" }; }
}
export async function publishDockerStorage(value: unknown, signal: AbortSignal): Promise<StorageReply | undefined> {
  const v = object(value);
  if (!v || !validDockerInput(v.command, v.output) || typeof v.output !== "string" || signal.aborted) return;
  const request = storageRequest(v.request, v.output);
  if (!request) return;
  if (request.kind === "strict")
    return { kind: "strict", ok: await persistBoundDocker(request.view, v.output, defaultBoundDockerDirectory(), signal) };
  return { kind: "raw", ...await persistRawDocker(v.output, signal) };
}
