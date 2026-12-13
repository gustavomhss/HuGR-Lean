# TAP token economics — partial improvement

13 December 2026. Product [PR #271](https://github.com/gustavomhss/HuGR-Lean/pull/271);
evidence-only [PR #272](https://github.com/gustavomhss/HuGR-Lean/pull/272).

**The implementation and revalidation are complete; the frozen economic result
is `partial_improvement`.** The candidate used **23,796 tokens**, versus
**65,872** for published npm 0.10.2 and **23,771** for the original. That is
42,076 fewer tokens than the published control (**63.8754%**) and 25 more than
the original (**0.1052%**). All three answers in every arm passed both independent
semantic reviews.

The briefing requires C to be at or below A to classify the regression as removed.
That condition was **not met**. No tolerance, altered criterion, additional
candidate or repeat collection was introduced. A and C had byte-identical
initial requests; their complete reported input totals were identical. The
25-token difference is in provider-reported output. This is evidence about
avoiding a marginal transformation and the observed task totals, not a claim of
compression savings relative to the original.

Sources: [frozen briefing](https://github.com/gustavomhss/HuGR-Lean/blob/11915286f30f4043f609a5238d962a17cd5568c2/docs/plans/TAP-TOKEN-ECONOMICS.md),
[unchanged protocol](PROTOCOL.md), [joined results](results/results.json),
[complete live archive](ci/ci-49119891683-1-live.zip).

## Complete simultaneous comparison

Model `meta/muse-ember-1.1:free`, provider Meta only, default reasoning,
temperature 0, zero price ceiling and no fallback. Nine fresh conversations ran
once in ABC, BCA, CAB order. Every attempted generation and original recovery is
included. There were no HTTP retries, answer retries, incomplete controls,
unknown usage records or unaccounted requests. The independent reconciler
reported no integrity issues.

Every arm had the same optional original-access tool. Its common prefix is
benchmark instrumentation; only B's transformed observation contains a product
receipt. C's normal unchanged path stores nothing and emits no product receipt.

| Metric, summed over three tasks unless marked | A: original | B: npm 0.10.2 | C: candidate |
| --- | ---: | ---: | ---: |
| Correct final answers | 3/3 | 3/3 | 3/3 |
| First input tokens | 14,133 | 13,962 | 14,133 |
| All input tokens, including cached input | 14,133 | 54,777 | 14,133 |
| All output tokens, including reasoning | 9,638 | 11,095 | 9,663 |
| **Complete total tokens** | **23,771** | **65,872** | **23,796** |
| Median tokens per task | 7,925 | 21,958 | 7,932 |
| Provider requests | 3 | 9 | 3 |
| Original recoveries | 0 | 6 | 0 |
| Full / range / literal recoveries | 0 / 0 / 0 | 0 / 3 / 3 | 0 / 0 / 0 |
| Cached input subset | 9,308 | 42,644 | 13,788 |
| Reasoning output subset | 6,930 | 8,292 | 6,930 |
| Reported provider cost | $0 | $0 | $0 |
| Task seconds | 76.938661 | 86.727985 | 86.876872 |
| Provider seconds | 76.934011 | 84.468731 | 86.872342 |
| Recovery seconds | 0 | 0.447574 | 0 |
| Median task seconds | 23.512268 | 28.448579 | 23.632522 |

Cached input is already included in input; reasoning is already included in
output. Neither is added twice or subtracted to produce the headline. Provider
and recovery times are components of task time. The full serial campaign elapsed
250.549516 seconds, including scheduling overhead. Across all arms it recorded
15 provider calls, six recoveries, 83,043 input tokens, 30,396 output tokens and
**113,439 total tokens**. The data do not show a latency improvement for C.

### Every repetition

All nine tasks passed. Requests and recalls are included in each total.

| Repetition / order | Arm | All input | All output | Total | Requests | Recalls |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 / ABC | A | 4,711 | 3,208 | 7,919 | 1 | 0 |
| 1 / ABC | B | 18,259 | 3,699 | 21,958 | 3 | 2 |
| 1 / ABC | C | 4,711 | 3,226 | 7,937 | 1 | 0 |
| 2 / BCA | A | 4,711 | 3,214 | 7,925 | 1 | 0 |
| 2 / BCA | B | 18,259 | 3,699 | 21,958 | 3 | 2 |
| 2 / BCA | C | 4,711 | 3,216 | 7,927 | 1 | 0 |
| 3 / CAB | A | 4,711 | 3,216 | 7,927 | 1 | 0 |
| 3 / CAB | B | 18,259 | 3,697 | 21,956 | 3 | 2 |
| 3 / CAB | C | 4,711 | 3,221 | 7,932 | 1 | 0 |

The C-minus-A differences were +18, +2 and +5 tokens. B exceeded A by 42,101
tokens overall (+177.1108%), so the historical economic regression reproduced
in the simultaneous published control. Its magnitude is not assumed stable
between campaigns. [All call receipts](results/calls.csv) identify the source
request/response hashes and provider generation IDs; the ZIP retains their
complete bodies, tool results and timing windows.

### Blind semantic review

Two independent reviewers received only the original CI-generated
[blind packet](results/blind-review.json), containing opaque answer IDs, the
unchanged question and raw-derived rubric. They received no arm labels, usage,
latency, price, request paths or answer key mapping. Both recorded **9 PASS,
0 FAIL, 0 INCOMPLETE**: [review A](results/review-a.json),
[review B](results/review-b.json). There were no disagreements to adjudicate.
The finalizer joined the [arm key](results/blind-key.json) and usage only after
both reviews were complete. The packet SHA-256 is
`69c2664d18f0f96125735c7f5e1d2b2a9de4d2632bdcc96ddef2de5dba3ebab8`.
This is label blinding; answer wording can itself suggest a summarized view.

## Reconciled history and root cause

The census covered current delivery, open and closed PRs, research branches and
CI archives. Across 375 remote refs the TAP parser had the same blob. The
historically tested core/raw source and current delivery base were identical;
no existing validated economic fix was found. Functional fixes from #252/#255
were retained, #253's large-suite byte proof was kept distinct from model
economics, and #262's negative receipts were recomputed. The closed census in
#264 and later #268/#269 deliveries did not settle this TAP task. Details and
source links are in the [product implementation record](https://github.com/gustavomhss/HuGR-Lean/blob/3e5c93bddbc405eab094830e57e8823b348a3308/docs/evidence/TAP-TOKEN-ECONOMICS-IMPLEMENTATION.md).

| Historical three tasks | Original | Lean |
| --- | ---: | ---: |
| Correct answers | 3/3 | 3/3 |
| First input | 14,136 | 13,968 |
| All input | 34,929 | 56,108 |
| All output | 9,880 | 10,479 |
| Total | **44,809** | **66,587** |
| Requests | 6 | 9 |
| Recoveries | 3 | 8 |

The historical difference remains +21,778 tokens (+48.60%): +21,179 input and
+599 output. Those receipts are unmodified. The old summary removed two silent
passing-test identities while saving just **280 displayed bytes**, including
the real receipt (10,895 to 10,615). Historical additional investigation included
those identities and accumulated another generation per Lean task. Every later
generation resent the task context, prior model messages and tool results.
The third generations alone consumed 26,064 tokens; their consumption cannot be
discarded because the preceding turns had not produced a final answer.

The new trace is consistent with the same mechanism. In each B task the first
input saved only 57 tokens (4,654 versus 4,711), followed by two more inputs of
6,590 and 7,015 tokens. The model voluntarily queried the original. These calls
were useful investigation, not errors to suppress. Total B input exceeded A/C
by 40,644 tokens. No instruction discouraging original access was added.
In every B repetition it first searched for `ok `, then read lines `220-243`,
and finally answered. The literal search also matches `not ok ` and returned all
five test results; the range restored both passing-test blocks, the end of the
third failure and the footer. The extra B inputs sum to 40,815 tokens, offset
by only 171 tokens saved across the three first inputs. The 40,644 input-token
difference plus 1,432 output tokens accounts for the full 42,076 B-minus-C delta.
This accounting demonstrates the repeated-context cost; it does not establish
that omitted passing names alone caused the behavior from three repetitions.

Sources: [historical audit](historical/HISTORICAL-AUDIT.md),
[machine-readable historical reconciliation](historical/historical-audit.json),
[actual published-package identity](historical/baseline-identity.json),
[new recovery receipts](results/recalls.json).

## Product change and generalization

The change is a small admission check in `src/core/summarize.ts`. A complete
mixed-failure TAP transformation is accepted only if its **net displayed saving
is at least 1,024 UTF-8 bytes and at least 10%**, including the real recovery
footer. Below either threshold it returns the complete original through the
normal unchanged path, with no storage, invented receipt or generic head/tail
fallback. The constants reuse the existing material-change policy for optional
persistence; applying them to TAP is a new conservative heuristic, not a token
cost model.

The parser and UTF-16 source spans are unchanged. The decision does not inspect
fixture identity, test names, test count, expected answer or model behavior.
Offline comparison of retaining compact passing identities saved only 189 bytes
on the pinned capture, supporting the simpler unchanged path. No model call was
added to the product.

| Installed case | Original bytes | Published display | Candidate display | Candidate outcome |
| --- | ---: | ---: | ---: | --- |
| Pinned capture | 10,895 | 10,615 | 10,895 | Exact original |
| Renamed variant | 10,947 | 10,643 | 10,947 | Exact original |
| Pinned capture plus 100 passes | 23,107 | 10,623 | 10,623 | Existing 54.03% reduction |
| Small edge failures | 5,310 | 5,040 | 5,310 | Exact original |
| Unseen sparse failures | 9,250 | 972 | 972 | Existing 89.49% reduction |
| Dense failures | 49,325 | 49,325 | 49,325 | Exact original |
| Mixed suite, 1,000 tests | 110,805 | 2,788 | 2,788 | Existing **97.48%** reduction |
| All pass | 11,916 | 120 | 120 | Existing profile |
| CRLF and Unicode | 7,477 | 1,009 | 1,009 | Existing 86.51% reduction |

These are **displayed byte** measurements, not model-token estimates. The full
23-case matrix also covers all-fail, nested, skip/TODO, stderr/diagnostics,
malformed, truncated and uncertain input, and unterminated output. Separate
source tests cover the exact threshold boundaries. Every stored candidate case passed exact full, line-range
and literal recovery. Existing failure/omission controls remain on an eligible
extension containing all three original failure blocks and 100 additional
passes. Unchanged results and unavailable storage remain safe original paths.
See the [installed matrix and CI audit](ci/CI-PRODUCT-VALIDATION.json).

## CI, mutation probes and exact package identity

[Product CI 49119817394, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49119817394)
is green on product PR head `3e5c93bddbc405eab094830e57e8823b348a3308`.

| Check | Result |
| --- | --- |
| General repository partition | 3,229 pass, zero fail, five existing conditional skips; 3,234 tests |
| Retained research partition | 78 pass, zero fail, zero skips |
| Combined | **3,307 pass, zero fail, five skips** |
| Structure, typecheck and build | Pass |
| Installed packed consumer | 856 fixtures: 123 reductions, 733 passthroughs |
| Installed TAP matrix against real B | 23/23 pass |
| Mutation probes | 5/5 killed by assertions; exact restoration and positive reruns pass |
| Frozen research protocol probes | 8/8 pass, synthetic responses only |

The mutations deliberately drop a failed block, truncate the stored original,
shift a recovered range, normalize CRLF during literal recovery and bypass the
low-benefit gate. Each negative receipt and restored-source SHA is retained in
the [product archive](ci/ci-49119817394-1-product.zip). The five conditional
skips retain their existing platform/input/runtime requirements; none were added
to make this change pass. The [audit](ci/CI-PRODUCT-VALIDATION.md) names them and
links the retained research archive.

| Pin | Identity |
| --- | --- |
| Delivery base | `9cf600113cab9a8693077e5eb8a35202c3bd0716` |
| Candidate source selected before inference | `2ac7108cf94bd1f1c394aa0100e6a793a398954f` |
| Product PR head / green CI source | `3e5c93bddbc405eab094830e57e8823b348a3308` |
| Frozen research commit | `94147c06ae7decc42048e5b11daf9f66365f8cf1` |
| Published npm archive SHA-256 | `d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec` |
| Candidate archive SHA-256 | `c905bedd60022c7777a23edcb2a4a4b9fbb51383e5122789ab5fb4b1339167dd` |
| Shared candidate `src` Git tree | `dffcbfcd8e89a80d4274f7aac7fd24ba0bf2c305` |
| Freeze SHA-256 | `12247f9409e6771b1574044393d32eed932e579b7ac57500e3be703335bd2f90` |

The two product commits differ **only in the CI workflow**. The green CI package
and the pre-inference candidate archive are **byte-identical**, 478,653 bytes.
The package manifest and all 318 distribution files match the frozen inventories.
Thus the live comparison used the exact installed package qualified by green CI,
not an unqualified rebuild sharing a version string. npm remains unchanged.

### Preserved negative preparation evidence

The [first product CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49118675001)
failed a curl terminal-process smoke. The new workflow had used `npm test`,
injecting npm lifecycle environment variables that selected native bypass in
that test; it also lacked Zsh. The correction uses the repository's canonical
direct partition runner and installs Zsh. No product source or test assertion
changed. The green run includes four additional Zsh tests and executes the two
formerly skipped Zsh cases. The original [failed archive](ci/ci-49118675001-1-negative.zip)
and [diagnosis](ci/CI-PREPARATION-FAILURE.md) remain available.

Two earlier offline qualification preflights also remain under
[negative-preflights](offline/negative-preflights): an incorrect pure-core versus
installed-profile assumption for all-pass input, and an unextracted baseline
path. Both were harness preparation errors; neither made a model call.

The corrected product CI and live research workflow ran concurrently after
local product qualification. The earlier preflight planning text proposed
waiting for green CI; this scheduling difference is disclosed. It changed
neither the frozen candidate nor any protocol setting. The subsequent bytewise
package comparison establishes that the successful CI qualifies the exact
archive already used in the single live cohort.

## Evidence and offline reproduction

The single [live CI 49119891683, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49119891683)
completed all nine scheduled slots. Its source was the frozen research commit
above. [The ZIP](ci/ci-49119891683-1-live.zip) contains the complete preparation,
installed-package provenance, source raw bytes, requests, responses, recovery
receipts, safe logs, timing windows and canonical reconciliation. SHA-256:
`fce3e34458c5b63f206897fde6ce1c377f23fcb70a4783677f7f52a1b9805d14`.
There is no HTTP/quality retry and no second cohort. The workflow's branch-creation,
attempt-one and marker checks prevent later evidence pushes from invoking the
model again.

[ARTIFACTS.json](ARTIFACTS.json) records every retained evidence file with size and
SHA-256, source identities and workflow/artifact IDs. The original historical
archive remains accessible at its pinned commit rather than being overwritten.
The [reproduction audit](results/reproduction-audit.json) records a local offline
reconciliation whose `summary.json` is byte-identical to the CI summary.

From this research checkout, use a fresh temporary directory. These commands
read retained files only and require no provider credential:

```sh
tap_replay_dir="$(mktemp -d)"
python3 -m zipfile -e \
  docs/evidence/tap-token-economics/ci/ci-49119891683-1-live.zip \
  "$tap_replay_dir/archive"

PYTHONDONTWRITEBYTECODE=1 python3 scripts/tap-token-economics/reconcile.py \
  --prepared "$tap_replay_dir/archive/prepared" \
  --execution "$tap_replay_dir/archive/execution" \
  --output "$tap_replay_dir/recomputed"

cmp "$tap_replay_dir/archive/reconciled/summary.json" \
  "$tap_replay_dir/recomputed/summary.json"

PYTHONDONTWRITEBYTECODE=1 python3 scripts/tap-token-economics/finalize.py \
  --reconciled "$tap_replay_dir/archive/reconciled" \
  --review-a docs/evidence/tap-token-economics/results/review-a.json \
  --review-b docs/evidence/tap-token-economics/results/review-b.json \
  --output "$tap_replay_dir/results.json"

cmp docs/evidence/tap-token-economics/results/results.json \
  "$tap_replay_dir/results.json"
```

The reconciler generates fresh random blind IDs on replay. Therefore compare its
summary, but finalize using the **canonical archived CI packet and key**, to which
both retained reviews are bound. No fresh semantic judgment or model call is
needed to reproduce the recorded decision. The frozen scripts, packages,
question, oracle, protocol, reviewed cases and freeze remain unchanged from
`94147c06ae7decc42048e5b11daf9f66365f8cf1`. MIT provenance and exact reused paths
are documented in [PROVENANCE.md](PROVENANCE.md).

For product reproduction, check out the product PR source and use the commands
in its [implementation record](https://github.com/gustavomhss/HuGR-Lean/blob/3e5c93bddbc405eab094830e57e8823b348a3308/docs/evidence/TAP-TOKEN-ECONOMICS-IMPLEMENTATION.md).
The product workflow and archives retain the full build, packed-consumer,
preservation and mutation commands and outputs. No release command is required.

## Acceptance status, limitations and recommendation

| Requirement | Evidence / status |
| --- | --- |
| Reconcile existing work before implementation | Completed; existing repairs reused and negative historic economics retained |
| Preserve diagnostics, failures and exact recovery | Passed installed checks and mutation probes; parser unchanged |
| Generalize beyond the one benchmark | Independent 23-case matrix and boundary tests; useful large-suite displays preserved |
| Same-campaign original / actual published / installed candidate | Completed once, ABC/BCA/CAB, exact package pins |
| Correct candidate and comparable controls | 3/3 in every arm, two independent reviewers, no disagreements |
| Complete task accounting and reproducible evidence | All 15 calls and six recoveries verified; zero unknown usage; offline replay matches |
| C below B | Passed: 42,076 fewer tokens |
| C at or below A, required for “regression removed” | **Not met: C is 25 tokens above A** |
| Product PR with green CI | Completed on `3e5c93b…`; exact C archive identity verified |
| Stop for lead review | Product and evidence PRs open; no merge, release, npm or website change |

The evidence supports retaining the conservative low-benefit admission check for
review. It prevents this marginal transformation and preserves the tested noisy
cases, while reducing observed consumption sharply against simultaneous B.
**It does not justify declaring the economic regression fully removed under the
frozen rule.** That distinction should remain visible in the PR and any approval.

Limitations:

- One historical capture and three repetitions per arm do not establish
  causality, significance, an expected population saving or behavior with other
  models. No other presentation needed a new model run for this task.
- A/C identical inputs and their small output-accounting difference cannot
  establish compression savings. Their visible final-answer bytes also match;
  the provider's reported output difference is retained without attributing it
  to product code.
- The admission thresholds measure displayed UTF-8 bytes, not tokens or the
  probability of future recovery. They may retain moderately reducible inputs.
  No universal 70% token or byte reduction is claimed.
- The 1,000-test control proves retained displayed reduction and exact recovery,
  not a new large-suite model-economic result. Unsupported or diagnostic-heavy
  logs may appropriately remain original.
- The current provider cost is zero. These tokens are not a paid-price estimate;
  cache and provider timings varied. C did not improve aggregate latency.
- The installed smoke covers CLI, package/plugin and raw contracts, and honestly
  reports `partial proof` for host activation. OpenCode host activation was not
  requested, tested or claimed by this explicit-summary change.
- The provider may evolve; the retained archive reproduces the accounting and
  grading of this cohort, not a promise of identical future inference.

No new collection is proposed to turn +25 tokens into a pass. The campaign is
closed at this outcome and the changes are awaiting the lead's review.
