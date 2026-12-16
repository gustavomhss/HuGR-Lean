# Raw blast radius

## Dependency edges
- Inbound: public `hugr-lean/raw`, [OpenCode adapter](../opencode/index.ts), [raw tests](../../tests/raw.test.ts), and CLI recovery/default-directory reporting; core/profiles do not import storage.
- Outbound: Node crypto, filesystem/promises, OS/path, monotonic clock, delay, and PID probes; default storage is outside the package under the caller's home cache.

## Change impact
- Verified writes compare the complete published bytes with their serialization before reusing known fields. Different bytes take the full validation path. Reused instances batch up to 16 metadata checks. Explicit reads always reopen the record.
- New writes default to 72 hours. The environment configures future writes. Stored deadlines survive upgrades and explicit reader limits still apply.
- The CLI and existing explicit recall tool share `recallQuery` in [recall-query.ts](recall-query.ts). It works on the authorized text and uses the same bounded renderer as literal search.
- `recallFind` returns a bounded JSON view, while `RawStore.get` and default recall retain exact full-text behavior. CLI and the existing explicit recall tool must apply the same selector validation. Search failures or no matches must not imply that the record is absent.
- Persisted data: `<id>.json` with `format: "hugr-lean/raw/2"`, `id`, `createdAt`, `expiresAt`, `text`; lock owner uses `hugr-lean/raw-lock/1`, PID, ID, and token; `.recovery` serializes reclaimers.
- Schema/serialization/ID changes affect existing records, exact recovery, serialized byte totals, and CLI reads; malformed formats reject rather than silently migrate.
- Publication-before-eviction and cleanup ordering affect preservation under faults. A rejected
  operation may have published a complete record; postpublication residue can exceed normal
  admission caps. Verify [fault tests](../../tests/raw-faults.test.ts) and physical scan headroom.
- TTL/cap/scan changes affect retained recovery evidence; locking/publication changes affect concurrent writers and crash boundaries. Run the full raw suite, including real-process tests and platform lanes.
- `putVerified` adds a public method and extends the held-lock interval through actual readback. Its verification precedes planned unexpired eviction; existing `put` ordering is unchanged. Verify failure/expiry/crash witnesses and declaration/installed-caller parity before using this method in a new delivery route.
- Adapter material-save or storage-error behavior needs [plugin tests](../../tests/plugin.test.ts); raw errors can suppress model-visible replacement when saving is required.
- Purge/cleanup affect validated record files only; unknown names and ambiguous lock/recovery state must survive. Review [maintenance](MAINTENANCE.md) and [manual](MANUAL.md).
