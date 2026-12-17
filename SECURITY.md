# Security

## Reporting

Please report vulnerabilities privately through GitHub:
<https://github.com/gustavomhss/HuGR-Lean/security/advisories/new>.
Do not open a public issue for an unfixed vulnerability. You should get a reply within seven days.

Supported version: the latest published release. Release provenance establishes origin, not
absence of defects; the [delivery status](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DELIVERY.md)
distinguishes published artifacts, release candidates and the historical limitations of 0.4.0.

## Data flow

- The optional `hugr-lean omni --` command executes the program you select with your user permissions.
  It loads a separately installed `hugr-omni` from the Lean installation and uses its native binary.
  The program can access the working directory and inherited environment.
  Only run programs you trust. Lean can save the original output as described below.
- The OpenCode plugin rewrites tool-result text before the host sends it to the model. It makes
  no network requests, telemetry or extra model calls itself. This does not prevent OpenCode,
  tools, model providers or user-configured integrations from transmitting or retaining data.
- Summarization is not secret detection, redaction, encryption or a security boundary. Secrets
  may remain in summaries and originals. Do not use smaller output as evidence that data is safe
  to share with a model or another recipient.
- `lean_recall` returns a stored original or selected lines into the ordinary host/model tool-result
  flow. CLI recall prints to stdout; callers decide where that output goes. Any process with
  filesystem access can also read the records; they are not accessible only through these tools.

### Optional MCP server (0.16.0 and later)

Only connect a trusted local client. The server uses stdio, with no listener,
shell commands, file path arguments or store enumeration. A client that knows
a receipt ID can request the full plaintext record across repo and branch
boundaries, including the dedicated GitHub Actions store. Activation scope
controls capture only. The client may forward returned data to a provider.
Treat all returned content as untrusted. An ID alone requests the entire log.

A page reference holds a position and a content fingerprint in process memory.
Only the latest 128 references are kept. A continuation requires the original
ID and a fresh read of the same content. Expiry, cleanup, changed content and
server restarts can invalidate a continuation. Raw store locking and lazy
expiry cleanup also apply on reads.

## Local recovery store

- Since 0.14.0, Lean stores originals locally by default for changed CLI,
  shell, terminal and adapter output. This includes standalone `filter`. A view
  with its own exact inverse can remain self-contained. Before delivering other
  replacements Lean verifies the original by reading it back. Failure leaves
  the captured text intact. Pure library calls leave the input with the caller.
  The optional adapter still defaults to conservative filtering. In published
  0.13.0 use `"mode": "lossless", "raw": false` for conservative filtering without
  storage. Recovery records are plaintext JSON in
  `~/.cache/hugr-lean/raw` unless configured otherwise, and may contain whatever tools printed,
  including credentials and private files. Use a dedicated local directory, not a shared or
  cloud-synced location, unless that exposure is intended.
- POSIX validates current-user ownership and directory/file modes `0700`/`0600`. These checks
  do not establish isolation from POSIX extended ACLs, privileged processes or hostile directory
  swaps. Windows ACLs and extended ACLs on other systems remain caller-managed; restrict access
  on every OS. The store is cooperative local storage, not a filesystem sandbox.
- Defaults are 64 MiB of serialized record bytes and a 72-hour TTL. Set
  `HUGR_LEAN_RAW_TTL_HOURS` to a positive whole number of hours or `never` for new writes.
  With `never`, plaintext can remain indefinitely until cleanup. This option does
  not increase capacity. Existing deadlines remain in force. A caller that
  explicitly sets `ttlMs` also applies that shorter limit on reads. Expiry cleanup is lazy:
  files may remain until a later operation. This build keeps unexpired records by default
  and declines new reductions when the store is full. Adapter users can set
  `evict: true` to allow early eviction. A crash or later cleanup error can
  leave extra records above normal admission
  limits. The size limit is not a strict disk quota. Neither expiry nor purge is secure erasure,
  and neither deletes copies/backups.
- In this build `"raw": false` disables adapter changes and storage. It leaves
  earlier records and host logging alone. For the CLI, avoid feeding sensitive
  data to the filter and disable automatic activation when retention is unsuitable.
  Use `hugr-lean raw list` and `hugr-lean raw get ID` for ordinary records.
- `hugr-lean raw purge` deletes validated records in the selected store (use `--directory PATH`
  for a custom store); unrelated files remain. Purge makes corresponding recall IDs unavailable.
- Host-side truncation happens before this package sees output. Recovery returns only the text
  captured at that boundary, not data the host already omitted. Expiry, eviction and storage
  errors can make recovery unavailable.

### Separate GitHub Actions log storage (0.8.0 route)

The matrix-log routes were introduced in 0.8.0. The admitted foreground terminal
route saves the entire original merged PTY stream; the separately qualified Linux
Bash generic captured-shell route saves complete stdout only when the native
command succeeds, stderr is empty and all process/stream gates pass. Both verify
exact readback before showing a compact view. This includes any private workflow output or credentials
that the native CLI emitted. GitHub masking is not a guarantee of secret removal.
The recovery records are plaintext in a separate local directory,
`~/.cache/hugr-lean/gh-actions`, with 64 MiB serialized admission capacity,
72-hour default lazy TTL, owner-only POSIX modes and no eviction of unexpired entries.
If verified storage cannot accept the original, the command stays native.

The OpenCode `"raw": false` option controls the plugin only; it does not disable
these separate matrix-log recovery routes. Ordinary `hugr-lean raw purge` selects
the default summary store, not the GitHub Actions store. On the supported POSIX route, users may inspect that store explicitly:

```sh
hugr-lean raw list --directory "$HOME/.cache/hugr-lean/gh-actions"
```

To delete all validated records there, only when no active command is writing
to that store and the user intends to discard their recovery evidence:

```sh
hugr-lean raw purge --directory "$HOME/.cache/hugr-lean/gh-actions"
```

This is not secure erasure and does not delete other copies or backups. Use
native output rather than activation when local original retention is not
acceptable. Neither a compact log nor its receipt authorizes sharing private
workflow data with another service. See the [recovery contract](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/src/cli/MANUAL.md#github-actions-matrix-logs-unreleased-candidate).

### GraphQL originals (0.9.0)

The supported foreground GraphQL route retains the original response in the normal
raw store and verifies its readback before showing a compact view. Schema descriptions
and defaults may contain private information; storage has the same plaintext,
ownership and retention limits above. Original-output search returns matching source
lines through the normal recall path. Neither verification nor search redacts data.

## Distribution

The [distribution ledger](https://github.com/gustavomhss/HuGR-Lean/blob/delivery/github-ready/docs/DISTRIBUTION.md)
identifies the recorded versioned artifacts. Verify the intended release's provenance and
archive digest rather than transferring the historical 0.4.0 attestation to a later build.
Published 0.4.0's npm registry signature and provenance were independently checked;
its [historical release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.4.0)
provides that tarball and SHA-256 checksum.
Installation may contact npm even though the package's runtime has no network I/O.
