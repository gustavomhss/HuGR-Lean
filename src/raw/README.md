# Raw recovery

Local exact-string recovery, exposed through `hugr-lean/raw`; [index.ts](index.ts) owns the store and locking implementation.

## Scope
- `RawStore` constructs without I/O; `put`, `get`, `list`, and `purge` operate on a dedicated local directory.
- Defaults: `~/.cache/hugr-lean/raw`, 64 MiB aggregate serialized UTF-8 record bytes, seven-day TTL, bounded separate lock metadata.
- Expiry cleanup is lazy. By default, full byte/count capacity rejects new writes after expired
  cleanup. `evict: true` permits removal of the oldest unexpired records to admit new ones.
- In current delivery source, cooperative writers publish complete JSON atomically before
  evicting unexpired originals. Prepublication failures keep those originals; postpublication
  crash/deletion failures may retain an extra record above normal limits. This is not a disk quota.
- Cleanup keeps ambiguous artifacts and preserves verified ownership on persistent temporary
  cleanup failures. Automatic recovery needs a validated owner whose PID probe returns `ESRCH`,
  not an old timestamp; see [failure behavior](MANUAL.md#publication-eviction-and-failure-recovery).
- POSIX checks current-user ownership and 0700/0600 modes; callers restrict directory ACLs on every OS. Mode checks do not establish extended-ACL isolation or defeat hostile directory swaps.
- OpenCode summarize mode enables storage/eviction by default for lossy summaries. Lossless mode
  keeps storage off unless explicitly configured and uses material-save thresholds. The standalone
  `RawStore` defaults to no eviction; see [adapter manual](../opencode/MANUAL.md).
- Records are unencrypted and may contain secrets. TTL/eviction is temporary retention, not an
  archive or secure erase. See [security guidance](../../SECURITY.md).

Evidence: [fault tests](../../tests/raw-faults.test.ts), [raw tests](../../tests/raw.test.ts), [plugin tests](../../tests/plugin.test.ts). Read [ownership](OWNERSHIP.md), [maintenance](MAINTENANCE.md), [manual](MANUAL.md), and [blast radius](BLAST_RADIUS.md).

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
