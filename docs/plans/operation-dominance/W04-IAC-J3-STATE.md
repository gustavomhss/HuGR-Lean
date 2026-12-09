# W04 J3 — direct exact state table experiment

Status: CONTRACT_FROZEN before scoring. State only, not a saved plan or event
candidate. The initial and former-holdout state captures in artifacts 16243473369
and 16244846549 are now development data (ten observations: eight eligible, two
small). Keep J1/J2 and E1 unchanged. Compare J3 independently with J2, with no
per-case choice of historical winner or producer rerun.

Derive the research encoder from the immutable W03 T5 table grammar, commit
`c2d929af02808c27f7e80a408d179bbda4ec01b1`, blob
`ec9c22386df44ed26cc40993fd8912d027711aaf`. Retain its literal/column
representations and original layout/digest check. Add:

- E(field,earlier field): identical exact compact source expression across
  every member of an ordered object schema, including objects/arrays. The
  earlier source must not depend on a derived address. Compare exact lexical
  JSON, not parsed-value equality. Nonidentical input/output or sensitivity
  maps remain explicit.
- B(address,module prefix,type/name/index field ordinals): recreate an exact
  canonical resource address using constant module prefix and original type,
  name and optional index lexeme. Group address schemas by verified prefix.
  Accept only if every native string lexeme is identical to reconstruction.
  Numeric index must be a safe nonnegative canonical integer; string key must
  retain its exact spelling and escaping. No inference from a provider name,
  no changes to IDs, field values, optional presence, order or unknowns.
- Compact consecutive exact nonnegative integer columns using start and step
  only when every original lexeme matches. Use actual tokenizer cost to choose
  representations. No approximation.

Separate versioned research inverse validates schema dependencies, duplicate
fields, exact address reconstruction, column counts, limits, original layout,
byte count and SHA-256. Preserve frozen T5 and product files. Use the original
state heading, complete literal address index and recovery instructions in
the primary arm. A separately labeled compact-index alternative may avoid
duplicating address strings already represented by the body; it must identify
the exact location and derivation of every address, include resource count
and verify the complete original index from the decoded source. Charge its
full text too; never substitute that figure for the full-index primary metric.

Replay all ten prior state captures and their exact oracle, native hashes,
and J2 accounting. Keep unsupported/unprofitable observations native. Test
independent equal/unequal object fields, keyed/nested address relations,
noncanonical lexemes, changed digest, invalid derived references and truncated
views. Report per engine/scenario, eligible/global and both index choices.
40% floor, 70–90% target, indexed state specifically. Exact source recovery
is required for each reduced view. This is development research, not a fresh
holdout, installed feature or runtime qualification. No production source,
dependency, provider, shared tokenizer, merge or release change.


## J3 result — rejected representation

[Run 48221061761](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48221061761)
passed at `ecd794f9352c8e586197fbbb75a2f0b607ed5863`: ten original state captures,
20 arm observations, seven controls, zero errors. [Artifact 16244329411](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48221061761/artifacts/16244329411)
ZIP SHA-256 independently checked:
`f75306c113224fddcb493e621db14c4a89f3aae174db70c2f80383b567c148db`.

| Cohort | J2 full index | J3 full index | J3 compact index |
| --- | ---: | ---: | ---: |
| Initial eligible | 74.14% | 52.66% | 53.81% |
| Indexed | 54.51% | 48.64% | 52.03% |
| Nested | 64.69% | 43.88% | 51.25% |
| Former holdout aggregate | 60.05% | 46.05% | 51.60% |

All 16 reduced views recovered the original; four small arm observations
remained native. The compact index is deliberately not a like-for-like
comparison to the full index. Reject J3 as a replacement for J2.
No independent holdout or production claim.

Inspection of the archived indexed state view shows the exact address and
sibling-equality rules in use but nested input objects reverted to literal
JSON. The inherited emitter chooses repeated subtree references before
sibling equality and column selection are finalized; the weak-reference
cleanup then substitutes the raw literal for a reference, discarding any
structural alternative previously available for that subtree.

## J4 — bounded re-planning freeze

Keep J3 syntax, decoder, schema rules, headers and scoring unchanged.
Change only the emitter's weak standalone dictionary-reference cleanup:
disable entries whose final reference count fails the existing token-cost
test, clear node/column render memoization, and recompute the body with
the remaining dictionary. Repeat at most three times after the original
render, using the same cumulative planning budget; do not reset the
planning-work counter. Prefix references are not disabled by the existing
weak-standalone rule. After three passes, keep any remaining references
rather than replacing their encoded subtree with raw JSON. Continue
canonical renumbering of only actually used definitions. Verify exact
source with unchanged J3 decoder. Compare independently against J2 and J3
on all ten archived captures and both index modes; all controls retained.
No target waiver, producer rerun, native admission, product code or
dependency change. This is a development correction, not fresh holdout
evidence.


## J4 result — re-planning restores compression

[Run 48221461600](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48221461600)
passed at `17f7780cf1b6744a145e48e333e4894ed8310579`. Ten state captures,
20 arm observations, 16 exact reduced views, four native small-control arm
observations, seven explicit controls, zero errors. The J3 decoder and grammar
were unchanged. [Artifact 16245384189](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48221461600/artifacts/16245384189),
ZIP SHA-256 independently verified:
`fabf0b4717b62f3eb7be53d8d80d45bcee96c967c9cc36189d83f3b78f71e72d`.
Local ZIP inspection verified all 16 view digests and original/recovered SHA-256
pairs. Actual recovery ran in CI.

| Cohort | J2 full | J3 full | J4 full | J4 compact |
| --- | ---: | ---: | ---: | ---: |
| Initial eligible | 74.14% | 52.66% | 81.34% | 82.48% |
| Indexed | 54.51% | 48.64% | 63.69% | 67.09% |
| Nested | 64.69% | 43.88% | 57.21% | 64.58% |
| Former holdout eligible | 60.05% | 46.05% | 60.16% | 65.72% |

Full-index initial eligible 47,141 -> 8,797 tokens; former holdout eligible
29,005 -> 11,555. The repeated initial cases reached 85.72% Terraform and
85.43% OpenTofu. Full-index nested regression against J2 is real; the full
former-holdout aggregate improves by only 32 tokens. Compact-index values
are an explicitly different visible index, not like-for-like J2 gains.
Max observed encoder time 208.10 ms in a single CI replay (not a p95 or
installed overhead result).

Disposition: accept the diagnosis that raw inlining destroys useful
structural compression; preserve J4 as a research alternative, not a
universal replacement. Keep J2 as the current full-index state/plan candidate
pending an independently justified selection policy. All state shapes now
exceed the floor, but complex state misses the 70% target. Do not optimize
these same captures indefinitely or report a mixed best-per-fixture score.
A new independent holdout, model utility, resource bounds and native
integration remain open. No runtime registration, merge or release.
