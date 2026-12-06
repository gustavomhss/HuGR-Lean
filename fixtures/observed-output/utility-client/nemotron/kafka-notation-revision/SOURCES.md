# Kafka notation revision: offline source evidence

Author commit `817c0ac57be1c4a205243de986715c265e0dc32e` changes four named
source/oracle/test files. The resulting production source tree is
`cc96242d24a44fc9551daf9163ad0c600f330541`. The patch adds a generic 212-byte
explanation before the table and replaces the one corresponding exact renderer
allowlist literal. It changes no input, grammar, original field, column order,
repetition rule or copy reducer.

`manifest.json` indexes the original offline evidence and House review receipt.
`bytes.json` records the four original frozen Kafka cases, independent
reconstruction and actual revised views. The full input remains 9,356 UTF-8
bytes; the four views total 4,825 bytes, including notation and the unchanged
154-byte no-gain control. All reconstructions match the complete original bytes.

`baseline.log` and `restored-kafka.log` each record 15 passing Kafka tests.
`swapped-address-labels.log` is the deliberate failing mutation: only the
source-backed offset/partition labels were swapped, keeping values and spans.
The independent oracle detected the wrong field/value association. The mutation
receipt records exact source restoration and the subsequent green run. The author
also ran 19 related automatic-core/copy tests and typecheck successfully.

House independently reran the 15 Kafka checks, reviewed the source, oracle and
native CI preparation, and approved their exact hashes. The receipt distinguishes
an initial missing-loader invocation that never executed tests from the successful
run using the already available loader. No package or dependency was installed
for that review.

These files establish offline preservation, measured bytes and review of CI
preparation. They contain no revised native CI result, model call, semantic grade
or guarantee of passing protocol 7. The original failed utility round remains
intact. The single permitted revised Kafka matrix still requires its own frozen
bundle, exact-SHA native proof and independent review before inference.
