# W04 J2 — structural factoring of the exact J1 view

Status: frozen development experiment. Use the original archived state/saved
plan captures and J1 representations from artifacts 16243473369 and 16244846549.
20 planned observations (12 initial, 8 former holdout). Former holdout is now
development data. E1 is frozen and out of scope. Preserve all previous results.

J2 is a readable reversible wrapper over the exact complete J1 representation,
including its visible resource-address/action index. Do not modify the original
J1 encoder/decoder or native output. Parse only the finite J1 expression grammar
(JSON literals, ordered objects, arrays, @N references and explicit ordinal
delta prefixes). Canonical object keys may share ordered schemas. Exact constant
fields and equal earlier sibling expressions may be declared in a schema only
when true for every source member. Retain each field, its presence, exact lexical
value and order. Add exact common string-prefix references for canonical literal
strings, especially repeated module/address prefixes, not shortened IDs.
Do not derive values from Terraform semantics. Unrecognized grammar stays native.

Include the entire outer header, legend, schema/prefix definitions, and body
in tokenizer counts. Verify the SHA-256 and exact byte size of the reconstructed
complete J1 view, then run the unchanged J1 inverse to verify source bytes.
Reject malformed schema/prefix references, incorrect column counts, duplicate
keys, truncated or changed hashes and expansion outside 1 MiB. Bound expression
depth, row/definition count and planning candidates. If J2 does not improve
both token and byte size against its J1 input, keep the exact J1 view.
If prior J1 remained native, keep native. No re-running producers.

Compare J1 vs fixed optional J2 policy per engine, operation, scenario,
eligible/global cohort; preserve all 20 observations. 40% floor and 70–90%
target, especially indexed state. A successful improvement requires a new
independent holdout plus utility, resource-bound and installed native route
review. No runtime, shared tokenizer, dependency, merge or release change.
