# Pre-freeze oracle review

Scope: read-only independent review of the surface and GH/summarize questions and answer keys, plus a fresh RAW-only self-review of the profile case keys. No model calls and no case edits. No compact output was used to derive any expected answer. This is a test-definition audit, not model evidence or native-route validation.

## Result

52 cases reviewed: 24 surface, 6 GH/summarize, 21 profile, and the additional direct Turbo case. No incorrect expected value was found against its supplied RAW native observation. One wording ambiguity should be corrected before freeze; the expected values themselves need no change.

### Pre-freeze wording correction

All three GH questions define `failureLine` as a physical original line, but do not identify which failing line. The expected line selects `--- FAIL: TestConfig`: physical 123 in `gh-log-named` and `gh-log-unknown`, physical 41 in `gh-log-failed-unknown`. The immediately following configuration assertion and later process exit error are also failure lines. An otherwise correct model could reasonably report physical 124/42 or 126/44. Change the definition to **the 1-based physical original line containing `--- FAIL: TestConfig`**, retaining the existing expected numbers. This removes an arbitrary exact-scoring failure.

### Harness size consideration

`auto-cli-ps` includes 65,643 UTF-8 bytes, above the preferred approximately 40KB input size used when preparing profile cases. Its answer key is correct: PID 1 → PPID 0 / Ss / `/sbin/launchd`; PID 99451 → PPID 700 / Ss / `gh`; PID 626 → PPID 622 / S+ / `-zsh`; PID 99999 is absent. If the model receives the full text directly, this size is not an oracle blocker. If it reads through a clipping shell tool, the harness must preserve access to all bytes and count any recovery calls. Do not silently truncate one arm.

## Critical values checked from RAW

- Structured table: original row order; Unicode/tab/newline values; numeric 0 and -2.5; false/true; null versus empty string are correctly distinguished.
- Structured accessibility: root `root🦀`; button `child` belongs to group `chosen`; focus `focus` and modal `modal` belong to `outside`; the selected subtree must still preserve external focused/modal anchors. Values 0, false and the empty string remain distinct. The button name has the original literal backslash in `Save\draft`; description is `Keep me`.
- CDP accessibility: nonignored modal node `31` has parent `3` (parent may itself be ignored); textbox `33` belongs to intermediate label node `32`, not directly to dialog `31`; Close button `35` belongs to `31`. Textbox value is 東京 and dialog name is `Edit "雪"`. Raw `properties` identify dialog modal and textbox focused. No replacement parent was inferred from visual containment.
- Auto JSON/MCP: all 3 occurrences including duplicated `item-1`; first false/0/null, second empty string/true/2/tab/newline values. The `note:null` value is already supplied as a literal in the question schema, so that single field offers weak independent retention evidence, while the other fields still exercise preservation. This is a limitation, not a wrong key.
- GH successful siblings: native package success lines physically 40 and 81 justify macOS and Ubuntu. The failed-only log justifies an empty array, not presumed success. Native `UNKNOWN STEP` is correctly retained. `config_test.go:42` gives the source location independently of physical failure marker line.
- Shell summarize: physical line 137 explicitly names amber-track, 37 hours and R6-482; line 190 explicitly requires manual retry and no automatic deployment.
- Read summarize: `auditPolicy` appears at original source line 177, physical captured line 180 after wrapper lines. The question asks source line; key 177 is correct. Path, batch Q9-173, minimumCopies 4, region south-test-2 are literal.
- Webfetch summarize: physical line 179 explicitly gives exception R-873, 19 calendar days, team Granite, revision 2026-12-01.
- Profile case keys: every recursive expected key is named in its question. Report-order and explicit sort requirements match expected arrays; Cargo suite counts include doc-tests once; Go JSON uses outer events and ignores forged strings; Node TAP counts use the emitted summary; Pyright retains zero-based positions; Ruff and Biome distinguish offered/safe fixes; Docker distinguishes blank ports from published port; TypeScript timestamps differ from rebuild; Turbo counts distinct source diagnostics rather than repeated navigational examples.

## Remaining interpretation boundaries

Strict JSON should be parsed and compared structurally (object key order irrelevant, array order relevant where the question specifies it). Use actual JSON booleans rather than truthy coercion. Preserve unknown separately from false when unknown is allowed; these frozen questions use observed facts and do not ask for an unobserved Boolean. This review does not add any model quality or economy result.

## Inputs reviewed

- `audit-surface/new-semantic-cases.json`: 24 cases; SHA256 `b585c457c08421793b59bd45cd09321c4044722a9c7751a9416f48a6363ad6b1`.
- `audit-k8s-capture/gap-cases.json`: 6 cases; SHA256 `9dd81ea5eb0f456f0dda0b4142467b306565ddfdce396ddba034305d971b064b`.
- `audit-historical/profile-cases.json`: 21 cases; SHA256 `441740f3e13539730a245959673e8b4bcd329753e8602572b58c56e395adcdde`.
- `audit-historical/profile-turbo-direct-case.json`: 1 cases; SHA256 `69b1c1db84f02daf900c55a2b883adfbcde59338291b4f4232dfb86bbd7e51c8`.
