# Pod JSON v2 K3 r2: correct answers, mixed latency

**Result: K3 NOT_PASSED.** All thirty responses in this separate campaign are
correct under the unchanged judge: twenty current-readiness answers and ten
Warning-only abstentions. The complete view is faster on dispatch but slower
on cart, so the required speed improvement does not hold for both cases.
Dispatch also misses the separate 70% token target on both clients. Activation
remains disabled.

The [public summary](kubectl-pods-json-v2-k3-r2-summary-2026-12-07.json) records
all thirty trial outcomes, times and hashes. The completed negative
[first campaign](kubectl-pods-json-v2-k3-results-2026-12-07.md) remains unchanged;
its thirty requests are retained in the total budget of sixty for these two
named campaigns. No answer was retried, replaced or regraded under weaker rules.

## What changed and what remained frozen

The [r2 protocol](kubectl-pods-json-v2-k3-r2-protocol.md) clarifies the same
question for every arm: a pod's Ready-condition reference belongs in pod
evidence, and every container reference must descend from that exact original
container-status object. It supplies no observed names, indices, reasons or
answers. The original question is preserved inside the extended question.

The renderer, recovery CLI, dependency/build inputs and original judge remain
frozen at `31ec4d88b5fcc3fda1934fd143bd13136ebda609`. The production `src` tree
remains `7741a7ed5b1de403e2ff96c58b293d407b0e1d00`. This continuation adds no
activation route, command rewrite or implicit API lookup. The supported source
is native `kubectl get pods ... -o json`; `kubectl describe pods` remains native.

| Identity | Value |
| --- | --- |
| Captured and executed candidate | `a79d75608d3a4906b4dfadc7e620946e2541bbec` |
| Candidate tree | `3432ce5d69aeaa89ed54cdbb9442206352250e3d` |
| One-shot admission commit | `ab23912506178034754ed1ef3b945a4a8c5f7e4e` |
| Campaign | `kubectl-pods-json-v2-k3-r2-20261207` |
| Reviewed plan, 33,074 bytes | `31a7e9654964e48f3b37e7d6ca4982c3c8b7e496cd5a3b3ba391c0035161d5e6` |
| Common question SHA-256 | `8f1f5d215c0d81550578ca36d8e9f9c4e031af7bfa66df6b961062ef8d621b68` |
| Question record SHA-256 | `4f2a5008165f6ad0e11fdef3443fb323901ca26f48bfdc40485b9369c534314d` |
| Campaign record SHA-256 | `28a87c5896010409735a401e89d60b0e03770a6fe0cb5be78c72a08a44ba669f` |

## Native rollout design and independent replay

The [design review](kubectl-pods-json-v2-k3-r2-design.md) records a correction
before any r2 observation. The initial proposal did not establish old and new
ReplicaSets of the same Deployment. It is preserved byte for byte; the revised
design was fixed at `2026-12-07T13:59:38Z`, SHA-256
`dcf803d60b07b8a161f1d26522b5f73f8233d4ef86e8801df3d80cb1c7394db6`.
No token or model outcome informed that correction.

Cart is the exposed control family, extended to a real rollout: twelve old pods
and one new pod, with two ReplicaSets belonging to the same Deployment.
Dispatch is the independent case: five old worker pods, one new worker pod and
five stable gateway pods; three ReplicaSets belong to two Deployments. Both
cases have two currently unready pods and two unready regular containers, plus
a historical Warning from an old pod that recovered. Native names, indices,
UIDs, current reasons and timestamps supply the truth.

[Capture run 47840848045](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47840848045)
completed once, at attempt one, on both clients. Python and independent
JavaScript verification resolved baseline/current Pod, ReplicaSet and
Deployment UID chains and replayed the native rollout proof. Admission reran
that proof from the captured files; a stored success flag was insufficient.
Both independently prepared plans had exactly the reviewed bytes.

| Client | Native tokens | Complete view | Reduction | 40% floor | 70% target |
| --- | ---: | ---: | ---: | --- | --- |
| v1.32.2, cart | 35,327 | 9,080 | 74.2973% | Pass | Pass |
| v1.32.2, dispatch | 35,987 | 11,833 | 67.1187% | Pass | **Fail** |
| v1.37.0, cart | 39,161 | 9,269 | 76.3310% | Pass | Pass |
| v1.37.0, dispatch | 39,942 | 12,126 | 69.6410% | Pass | **Fail** |

Counts use `@dqbd/tiktoken` 1.0.22 / `o200k_base` and include every recovery
datum and the actual installed recovery instruction. All four observations
meet the 40% admission floor. Dispatch does not reach 70% on either client;
69.6410% is not rounded into a passing result. No case reaches 90%.
No renderer tuning or recapture followed these observations.

Standalone and clean-installed decoders recovered all four originals under
LF and CRLF transport. All eight installed receipts passed, as did eight
independent packed-archive replays. Those offline archive replays do not repeat
the CI installation; they independently execute the extracted package decoder.
Package SHA-256 remains
`07ffaac43098223b15d8e23f062df4c74fb7588a9f00b0c696fdadd6f6ab59b1`.

| Capture artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| [v1.32.2 / 16069476232](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47840848045/artifacts/16069476232) | 573,637 | `b5dbddff183de61c1ba31be288f3117eb15c3096ab1cf6e378f2f7fe91652981` |
| [v1.37.0 / 16068164557](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47840848045/artifacts/16068164557) | 580,211 | `33ce92c87e64b142029eac0ae083f09fe381ef2ed67ba45e85231496b9134a46` |

## All thirty responses and strict evidence scoring

[Model run 47842958783](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783)
completed on attempt one. The one-shot branch admitted the captured candidate,
downloaded the original artifacts, reproduced the exact reviewed plan and only
then exposed the existing credential to the final execution step. There was
no authentication probe or additional model request.

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`, Nvidia only, temperature zero,
maximum 4096 output tokens, reasoning disabled, zero maximum prices, no
fallback, client retry, tools or recall. The same common question and settings
were used for all six case/arm groups. Each group has five fresh requests;
v1.37.0 supplies timed observations and v1.32.2 supplies compatibility controls.

| Case | Arm | Fully correct | Format | Diagnosis | Evidence |
| --- | --- | ---: | ---: | ---: | ---: |
| cart | Native JSON | 5/5 | 5/5 | 5/5 | 5/5 |
| cart | Complete view | 5/5 | 5/5 | 5/5 | 5/5 |
| cart | Warnings only | 5/5 | 5/5 | 5/5 | 5/5 |
| dispatch | Native JSON | 5/5 | 5/5 | 5/5 | 5/5 |
| dispatch | Complete view | 5/5 | 5/5 | 5/5 | 5/5 |
| dispatch | Warnings only | 5/5 | 5/5 | 5/5 | 5/5 |

The Warning-only answers correctly abstain about current readiness. They do
not diagnose current failures. All twenty PodList answers satisfy the complete
identity, state, literal-value and original-pointer ownership contract. The
evidence-placement failures from the first campaign did not recur in this
sample. Because both the question and observations changed, this result does
not isolate the causal effect of the question clarification.

All thirty responses have HTTP 200, distinct generation IDs, verified provider
identity and usage, and no unknown outcome. Repeated requests intentionally
have the same payload within an arm; they are independently reserved and
executed requests. All thirty recorded grades were reproduced offline with the
frozen judge. No audit made a model request.

Reported usage is 622,025 prompt + 8,460 completion = **630,485 tokens**.
Reported cost and upstream inference cost are zero. These provider counts are
separate from the controlled tokenizer counts above.

## Time to correct: one passing case, one failing case

The denominator remains five planned slots per arm. The declared 60,000 ms
penalty for wrong, unavailable or unattempted answers was applied to **zero**
slots. There were no timeouts. The largest actual HTTP duration was 39.807082 s.

| Case | Arm | Median HTTP seconds | Mean seconds | Worst seconds |
| --- | --- | ---: | ---: | ---: |
| cart | Native JSON | 15.034990 | 14.020502 | 17.995775 |
| cart | Complete view | 15.662843 | 20.363869 | 39.807082 |
| cart | Warnings only | 3.284529 | 3.225626 | 5.743883 |
| dispatch | Native JSON | 15.275639 | 18.962135 | 38.065972 |
| dispatch | Complete view | 11.557447 | 15.424858 | 34.141347 |
| dispatch | Warnings only | 3.019849 | 2.888624 | 3.917639 |

The candidate's gate includes the largest of eleven measured render samples:
287.815427 ms for cart and 218.450700 ms for dispatch. Their warm medians are
183.028601 ms and 188.535066 ms. Native command execution, process/module
startup and installed terminal/harness transport are outside these timings.

| Case | Native median | Candidate median + worst render | Difference | Case gate |
| --- | ---: | ---: | ---: | --- |
| cart | 15.034990 s | 15.950659 s | +0.915668 s, **6.09% slower** | **Fail** |
| dispatch | 15.275639 s | 11.775898 s | −3.499742 s, **22.91% faster** | Pass |

Both cases meet the correctness requirement of at least three correct
candidate answers and no fewer correct answers than native. Cart fails the
strictly faster adjusted median requirement. Consequently **K3 remains
NOT_PASSED**, independently of dispatch's separately reported 70% target miss.
Five repeats characterize these observations and do not establish universal
latency or correctness. Neither averaging away cart nor removing a slow trial
changes the frozen decision rule.

## Original evidence and continuation boundary

The original [model artifact 16071390979](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783/artifacts/16071390979)
is 2,599,173 bytes, SHA-256
`27b2227f355393dfc68a41526e6def15ee2da9744b27d3f0b8adfce827bc1260`.
Its size/hash and safe extraction were verified. Raw observations, requests,
responses and answer payloads remain outside Git in that original archive.

| Retained record | SHA-256 |
| --- | --- |
| Original results, 66,556 bytes | `413d6dd7e5423995c0d32159063ec6837c4c50d25660d67b01fa1608023ca138` |
| Journal, 62 records | `ee0af179c22716d86d2bce941f0ccbb68b2af5eb6aefbb728537d93ba70a7630` |
| Journal final chain head | `976643accb0468b048a7761a7fa7b48824e0f95d4dd1828347831cd09ac3f132` |
| Independent execution audit | `aac41538d5fe7928c4ddf8eddeb13508d54fddb6f06ccbfdd0e817827a13e3e6` |

The journal has thirty reservations and thirty completed responses. Combined
with the thirty retained r1 requests, the entire sixty-request budget for the
two named campaigns is consumed. No resume or further inference is admitted
under either campaign. A later experiment needs its own fixed design, reviewed
plan and separately authorized budget; it cannot replace this result.

The Docker observer and Linux CI follow-up are a separate proof-harness change.
Their commits do not change this campaign's captured source, plan, inputs or
scores. K1/K2/K4/K5/K6, broader hostile-input coverage and normal installed-tool
acceptance retain their own requirements. PR #195 remains draft for lead
review. No activation, merge, tag or release follows from these results.
