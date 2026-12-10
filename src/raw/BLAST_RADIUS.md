# Raw blast radius

## Dependency edges
- Inbound: public `hugr-lean/raw`, [OpenCode adapter](../opencode/index.ts), [raw tests](../../tests/raw.test.ts), and CLI recovery/default-directory reporting; core/profiles do not import storage.
- Outbound: Node crypto, filesystem/promises, OS/path, monotonic clock, delay, and PID probes; default storage is outside the package under the caller's home cache.

## Change impact
- Persisted data: `<id>.json` with `format: "hugr-lean/raw/2"`, `id`, `createdAt`, `expiresAt`, `text`; lock owner uses `hugr-lean/raw-lock/1`, PID, ID, and token; `.recovery` serializes reclaimers.
- Schema/serialization/ID changes affect existing records, exact recovery, serialized byte totals, and CLI reads; malformed formats reject rather than silently migrate.
- Publication-before-eviction and cleanup ordering affect preservation under faults. A rejected
  operation may have published a complete record; postpublication residue can exceed normal
  admission caps. Verify [fault tests](../../tests/raw-faults.test.ts) and physical scan headroom.
- TTL/cap/scan changes affect retained recovery evidence; locking/publication changes affect concurrent writers and crash boundaries. Run the full raw suite, including real-process tests and platform lanes.
- Adapter material-save or storage-error behavior needs [plugin tests](../../tests/plugin.test.ts); raw errors can suppress model-visible replacement when saving is required.
- Purge/cleanup affect validated record files only; unknown names and ambiguous lock/recovery state must survive. Review [maintenance](MAINTENANCE.md) and [manual](MANUAL.md).

## Candidate-only bound-view namespace (not activated)

On the structural promotion research branch, `RawStore({directory,
viewBound:true})` selects a separate `view-bound-v1` child directory.
It requires an explicit directory and forbids eviction. `putViewBound(view,
raw)` and `getViewBound(view)` use the complete SHA-256 of the UTF-8 view
as the record locator; they preserve and verify the exact view and raw
hashes and bytes. Inputs must be nonempty valid UTF-8, at most 128 KiB
each. Identical live records are reused without TTL renewal. Conflicts
refuse; random-ID `put/get` remain unchanged in the original namespace.
The bound lock owner uses a separate format and records the target
digest independently of the random temporary/lock identity. Publication,
byte accounting and cleanup share the existing cooperative lock.
This is a candidate API only: no installed CLI or native compression
route uses it. Independent decoder validation remains the caller's
responsibility. Storage is local and unencrypted, with the existing
ACL and directory-swap limitations. Review and cross-platform
qualification are still required before promotion.

### Candidate direct digest read (V28 research)

`getViewBoundRecord(id)` accepts a full 64-character lowercase SHA-256
locator only in explicit viewBound mode, returning the verified stored
view and raw strings or undefined for missing/expired records.
It reuses the same lock, record parser, digest checks and TTL cleanup;
no new format, index, eviction or legacy API. A locator is not
authorization; restrict the namespace and do not expose this method
through an untrusted remote interface. View-based read still compares
the complete requested view against the stored view. Direct lookup
does not authenticate a separately edited display. No native or installed
route is enabled by this candidate API. Independent review remains required.
