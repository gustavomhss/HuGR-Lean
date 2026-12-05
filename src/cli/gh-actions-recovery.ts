import { dirname, join } from "node:path";
import { defaultRawDirectory } from "../raw/index.js";

/** Keep verified gh receipts outside stores whose writers opt into eviction. */
export function ghActionsRawDirectory(): string {
  return join(dirname(defaultRawDirectory()), "gh-actions");
}

/** Only this exact CLI namespace selects the isolated store. */
export function ghActionsRecallId(receipt: string): string | undefined {
  return /^gh-actions:([a-f0-9]{32})$/u.exec(receipt)?.[1];
}
