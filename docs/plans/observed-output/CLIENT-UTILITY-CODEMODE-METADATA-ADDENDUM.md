# Protocol 9: exact model metadata admission before inference

Date: 2026-12-06. This addendum admits one explicitly observed native-client
catalog snapshot for the frozen Code Mode comparison. It changes the metadata
source selected by Protocol 9 preparation, not the model, route, requests,
questions, grading or historical protocols. It requires a new reviewed bundle
and its publication before the first provider submission.

## Preserved setup interruption

The admission in `CODEMODE-STUDY-ADMISSION.md` and manifest
`2072ecbce0f012ab957517d9634954e6c487688e69a7fa25d06845a083b07b8b`
were published in commit `bca5f3fe852ce608f7fb63f984bd27053de6b4d1`.
The launcher entered setup at 17:01:11 UTC and exited at 17:01:15 UTC on
2026-12-06. The native model equality check rejected a catalog mismatch before
the workflow loop. The report records zero attempted submissions, zero observed
SDK model calls and zero completed workflows. All primary totals remain null;
the empty known subtotal of zero is not a cost result for the planned matrix.
The launcher removed its temporary credential file.

That directory, its manifest, error, report, unattempted slots and launcher
receipt remain unchanged. Their allowlisted original bytes and the read-only
catalog observation are retained under
`fixtures/observed-output/codemode/study/metadata-qualified/` as the separate
metadata-admission evidence archive. The prior pins, preparation archive and
admission record remain historical evidence. This addendum supersedes only
their permission to start the matrix with the stale metadata snapshot.

There were no model answers to inspect or use to choose this amendment. The
budget of 24 workflows, 32 fresh native submissions and 24 final answers is
fully unused. A new execution must use a new directory; it must not fill in or
rewrite the interrupted directory.

## Exact observed difference

The read-only catalog was obtained with the already pinned OpenCode 1.18.17
binary, source `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`, executable SHA-256
`2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`.
No provider credential was supplied for this catalog read, and no completion
request was made. The native process exited normally. No ambient
`OPENCODE_MODELS_PATH`, `OPENCODE_MODELS_URL`, `OPENCODE_CONFIG`,
`OPENCODE_CONFIG_CONTENT` or `OPENCODE_CONFIG_DIR` override was set.

| Field | Historical snapshot | Observed Protocol 9 snapshot |
| --- | --- | --- |
| `family` | `nemotron-ultra-free` | `nemotron` |
| `variants.none` | `{ "reasoning": { "effort": "none" } }` | Absent |

These are the only two differences in the complete parsed objects. Identity,
provider, API endpoint, SDK package, options, headers, zero prices, capabilities,
limits, release date and the medium/high variants are identical.

| Snapshot | SHA-256 |
| --- | --- |
| Historical `client-model-nemotron.json`, preserved | `d06218b492ad6f775d0919fc9c0944490f3161a485eaab3580d3b4b7626e4431` |
| New `client-model-nemotron-codemode.json`, exact observed bytes | `56ebf4b68d45448fc1a7287ebbe9ce7a78d2e9717b7ce4ee929a2d4fd210adf8` |

The fixed client can read an on-disk catalog before its embedded snapshot.
`OPENCODE_DISABLE_MODELS_FETCH` prevents fetching; it does not bypass the disk
catalog. Thus identical executable bytes do not by themselves imply identical
catalog metadata. The exact historical cause of these two differences has not
been established. No catalog file is edited or overridden to manufacture a
match. [Pinned catalog loading source](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/core/src/models-dev.ts)

## Equivalence is specific to the frozen request path

The native client resolves a request variant from explicit user or agent
selection. The frozen config and argv select neither. Main request preparation
applies variant options only when a variant is present; otherwise it uses an
empty object. Absence of `variants.none` therefore does not select medium or
high for this main request. The explicit agent prompt also takes precedence
over the provider's default prompt. [Variant resolution](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/prompt.ts)
and [request preparation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/llm/request.ts)

The main model is selected explicitly. Default system prompt selection uses
the API model identifier rather than `family`. The reviewed family change
does not change that identifier or the supplied agent prompt.
[System prompt source](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/system.ts)

These fields are not universally inert: `getSmallModel` uses model families
for auxiliary model selection, and `smallOptions` takes the first available
variant. An auxiliary request could therefore behave differently after removal
of `none`. The frozen observer creates a fresh session with a fixed nondefault
title and checks that the server retained it. `ensureTitle` returns for that
title before selecting or invoking an auxiliary model. The retained native
loopback observation contains exactly one main request. This admission is
limited to that observed path, not general use of OpenCode.
[Auxiliary model selection](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/provider.ts),
[auxiliary options](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/provider/transform.ts)
and [title early return](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/prompt.ts)

The existing local loopback fixture used the actual current native client and
captured one request with `nvidia/nemotron-3-ultra-550b-a55b:free`, temperature 0,
4096 maximum output tokens, `reasoning.enabled=false`, NVIDIA-only routing,
fallback disabled, required parameters, and zero maximum prompt, completion
and request prices. It contains system/user messages and no tools or tool
choice. The request file SHA-256 is
`4fabc061287e3727254d71a64576d92679e1a384821a8547bd6ebaed53fda960`;
the fixture report SHA-256 is
`7f3bddb805986adf96f1852f92384d136d3de5d1396efea90946ae6580079258`.
Its response and usage are synthetic. This is evidence about the emitted body
and observer, not provider availability, real model performance or campaign
cost. No additional availability completion is authorized by this amendment.

## Narrow implementation and binding

Protocol 9 pins must explicitly contain `modelMetadataSHA256` and
`metadataAddendumSHA256`. Preparation reads the new, separately named catalog
and this addendum, checks their complete bytes against those pins, and includes
both in the indexed bundle. The bundle keeps the catalog artifact name
`client-model.json`. Validation checks the frozen bytes and current reviewed
source bytes, in addition to all existing method and qualification checks.
Missing, stale, changed or malformed pins must fail closed.

The native observer, historical metadata constant and `validateModel` remain
unchanged. Runtime setup still compares the complete actual catalog object to
the frozen expected object using strict deep equality. It must not drop fields,
normalize family labels, synthesize the missing variant, allow a future catalog
automatically or install a replacement catalog. Any subsequent mismatch stops
setup again.

The execution harness, official replay implementation and product source tree
remain unchanged by this amendment. The published qualification must bind the
metadata planner change to its exact Linux CI revision. Existing byte-pinned
vendor, browser, runtime and observer checks still apply.

## Admission conditions

House and Lamport independently approved this narrow pre-inference amendment.
Their review records are retained with its evidence. Before execution, the
new admission record must bind the exact revised planner, snapshot, addendum,
qualification, pins and prepared manifest. It must show that the 52 existing
method files are byte-identical to the interrupted preparation: all prompts
and final templates, original captures, Lean views, oracle, rubric, complete
official descriptor and the unchanged main protocol.

The fixed manifest controls, 24/32 order, original questions, producer names,
no-tools sessions, model and free route, caps, native retry policy, explicit
failure treatment, full-workflow token accounting, independent grading and
20 percent cost/critical-correctness gates remain unchanged. There is no model
fallback, operator retry, repair, additional trial or result-selected exclusion.

Publish the reviewed bundle before using the authorized temporary credential.
Keep that credential out of every archive, report, source file and model input.
No model inference, Kafka producer operation, merge, release or product
promotion is performed by preparation or by this addendum itself.
