// This worker computes a display only. It neither owns nor reruns the producer.
// Docker storage is delegated by a one-request protocol to the observing parent.
import { parentPort, workerData } from "node:worker_threads";
import { nativeStructuralView, openTokenizer } from "./structural-native.js";
import { prepareHybridDocker } from "./structural-hybrid-docker.js";
import { canonicalDockerCommand, dockerObservation, storageReply, type StorageRequest } from "./structural-docker-protocol.js";

const data: unknown = workerData;
const port = parentPort;
if (port && data && typeof data === "object" && "command" in data && "output" in data &&
    typeof data.command === "string" && typeof data.output === "string") {
  if (canonicalDockerCommand(data.command)) {
    const exchange = (request: StorageRequest) => new Promise<unknown>(resolve => {
      port.once("message", resolve);
      port.postMessage({ type: "persist", request });
    });
    let tokenizer: ReturnType<typeof openTokenizer> | undefined;
    const decision = await prepareHybridDocker(dockerObservation(data.command, data.output), text => {
      tokenizer ??= openTokenizer();
      return tokenizer.encode(text, [], []).length;
    }, {
      async bind(view) {
        const reply = storageReply(await exchange({ kind: "strict", view }), "strict");
        return reply?.kind === "strict" && reply.ok;
      },
      async raw() {
        const reply = storageReply(await exchange({ kind: "raw" }), "raw");
        return reply?.kind === "raw" ? reply : { status: "storage" };
      },
    });
    port.postMessage({ type: "decision", decision });
  } else port.postMessage(nativeStructuralView(data.command, data.output));
}
