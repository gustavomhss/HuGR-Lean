# Integrated native launch candidate (unpublished)

The independent draft integrates the frozen delivery base `d0518999bdf4c6414a072c5cf52c20af04e8bb92`,
#336 `44e53dff5ae2c856fc014070f2296b013c82a563` and its stacked #337
`3ace7d758b99fe059ab63ad387ec1e0e2f16fe21` without altering either history. Import exactly the two
fixture/test files, two diagnostic qualifications and the evidence receipt from
#338 `927ddc49b2a1d289b245a507883705692cb18564` by Git blob identity. No unrelated runtime change.
The #338 experimental workflow remains in its originating PR.

Scope: native Linux glibc 2.39 x64 and arm64 helpers with patched authenticated
Ubuntu build inputs, exact source/relink evidence, full canonical release checks,
and one canonical archive installed by six consumers. No version bump, tag,
merge, npm/GitHub release, external inference, or source publication. The
existing release hold remains unconditional.

Freeze published security revisions from Ubuntu's [glibc USN-9923-1](https://ubuntu.com/security/notices/USN-9923-1),
[binutils USN-9794-1](https://ubuntu.com/security/notices/USN-9794-1) and
[GCC USN-9787-1](https://ubuntu.com/security/notices/USN-9787-1):
glibc 2.39-0ubuntu8.14, binutils 2.42-4ubuntu2.12, gcc-13 13.3.0-6ubuntu2~24.04.2.
Require fresh signed official Noble indexes on each native builder, exact
current candidate and package/source identity, refusal of downgrades/removals,
byte-identical object relink and actual linked owners. No insecure repository,
source fallback, or silent substitute. If official updates supersede the frozen
revisions, stop and document a new explicit lock before building.

The preflight deliberately runs the unchanged frozen CLI admission gate. It
must not be suppressed: the old exact dependency hashes are expected to
reject the newly reviewed launch composition. Any prospective admission change
must be exact, narrowly versioned by code identity rather than package version,
preserve historical tests, and reject mismatched dependency bytes. Independent
review is mandatory before release candidacy.

Qualification: full canonical general, retained historical partition,
native-build, single pack, six installed consumers, prior Bats and curl
preservation controls/mutations, source-kit independent readback. Any failure
is preserved and blocks completion until explained and corrected. An Actions
source kit is temporary qualification only. Final legal review and durable
source/relink availability across distribution channels remain release gates.

## Q1 preflight and operational correction (before Q2)

The original historical CLI admission failed five of 24 checks specifically
on the changed scoped dependency hashes (run 52164945153, job 161306319694).
The new prospective mode admits precisely the previously complete MCP map or
the complete independently sealed #337 map with three changed dependency
hashes; unchanged historical freeze and source maps remain enforced. Mixing
one or two old/new blobs is rejected. Gate Q1 passed 25 tests.

Q1 (run 52165434590): ARM64 exact native build/relink passed. The x64
authenticated APT solver refused 10 package removals with the unchanged
`--no-remove` guard, before build or mutation tests. Main-only controlled
simulation 52165748602 showed that the corresponding updated libobjc-13-dev
was unavailable in main; official signed Universe is its published component.
Simulation 52165864872 confirmed the exact same gcc-13 patched source version
for that dependency and 27 upgrades, zero removals and zero new installs.
Q2 includes this named x64 solver dependency in the lock and official signed
Universe on x64 only; no guard relaxation or actual library revision change.

The full general suite uses the last published release's documented Intel
macOS allocation fallback (Q1's default macOS runner remained queued).
The installed consumer matrix independently includes both macOS architectures.
Q2 invokes both canonical reusable workflows, including the eight established
native archive qualification lanes (Docker/curl, GH generic, two kubectl
versions over Bash/Zsh, readable noise, readable reports). Their controlled
local host mock, archived/public fixture retrieval and deterministic tests do
not invoke external models. The only package archive for these and six
installed consumers is the canonical pack, not the temporary general smoke
archives. No publish job is invoked by the qualification workflow.

## Q2 ambient positive-fixture correction (before Q3)

Q2 52166080337 Linux general completed with 3298 tests: 3286 pass, 8
skipped, 4 failed, 0 cancelled. The four are activation-lifecycle's first
two grouping positives, CLI inherited SHELL/PATH capture and agent check
grouping. Curl passed. The actual outputs were native bytes, not corrupted.

Causal focused diagnostic [52167684031](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52167684031)
used exact Q2 checkout and patched native inputs. It measured only descriptor
numbers/types, signal disposition/mask and presence counts of runtime flags.
Both literal and full environment caller probes saw fd142 and fd145 FIFOs
in the ambient case; no blocked/ignored signals or startup flag presence.
The six same tests included these four positives, an explicit extra-descriptor
and Bash-startup-once negative, and Git-rule tests with their own descriptor
control. Ambient 2/6 pass reproduced precisely the four failures. Closing
only inherited descriptors >2 (FD-only, preserving environment) gave 6/6;
env-only retained the FIFOs and gave 1/6, while env-and-FD cleanup gave 5/6
(a negative differed). These last two modes are retained as observations,
not selected for qualification.

Q3 changes only the Linux CI positive fixture caller for the *unchanged*
general test partition and source archive smoke. Its child closes inherited
extra descriptors before exec, using the exact verified FD-only procedure;
the parent Actions shell, environment, standard descriptors, all test cases
and product native preservation rules remain unchanged. Explicit negative
fixtures still introduce their own FD3/142 and must pass exact passthrough
tests. This corrects an unqualified CI test caller, not a product guard,
filter or capture policy. Mac and Windows invocation remains unchanged.
Q2's successful native toolchain/relink and source kit are recorded but
not relabeled as Q3 evidence. Canonical artifacts must bind the exact Q3
commit; rebuild from the same pinned authenticated revisions.

## Q3 caller-script transcription error (before Q4)

Q3 run 52169961545 Linux general did **not start**. Exact job
161322587613 exited 9 while checking descriptor basenames: the committed YAML
contained `/proc/$/fd/` instead of the diagnostic's `/proc/$$/fd/` at both
call sites. This happened during string substitution, not in Lean's runtime
or a test. Structure, typecheck, freeze, native builders, all seven mutations
and retained partition ran independently; preserve their Q3 identities.

The correction restores only these two literal Bash PID references. A separate
preflight extracts the *actual committed* canonical YAML run blocks, hashes
the file, validates both with real extra FD3/142 injected in a private parent,
proves ordinary child descriptors, runs the exact six focused positive/negative
tests through the extracted general wrapper and the actual source smoke.
No new general wave until this entrypoint preflight is green. The product,
guards, tests, environment and non-Linux workflows remain unchanged.

## Q4 exact archive and the GH caller

Q4 52170457194 sealed the canonical package once and all six consumers passed.
General partitions were green: Linux 3298/3290 pass/8 skips, macOS Intel
3299/3240/59, Windows 3289/3040/249; retained 78/78, seven preservation
mutations, both builders and source kit. The original run is correctly
**failure**, 29/30 jobs green: GH synthetic process-launch/SHELL positive
received 5823771 bytes, the complete fixture length, instead of a compact
view. Original failure artifact 18000104861 retains exact archive provenance.

Cross-run [52174095477](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52174095477)
downloaded the same Q4 archive and checked out exact source without rebuilding
or repacking. Deliberately inherited FD3/142 reproduced the exact same failure.
The FD-only ordinary caller passed the entire 49-case unmodified synthetic
proof, including positive 5823771→6933 bytes with byte-exact recall, and
explicit FD142 native fallback with exact original SHA. Both original
preservation mutations failed red and restored green; both immutable public
GH proofs passed. The archive digest and source were unchanged afterward.

The prospective canonical GH steps now use the exact verified FD-only caller
around the four existing fixture/mutation/public commands. No product,
fixture, guard, toolchain, or archive change; all explicit negative tests are
retained. Readback verifies the canonical wrapper bytes match the successful
diagnostic, and audits original native artifacts plus the strictly same-archive
GH run. The combined evidence is not a single all-green canonical workflow;
a future actual release still requires its own exact canonical qualification.
