# P13 preparation corrections before any real campaign

The original P13 campaign plan and protocol remain byte-identical. Its protocol
permits prospective preparation corrections before external submission, provided
failed qualification evidence is retained and the corrected source is qualified
and independently reviewed before admission. This record explains two such
corrections. Neither changes the frozen cases, questions, contracts, prompts,
matrix, model, route, budget or decision criteria.

## Current-process network evidence

CI `47733266116`, source `756a31acc59dd102f13332149b1ab4994ba685ea`, stopped
before creating fixture output. The bootstrap created a network namespace with
only loopback while preserving the original mount namespace. The driver used the
retained sysfs mount to enumerate interfaces and consequently read the host's
interface names. The original ZIP, job log and Actions records are retained under
`fixtures/observed-output/contract-p13/preparation/ci-47733266116`.

The prospective correction reads the complete inventory and routes from
`/proc/self/net`, requires exactly `lo`, and checks stable process identity before
and after observation. The address query is complementary, so an interface with
no IP address still causes rejection. Raw readings, hashes and provenance are
preserved and recomputed during qualification verification. Loopback flags from
the bootstrap's ioctl remain explicitly identified as that earlier observation;
the Node receipt does not invent a second flags measurement.

## Current dependency-installation evidence

CI `47734866251`, source `750289175ab6dbd6218ef8f1bde46566575e0458`, advanced
through the corrected network gate but stopped at the dependency-source check.
The driver supplied the historical bundle's installation receipt together with
the new runner's physically validated dependency directory. The strict validator
correctly rejected the mismatched directories. Original evidence is retained
under `fixtures/observed-output/contract-p13/preparation/ci-47734866251`.

Each new runner must supply its own completed installation report through
`--native-installation-receipt`. The unchanged strict validator associates that
report with the current physically validated dependency directory, frozen package
specification and installer-source hashes, including the required event order.
The current report is retained byte for byte at
`native-dependencies/current-installation.json`. Its byte count, hash, source path,
directory and validation hash are bound in the runtime and terminal report.
Offline verification recalculates the association from these retained bytes,
without requiring a past CI runner's temporary directory to remain available.

The historical installation receipt continues to identify the original bundle's
preparation. Its directory and timestamps are never rewritten to describe a new
installation. The new argument crosses the workflow, launcher and fixture
bootstrap explicitly, preserving the existing credential and environment bounds.

## Qualification status

Both failed attempts occurred before native model workflows, gateway dispatch or
real credential access. Neither qualifies the P13 source or consumes a real
campaign position. Their complete records remain alongside later evidence. A new
published source still requires both native synthetic controls and two actual
independent review receipts before a single live campaign may begin. P11 and P12
remain terminal STOP with their previously unknown usage unchanged.
