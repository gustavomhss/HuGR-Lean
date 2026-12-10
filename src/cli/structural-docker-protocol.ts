// Internal bounded native observation and storage protocol. Never rewrites a producer.
import type { Observation } from "../core/types.js";
import { tokenizeCommand } from "../core/command.js";
import { dockerPsProfile } from "../profiles/docker-ps.js";
import { decodeBoundDocker } from "../profiles/structural/docker-bound-decode.js";
import { readDockerOperationalView, verifyDockerOperationalView } from "../profiles/structural/docker-operational-read.js";
import { MAX_BYTES, wellFormed } from "../profiles/structural/work.js";

export type DockerCommand = "docker ps" | "docker ps -a" | "docker ps --all";
export function canonicalDockerCommand(command: string): command is DockerCommand {
  return command === "docker ps" || command === "docker ps -a" || command === "docker ps --all";
}
export function dockerStructuralFamily(command: string): boolean {
  const argv = tokenizeCommand(command);
  return argv !== undefined && dockerPsProfile.match(argv);
}
export function dockerObservation(command: DockerCommand, output: string): Observation {
  return { source: "shell", command, output, completeness: "complete", presentation: "unknown",
    termination: { kind: "exited", code: 0 } };
}
export type RawPersistenceResult = { status: "stored"; id: string } | { status: "storage" | "readback" };
export interface HybridDockerPersistence {
  bind(view: string): Promise<boolean>;
  raw(): Promise<RawPersistenceResult>;
}
export type StorageRequest = { kind: "strict"; view: string } | { kind: "raw" };
export type StorageReply = { kind: "strict"; ok: boolean } | ({ kind: "raw" } & RawPersistenceResult);
export type StorageReceipt = { request: StorageRequest; reply: StorageReply };
export function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}
export function storageRequest(value: unknown, raw: string): StorageRequest | undefined {
  const v = object(value);
  if (v?.kind === "raw" && Object.keys(v).length === 1) return { kind: "raw" };
  if (v?.kind === "strict" && Object.keys(v).length === 2 && typeof v.view === "string" &&
      Buffer.byteLength(v.view) < Buffer.byteLength(raw) && Buffer.byteLength(v.view) <= MAX_BYTES &&
      decodeBoundDocker(v.view)?.raw === raw) return { kind: "strict", view: v.view };
}
export function storageReply(value: unknown, kind: StorageRequest["kind"]): StorageReply | undefined {
  const v = object(value);
  if (v?.kind !== kind) return;
  if (kind === "strict" && typeof v.ok === "boolean") return { kind: "strict", ok: v.ok };
  if (kind === "raw") {
    if (v.status === "stored" && typeof v.id === "string" && /^[a-f0-9]{32}$/.test(v.id))
      return { kind: "raw", status: "stored", id: v.id };
    if (v.status === "storage" || v.status === "readback") return { kind: "raw", status: v.status };
  }
}
export function validDockerInput(command: unknown, output: unknown): command is DockerCommand {
  return typeof command === "string" && canonicalDockerCommand(command) && typeof output === "string" &&
    output.length > 0 && wellFormed(output) && Buffer.byteLength(output) <= MAX_BYTES;
}
/** Independently verify the complete display against this observation and its actual storage receipt. */
export function verifiedDockerView(value: unknown, o: Observation, stored: StorageReceipt | undefined): string | undefined {
  const d = object(value);
  if (!d || d.admitted !== true || d.reason !== "qualified-hybrid-candidate" ||
      typeof d.selected !== "string" || !d.selected || !wellFormed(d.selected) ||
      Buffer.byteLength(d.selected) >= Buffer.byteLength(o.output) ||
      typeof d.originalTokens !== "number" || typeof d.selectedTokens !== "number" ||
      !Number.isSafeInteger(d.originalTokens) || !Number.isSafeInteger(d.selectedTokens) ||
      d.originalTokens <= 0 || d.selectedTokens <= 0 ||
      BigInt(d.selectedTokens) * 10n > BigInt(d.originalTokens) * 3n || !stored) return;
  if (d.kind === "strict") {
    if (stored.request.kind === "strict" && stored.reply.kind === "strict" && stored.reply.ok &&
        stored.request.view === d.selected && decodeBoundDocker(d.selected)?.raw === o.output) return d.selected;
  } else if (d.kind === "operations" || d.kind === "roster") {
    if (stored.request.kind === "raw" && stored.reply.kind === "raw" && stored.reply.status === "stored" &&
        readDockerOperationalView(d.selected)?.tier === d.kind &&
        verifyDockerOperationalView(d.selected, o, stored.reply.id)) return d.selected;
  }
}
