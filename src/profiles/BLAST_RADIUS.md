# Profile blast radius

## Dependency edges
- Inbound: [core engine](../core/engine.ts) imports the registry; [runner](../../tests/runners.test.ts)/[format](../../tests/formats.test.ts) tests exercise individual parsers; [plugin tests](../../tests/plugin.test.ts) exercise production composition.
- Separate inbound edge: the CLI `test-report-summary.ts` and
  `iac-event-summary.ts` selectors defer loading their pure helpers until
  successful document reduction. Their source grammars do not change core,
  plugin or default automatic selection; the CLI owns capture and full raw.
- Outbound: core command/lines/types, family delegates and runner-utils/go-mode/json-layout helpers; no runtime filesystem/network dependencies. Developer corpus/fixture I/O stays outside this module.

## Change impact

- `test-report-summary.ts` can misclassify a final pass as silent, discard an
  earlier failure or attach a diagnostic to the wrong suite/test. Preserve whole
  critical/unknown record spans and source pointers, plus original root/suite
  values. Keep counts reporter-owned, distinguish Vitest suite counts from file
  counts, and test retries, skips/todo, logs, annotations and attachments with
  the independent retained-source oracle and meaningful mutations. Legacy plain
  Jest/Vitest whole-row retention remains unchanged.

- `iac-event-summary.ts` can hide diagnostic/unknown events, change planned
  actions or misattribute a resource address. Keep every literal event in order
  and every displayed change field as its original lexeme; malformed changes
  must not disappear from summary accounting. Recheck version/summary closure,
  counts, output tails, missing reasons and the literal-event deletion mutant.
  Changing the pure grammar does not admit apply/destroy or widen capture.

- Both new helpers depend on CLI-verified full recovery and the smaller complete
  view including its footer. Changes crossing the selector/raw boundary require
  the readable-report installed proof as well as pure preservation tests. A
  unit test or historical codec result does not establish installed transport,
  publication or CI qualification for a new candidate.

- `kubectl-nodes.ts` affects only the Node document route. Losing unknown status
  values, labels/spec or condition text can remove diagnostic/scheduling evidence.
  Keep image omission limited to the known catalog grammar, preserve quantities
  and absent/empty/false distinctions, and retain the independent source oracle
  and mutation probes. Do not widen the existing transport boundary.

- `kubectl-replicasets.ts` affects only the ReplicaSet document route. Changes
  can misattribute controller ownership or lose original owner/status details;
  recheck explicit/absent/false flags, duplicate/self/multiple owners, preserved
  source spans and the independent namespace/name/UID fixture association.

- `kubectl-deployments.ts` affects only the explicit Deployment document route.
  A status-span edit can lose original diagnostics; a source-shape edit can
  admit partial lists. Check the pinned corpus, exact-status and pagination
  tests and installed default recall. It does not register other resource kinds.

- `graphql/` affects only the foreground curl GraphQL candidate. Query binding,
  semantic guards, compact view and inverse must retain archived byte equality
  and refusals. Its pure equality/hash helpers do no filesystem/network work;
  CLI delays loading the inverse until reduction. Run projection parity plus
  CLI/package integration when changing this composition.
- `gh-actions-parser.ts`, `gh-actions-scope.ts` and `gh-actions-view.ts` feed only the verified terminal receipt route, not core/plugin profile selection. Recheck exact spans, complete command sequences, malformed/repeated headers, scope boundaries, duplicate labels, absent timestamps, UNKNOWN STEP and safe control rendering with the focused/adversarial GH tests and pinned public captures. Expanded script comparisons must show both full identities within the view budget; the independent jq gate requires all six jobs. Byte reduction is not readability evidence; compare fresh readers on the same first-screen task separately.
- Identity or registry edits change command admission, overlap behavior, result profile IDs, and model-visible output through the adapter; CLI filters through core and doctor reads registry IDs directly.
- Grammar/helper edits affect summaries, skips, paths, Unicode, ordering, canonical JSON/EOF and refusals. Routing changes affect unique matching IDs, especially Go JSON+bench precedence. Use changed named family/routing/corpus tests under [maintenance](MAINTENANCE.md), not unchanged full-suite replay.
- There is no persisted profile data; UTF-16 spans are relative to supplied output, size acceptance uses UTF-8 bytes. Fixture changes affect per-family receipt/hash/golden correspondence, installed corpus and benchmark expectations; 25 exact-ledger families must remain identity without stubs.
- `auto-*.ts` changes alter default plugin output for native glob/grep/directory read, eligible bash and MCP text blocks, plus CLI command mode for `auto-cli`/`auto-cdp`/`auto-json`; inbound edge is the [automatic registry](../core/automatic-registry.ts). `auto-cdp` depends on `auto-json` helpers and the MCP adapter on its `protocolError`. Run `tests/auto-*.test.ts` and [automatic plugin tests](../../tests/automatic-plugin.test.ts).
- `auto-kafka-search` and `auto-kafka-copy` admit only their MCP method/schema contracts and remain absent from the default registry after the utility HOLD. Explicit research injection retains their reconstruction and boundary tests; public core/plugin calls keep the existing generic fallback. Their shared formatting tokens still affect renderer validation. They do not change producer execution or CLI routing. Historical installed-native proofs belong to their pinned experimental source; current integration must also pass [default isolation](../../tests/observed-output-default-isolation.test.ts). These candidates remain unpromoted until the independent utility and resource gates are met.
- Wider support claims require new full-stream positive/negative evidence, not an extra ID or stub; keep [manual](MANUAL.md) and [coverage](../../docs/COVERAGE.md) aligned.
- Byte savings alone do not prove preservation; follow [maintenance](MAINTENANCE.md) and review required declarations as well as emitted text.
- Vitest whole-row retention withdraws legacy plain-stream savings (221→221 and 322→322 bytes). Affected closure is named Vitest format/combined/evidence tests and [configured-reporter regression](../../tests/vitest-preservation.test.ts); installed goldens are raw exact. Reporter-looking grammar is not producer authentication.
- Jest whole-row retention withdraws legacy plain-stream savings (335→335 and 242→242 bytes). PASS and leaf markers remain required source spans. Closure: named Jest format/combined/evidence tests and [preservation regression](../../tests/jest-preservation.test.ts), including immutable actual config-only R02 captures; both installed goldens stay raw exact and benchmark declarations explicitly retain independent passthrough goldens.
