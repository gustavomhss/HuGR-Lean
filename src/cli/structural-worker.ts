// This worker computes a display only. It neither owns nor reruns the producer.
import { parentPort, workerData } from "node:worker_threads";
import { nativeStructuralView } from "./structural-native.js";

const data: unknown = workerData;
if (parentPort && data && typeof data === "object" && "command" in data && "output" in data &&
    typeof data.command === "string" && typeof data.output === "string") {
  parentPort.postMessage(nativeStructuralView(data.command, data.output));
}
