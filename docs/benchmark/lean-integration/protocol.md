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
