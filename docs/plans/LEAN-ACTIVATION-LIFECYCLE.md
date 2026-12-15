# Delivery · Conservative activation and removal

## Definition of Done

Deliver a conservative adapter, one-process entry, persistent Git scopes and verified uninstall in one TypeScript package.

## Invariants

Keep native commands, argv, exit status, signals and ambiguous output intact. Use a dedicated checkout and disposable test homes. Leave other worktrees and production untouched.

## Quality Standards

Review each package below against all five sections. Require a clean typecheck, focused tests, preservation mutations, an installed consumer and exact-commit CI evidence.

## Completeness Criteria

Every package has positive, negative and recovery evidence or a recorded hold. Ship neither a merge nor a release as part of this review.

## Success Criteria

A user can try Lean, choose where it runs, see whether it works and reverse setup without losing unrelated edits.

# WP1 · Optional OpenCode adapter

## Definition of Done

Use conservative filtering and no persistence or recall tool when options are omitted.

## Invariants

Keep failures, incomplete and unrecognized shell results exact. Preserve explicit summary and raw settings. Keep host integration separate from native activation.

## Quality Standards

Test omitted options with a large failure, unknown text and truncation. Check the actual installed export and inject a regression into the default.

## Completeness Criteria

Cover no options, explicit lossless, explicit summarize with successful and failed storage, disabled storage and eligible reductions.

## Success Criteria

Installing the plugin alone creates no raw records. An explicit summary still permits exact recall.

# WP2 · Process activation

## Definition of Done

Expose one-process activation through the existing launcher, identify the selected route in doctor and teach it before persistent setup.

## Invariants

Keep parent environment and startup files unchanged. Retain executable selection, descriptors, arguments and process exit behavior. Never install agent hooks.

## Quality Standards

Exercise installed child shells and the diagnostic with activation globally off. Check exact fallback and exit codes. Report external host limits.

## Completeness Criteria

Cover direct launch, no matching shell, nested child execution, unsupported settings and the distinction between configured and observed filtering.

## Success Criteria

A user can start an agent with temporary activation and confirm the actual result without running global setup.

# WP3 · Repository and branch

## Definition of Done

Allow selecting the current repository and optionally an exact branch for persistent activation. Report the effective state and allow removing the scope.

## Invariants

Evaluate Git identity at command entry. A scope can only narrow native admission. Never write to the project. Uncertain scope means native output.

## Quality Standards

Use temporary Git repositories and linked worktrees. Compare real command output inside and outside scope and after branch changes. Mutate the match predicate.

## Completeness Criteria

Cover subdirectories, another clone, detached HEAD, wrong branch, missing context, malformed state, global off and managed terminal boundaries.

## Success Criteria

Moving between repositories or switching branches changes eligibility without reinstalling or restarting the agent.

# WP4 · Reversible installation

## Definition of Done

Provide a read-only preview, cleanup of owned startup blocks and generated entries, optional verified raw purge and a documented package removal step.

## Invariants

Never recursively remove a user directory. Preserve unrelated files, links, edits and original bytes. Do not erase stored originals without explicit consent.

## Quality Standards

Compare file bytes and modes before and after. Exercise conflicting edits, existing installations, repeated setup, locking and an intentional preservation fault.

## Completeness Criteria

Cover Bash and Zsh startup selection, generated files, disabled state, partial setup, missing files, purge and a second uninstall. Report any manual steps.

## Success Criteria

A user can verify removal and retain pre-existing shell configuration, including additions made after activation.

# WP5 · Integration and review

## Definition of Done

Update current guidance, validate a packed install and open a draft pull request with traceable checks.

## Invariants

Distinguish the development build from published 0.13.0. Keep prior measurements and qualification gates intact. Never push another session’s branch.

## Quality Standards

Run documentation, type, structure and targeted CLI and adapter checks. Verify the remote commit and inspect CI results. Restore all mutations.

## Completeness Criteria

Record test boundaries, known limitations, release impact and remaining manual choices. Check scoped changes against the baseline.

## Success Criteria

Reviewers can reproduce each decision and distinguish tested behavior from unsupported routes.
