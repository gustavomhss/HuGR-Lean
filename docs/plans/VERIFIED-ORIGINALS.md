# Verified recovery before publishing reduced output

## Definition of Done

Deliver default local original retention wherever Lean replaces external output.

## Invariants

Keep pure functions free of I/O, preserve the native activation contract and do not change other sessions or merge the lifecycle PR.

## Quality Standards

Verify exact readback or a self-contained inverse before displaying a changed result. Preserve the original on any uncertainty.

## Completeness Criteria

Cover CLI, shell and terminal, legacy optional adapter and local storage behavior. Report exceptions and actual retention limits.

## Success Criteria

No reduced display without recovery at the time of delivery.

# WP1 · Local retention

## Definition of Done

Reuse the bounded private raw store and verify every changed text before delivery.

## Invariants

Keep original content and the existing expiry and purge controls. No automatic eviction of live records by default.

## Quality Standards

Test empty, full, missing and unreadable storage, successful reads and mismatches.

## Completeness Criteria

Keep explicit no-storage choices effective. No change to core filtering semantics.

## Success Criteria

Failure to save or recover never hides the original.

# WP2 · Native execution

## Definition of Done

Protect standalone filtering, shell relay, terminal and session output at their final replacement points.

## Invariants

Retain exact successful display formats, failures, statuses, descriptor contracts and native fallback. Never replay a producer.

## Quality Standards

Inspect all delivery boundaries including documents with existing verified recovery and self-contained codecs.

## Completeness Criteria

Run installed consumers, negative storage controls, bytes and single-execution checks.

## Success Criteria

The 62-test report can be recovered locally after it is shortened.

# WP3 · Optional adapter

## Definition of Done

Store changed native and MCP results by default, independent of presentation mode or savings threshold.

## Invariants

Keep default mode conservative, explicit storage refusal, host revalidation and the existing recall protocol.

## Quality Standards

Test stored values, small reductions, concurrent mutations, raw disabled and failures.

## Completeness Criteria

Validate both ordinary and summary modes with and without a working store.

## Success Criteria

Only publish a changed result after exact original recovery has been established.

# WP4 · Qualification

## Definition of Done

Document storage, privacy, bounds and measured before-and-after global behavior.

## Invariants

Use isolated homes, named files and a separate draft based on the held PR. Never publish a package or website.

## Quality Standards

Run typecheck, focused tests, deliberate preservation mutations and exact revision CI.

## Completeness Criteria

Compare the two original revisions separately from this follow-up. Report missing platform evidence.

## Success Criteria

Make any unresolved path explicit and keep release and merge on hold.

## Global activation measurements

On macOS 15.3.2 Intel with Zsh 5.9, Node 22.17.1 and ripgrep 14.1.1, each trial
used a new home, its own XDG folders, an installed package, a fresh login Zsh
and a real CLI. A deterministic loopback model requested one tool call and
compared its next input with the host completion. There was no agent plugin.
For global trials we checked off, ran the bare `hugr-lean on`, checked on,
and verified the managed shell and search entries before launching the host.
These tests did not use process launch or Git scopes.

| Search output received by model, UTF-8 bytes | No Lean | Before #289 (8f8e698a) | #289 (ea0b02d1) |
| --- | ---: | ---: | ---: |
| Codex CLI 0.152.0 default exec_command | 103 | 103 | 103 |
| OpenCode 1.19.4 fixed /bin/sh | 103 | 103 | 103 |
| OpenCode 1.19.4 inherited shell | 103 | 68 | 68 |

All nine missing-file controls returned the original 95 bytes and exit 2.
Every pipe to cat returned the original 103 bytes and exit 0. The grouped
search reconstructed exactly. A separate generated TAP fixture ran 62 passing
Node tests per condition. The first two routes kept all 62 names. On inherited
OpenCode both revisions showed a 122-byte footer, dropped the individual names
and left zero recovery records. These 36 original observations show no
regression in these cases. The two bypasses remain on hold.

With the installed recovery build at 3092608d, inherited OpenCode showed 122
bytes and the default store returned one 5,912-byte TAP report containing all
62 names and the matching footer. Both bypass routes kept the names and created
no records. Timings vary in live TAP reports.

Independently, passing the [public 62-test log](https://humangr.com/reference/engineering/lean-site-example/original.log)
through standalone `filter` on both original revisions returned the published
122-byte view and no saved original. Local o200k_base counts were 3,406 and
54 tokens respectively for the source and view. The recovery build reproduced
that view and `raw get` restored all 14,156 source bytes exactly. In a disposable
installed copy the blocked-store test rejected removal of the verified save.
After restoration the same failure returned the full input.

## Recovery boundary

The guarantee is checked when a replacement is published. The ordinary store
holds plaintext with a default 64 MiB limit and seven-day expiry. Existing
verified document stores and exact self-contained inverses retain their own
contracts. The pure core returns a candidate to the caller, who still owns the
original. No claim covers bytes omitted by the host before capture, expired or
purged records, or a future failure of local storage.

# WP5 · Qualification consumers

## Definition of Done

Use isolated recovery storage for adapter reduction checks and require exact passthrough for explicit storage refusal.

## Invariants

Keep frozen measurements and golden results intact. Never attribute default-mode savings to disabled storage.

## Quality Standards

Test positive and negative controls separately and identify the scope of any retained raw-off timing series.

## Completeness Criteria

Check real-host plumbing, utility evaluation, current benchmark harnesses and packaged defaults.

## Success Criteria

A no-op hook fails the positive control. The disabled-store control receives the original and creates no record.
