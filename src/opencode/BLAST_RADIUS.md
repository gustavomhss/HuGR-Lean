# OpenCode blast radius

## Dependency edges
- Inbound: [root default export](../index.ts), legacy OpenCode plugin loader, [plugin tests](../../tests/plugin.test.ts), and [package smoke](../../scripts/opencode-smoke.mjs).
- Outbound: [core engine/types](../core/README.md), [RawStore](../raw/index.ts), local [option parser](config.ts), and host-supplied `input`/mutable `output`; no command execution is introduced here.

## Change impact
- Hook keys/default export affect host discovery; metadata mapping affects success/completeness admission; presentation changes can expose unsafe ANSI/CR normalization.
- Mutated data is only `output.output` (native) or MCP `output.content` text blocks; command/title/attachments/metadata/raw preview must remain exact. Run plugin tests and [boundary teeth](../../tests/opencode-boundary.test.ts).
- An accepted `reduced` profile result bypasses generic rewriting/cutting, even above its budgets.
  Mark acceptance only after the existing replacement/UTF-8/profile checks and required raw save;
  `normalized`, invalid replacements and passthrough keep the previous fallback. Recheck the
  [composition tests](../../tests/plugin-summary-composition.test.ts) and
  [profile and pre-normalization recall controls](../../tests/recall.test.ts). Summary analysis still
  triggers exact-original storage when it previously required recovery; append its receipt to the
  full profile view and reuse an already saved ID. Equality/expansion or required-save failure must
  retain the original; `raw: false` keeps the full profile view without storage. Profiles with no
  summary trigger retain only previous opt-in persistence. This is a legacy adapter change, not
  new native interception or installed-host qualification.
- Default `automatic` routing changes model-visible text for native glob/grep/read, eligible bash and MCP `content[]` text blocks without user configuration; MCP changes replace `output.content`, never `structuredContent` or non-text blocks. Run [automatic plugin tests](../../tests/automatic-plugin.test.ts) and [automatic core tests](../../tests/automatic-core.test.ts).
- MCP argument snapshots affect admission for all automatic MCP profiles. Nested changes during raw persistence must suppress replacement; an initially unsupported or over-limit argument tree preserves the original before processing or saving. Run the nested-mutation, unchanged-control and bounded-argument cases in the automatic plugin tests. Never freeze or modify caller-owned argument objects.
- Options are user configuration data; raw option/threshold changes affect local serialized records, save frequency, and replacement suppression on storage errors; run [raw tests](../../tests/raw.test.ts).
- Host-route claims require [real boundary/smoke proof](../../docs/OPENCODE.md); CI mocks cannot prove model-visible behavior on an installed host. CLI doctor reports package facts only, not host compatibility.
- No host execution/schema migration is owned here; synchronize [manual](MANUAL.md), [maintenance](MAINTENANCE.md), and [coverage](../../docs/COVERAGE.md).
