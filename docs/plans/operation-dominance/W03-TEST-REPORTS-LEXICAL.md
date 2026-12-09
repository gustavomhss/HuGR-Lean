# W03-A — exact lexical factoring of test reports

Status: CONTRACT_FROZEN / development only. Builds on the independent
[holdout](W03-TEST-REPORTS-HOLDOUT.md); this follow-up uses those reports for
development and never calls them unseen again.

The frozen comparison is the original per-family selection: Jest/Vitest S2
at 93e68760adb68a410aecdeb9d6e4c4654c7b0860 and Playwright exact JSON v2
at e4606525af6050140a20d67eed86a183f53230e4. Replay the same 12 initial and
15 later observations, from artifacts 16239342786 and 16240005127 respectively.
Both ZIP digests are retained in their existing reports. Verify raw hashes,
token counts, exit statuses, and all previous selected-arm bytes when available.
All controls and prior misses stay in the accounting.

## Frozen candidates

L1: add a bounded exact dictionary to the frozen compact representation.
Factor repeated canonical JSON string literals and simple arrays of canonical
strings. Preserve all occurrences and order. Only operate on JSON expression
lines, not headings or schema rules. A reference denotes an exact literal.

L2: L1 plus exact repeated text fragments within canonical strings. Candidate
fragments are LF-delimited stack/message lines, common path prefixes and
repeated leading/trailing word runs. Definitions retain the complete literal;
fragment concatenation must reconstruct the precise canonical JSON lexeme.
No inferred equivalence, approximate matching, rounding or loss of stack frames.
Keep literal text when a substitution does not pay for its notation. Use the
same deterministic selection policy for every family, without changing any
runner configuration or runtime dependency.

The new visible document carries a versioned header, complete definitions,
explicit reconstruction instructions, original compact headings/body, and
SHA-256 of the exact inner view. A separate inverse validates the complete
framing and expands references with a cumulative bound before concatenation;
then the existing inner decoder must recover the original capture byte for byte.
Reject malformed/unknown references, noncanonical fragments, truncation,
overflow, invalid UTF-8 and modified digests. Keep the original report when the
candidate does not reduce both bytes and actual local tokens. Failed runs stay
native and stderr stays unchanged. No product integration.

Report both L1/L2 independently against their original selected arms, per family,
scenario, dataset and global/eligible cohorts. Include all notation and dictionary
tokens in the output counts. Target 70–90%, floor 40%. This is a new development
study, not independent validation of the enhanced representation. If it improves
the results, freeze the chosen arm before a third distinct runner cohort and
resource-bound/model-utility/native route qualification.
