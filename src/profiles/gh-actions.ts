/**
 * Pure raw-backed GitHub Actions view. This is deliberately not registered as a
 * conservative Profile: omitting bytes requires the qualified CLI capture boundary to commit
 * and verify an exact RawStore receipt before publishing `text`.
 */
export { parseGhActionsLog, GH_ACTIONS_MAX_INPUT_BYTES } from "./gh-actions-parser.js";
export type { GhActionsLog, GhActionsJob, GhActionsRow } from "./gh-actions-parser.js";
export { createGhActionsView } from "./gh-actions-view.js";
export type { GhActionsView, GhActionsExcerpt, GhActionsViewOptions } from "./gh-actions-view.js";
