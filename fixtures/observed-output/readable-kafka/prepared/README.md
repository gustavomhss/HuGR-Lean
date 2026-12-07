# Frozen readable Kafka interpretation study

This is the separately authorized protocol-8 synthetic interpretation holdout.
No model response was available when these 140 files were frozen. The candidate
build is the exact 97-file production build from successful CI run 47609788795,
candidate `0b9b75ca40c1b21a5acabf2ffd1e6996ccfe08f7`.

| Reviewed identity | SHA-256 |
| --- | --- |
| `client-bundle.tar.gz` | `590133d85b8189b238bb768d778daea55e8a51f474ec6c1936b9af0bf585764e` |
| `manifest.json` | `9081d7fdcbbd24576509cc0570c80bc4948bf971b968af2d08120a8389a0f646` |
| Trusted pins | `2a3f069e5dfd939b2e2b738584412b986dad43cf5f8fb21be2e1158370aba2c5` |
| Runner | `d984a5fd35091b4a1282a579f39a3ef40ce9b1b17dd1839b7d2aa00839627dda` |

The archive contains the original inputs, exact candidate views, all 16 prompts,
the corpus and grading expectations, original CI receipts, the verified build,
native configuration/model identity, protocol and execution harness. Expected
answers and critical criteria are excluded from every model prompt. Both no-gain
controls have byte-identical original/candidate prompts within each trial.

Extract only regular files below `client-bundle/`, preserving bytes, and use the
current reviewed runner with these explicit manifest and pins hashes. The
workflow validates the archive and complete bundle without invoking a provider.
Actual execution uses a fresh output directory and the pinned native OpenCode
binary; it cannot resume or select only favorable cells.

See `docs/plans/observed-output/CLIENT-UTILITY-READABLE-KAFKA-PROTOCOL.md`
for the complete matrix, stop conditions and decision gates. This prepared
archive contains no result and establishes no token saving or semantic utility.
