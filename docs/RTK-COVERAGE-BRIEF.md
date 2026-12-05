# RTK coverage brief

Expand HuGR-Lean’s coverage of everyday terminal commands through the existing `hugr-lean on` activation. A user should be able to type a supported command in an ordinary terminal and run the same command with a harness’s built-in shell tool. Both should receive the same compact information after one activation.

## Baseline and donor

| Item | Value |
| --- | --- |
| Lean repository | `gustavomhss/HuGR-Lean` |
| PR base | `delivery/github-ready` |
| Starting source SHA | `7c21fc23bde77449b522320d1d2894c3654290c6` |
| Implementation branch | `codex/lean-rtk-coverage` |
| RTK reference | `rtk-ai/rtk` v1.3.0 at `b3693b49c56ce2bf8d6529600a8a586345a6f226` |

Read the pinned `docker_ps` and `docker_ps_all` functions for use cases and edge cases. RTK asks Docker for a custom `--format`; Lean has to consume the actual default table produced by the user's original command. Write the profile in TypeScript from native captures. For any copied or adapted donor material, record repository, commit, path, license and modifications. Preserve the applicable notices and license text, including in the tarball if it ships. RTK's command filters are Apache-2.0. The RTK engine and proxy are outside this slice. [Pinned RTK code](https://github.com/rtk-ai/rtk/blob/b3693b49c56ce2bf8d6529600a8a586345a6f226/src/cmds/cloud/container.rs#L59) · [Pinned RTK license](https://github.com/rtk-ai/rtk/blob/b3693b49c56ce2bf8d6529600a8a586345a6f226/LICENSE) · [RTK edition terms](https://www.rtk-ai.app/docs/resources/editions/#licence-terms)

## First PR

Support `docker ps`, `docker ps -a` and `docker ps --all`. Docker is the first slice because this command family adds coverage beyond the existing Git status and search profiles, and its native output has a bounded table layout. Other Docker commands, Git expansion, MCP, retrieval and memory are outside this PR.

- Match only the three literal invocations. Validate the full default seven-column table. Keep the header names and every container cell as source spans, including the full displayed command, status, ports, names, blank cells and row order. Replace only the column padding with compact, unambiguous separators. Emit a reduction only when it is smaller. Use UTF-16 for spans and UTF-8 for byte counts.
- Pass through header-only, ambiguous, malformed, incomplete or unrecognized output. Keep producer diagnostics and failures intact. Unsupported argv includes `--format`, `-q`, `--no-trunc`, `--filter`, global Docker options, composite shell commands and redirections. Redirected or machine-oriented output must retain native behavior. Capture decline must preserve execution count, argv, environment, cwd, descriptors, exit status and signals.
- Keep the parser in `src/profiles/docker-ps.ts` and register it in `src/profiles/index.ts`. Use `Profile`, `Reduction` and the existing validation path. The captured shell path in `src/cli/runner.ts` and `src/cli/shell-relay.ts` already uses the profile registry. Check that path before writing capture code. For the interactive path, extend the managed program dispatch in `src/cli/global.ts` and `src/cli/global-run.ts` only as needed. Reuse `runForegroundTerminal` where its admission checks fit. Keep one package and keep profile code free of I/O. Commands run exactly once with the original argv. Any native tool proof uses the existing host launch and environment, without command prefixes or a new harness adapter.
- Add focused profile and global-route tests, native Docker output with version and capture metadata, and a coverage entry. Use a disposable Docker fixture or controlled runner for native evidence. Keep RTK optional and out of runtime dependencies. Keep later candidates in the PR notes with the donor path, Lean overlap, native entry point and what the filter would preserve. Start that inventory with `git log`, `git diff`, other Docker tables, and `kubectl`.

## Acceptance and handoff

1. Prove a real native Docker success with a nonempty table. Cover the running and stopped rows, empty and populated ports, commands containing spaces, and a Unicode case or explicit decline. Record the Docker version, real argv, input/output bytes and the field-equivalence check. Exercise the deployed package in an isolated environment.
2. Prove exact passthrough for an unknown row added to otherwise valid input, truncated output, unsupported flags, and a real nonzero failure with stdout, stderr and status recorded separately. Cover exit/signal and redirected output at the native boundary. Mutation-probe a load-bearing preservation check, observe the test fail, restore the source exactly and rerun it green.
3. On macOS or Linux, activate Lean once in the isolated user environment. Run the same literal command manually in a normal terminal and through the built-in shell tool of a normally started harness such as OpenCode. Record the host/version, visible result, `off` control and `on` result. Use the harness’s existing access, with no new provider subscription. Keep an unavailable native-harness run explicitly pending.
4. Run `npm run structure`, `npm run typecheck`, focused tests and the package smoke. Push the first compiling implementation commit with named files under the repository rules. Open a PR into `delivery/github-ready`. Verify the `ci.yml` workflow at the final PR head. The workflow requires its own ref and `candidate_sha` to point to the same commit. Leave the PR for independent review and lead approval before any merge or release.

Return the PR URL, exact head SHA, CI URL and state, native Docker and host evidence, byte comparison, and any pending acceptance item. Report unverified paths explicitly.
