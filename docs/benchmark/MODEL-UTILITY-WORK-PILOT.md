# Real repair pilot: frozen protocol

**Collection closed:** [results and limitations](MODEL-UTILITY-WORK-RESULTS.md).
Run `48925411826` executed this protocol at
`ef9ce87b873aaaa90c654058a7d6acea681fd675`. The sections below retain the original
criteria. Inference in this workflow is now disabled; offline checks remain active.

This is the first execution pilot under [the owner's noise-editor direction](../plans/LEAN-NOISE-EDITOR.md). It measures an agent doing a repair with tools. It does not establish general performance, native host activation, or a universal reduction target.

## Work and scope

Use the existing [historical JSON collision task](../evidence/noise-editor-pilot/task/TASK.md), starting at published source `624da70d48e601b9e602790db987ecf7e57284d3`. The acceptance inputs and historical feasibility evidence remain unchanged. The agent can inspect files, search, replace production TypeScript, run acceptance/typecheck/build, inspect its diff and recover captured originals. The deliverable is a source repair and its verification, not a reconstruction quiz or a required answer format.

This is a known, small repair selected before collection, suitable for validating execution and verification. It is not a held-out sample or a noisy-workload benchmark. Zero reduction is a legitimate result. The reference solution is used only for preflight and is never exposed through the agent's project, tools, prompt, or observations.

Three repetitions compare original and Lean presentation, in order original/Lean, Lean/original, original/Lean. Each attempt gets a fresh project and conversation; no patches, answers or tool results cross attempts. Both arms have the same instructions, acceptance, tools, source, model configuration and access to originals. Their later work may differ naturally; this behavior is part of the measurement.

## Presentation and recovery

The observer uses the installed candidate's existing default public explicit API (`tool.execute.after`). This is **not native process interception**. Its installation is outside the agent's workspace because it contains known corrected product code.

Only `read` and actual `bash` check captures pass through that presentation route. Listing, literal search, editing, diff and recall retain normal tool results. Requested source ranges retain original line numbers and truthful coverage. Stdout and stderr remain separate, with actual exit/signal/completeness facts. No stream interleaving is invented. No accepted view is cut again by the harness. Source, diff and original text use actual newlines in model messages.

`raw.directory` is explicitly configured. This also enables the product's existing opt-in raw policy; size, TTL and eviction limits remain unchanged. The harness additionally captures and verifies originals in both arms, in isolated per-attempt stores. Frozen initial records retain their original IDs when copied; new actions create their own records. That common instrumentation is not a universal product retention claim. Complete recovery, lines and literal searches are available whenever useful. Recovery is neither required nor a quality failure; its downstream consumption counts.

Hashes, byte counts, arm labels and reduction flags stay in audit files. Model messages contain useful facts, presented text and recovery identifiers. The presentation component receives no task or expected answer.

## Execution and verification

The project snapshot excludes Git history, later evidence, dependencies and the known repair. Original repository guidance stays intact; equal system instructions clarify that committing/publishing is outside this local repair. Only an exact, unique replacement in an existing `src/**/*.ts` file changes the persistent snapshot.

Each command copies source into a new Linux container with Node 22.17.1, an image pinned by ID, original acceptance/configuration, fixed dependencies and separate stream capture. Inputs are read-only; execution has no network, provider credential or host write access. No edited code runs on the host. Before any model request, CI must reproduce the real five-test failure (two pass, three fail), then prove the historical repair passes those five tests, typecheck and build in the same environment.

After each attempt, independent verification copies the resulting source again and runs the original acceptance/typecheck/build. It checks the acceptance inventory, immutable inputs, allowed changes and unchanged snapshots. Final source, diff, receipts and raw streams are retained. A subsequent blinded source review checks that the repair addresses the defect generally, without hard-coding fixtures, disabling the route or bypassing acceptance. Exact equality with the historical patch is not required.

**Repair correctness, final communication and measurement integrity are separate.** A verified repair with a truncated explanation remains a verified repair with truncated communication. Budget stops still receive source verification. Truncated tool batches are not executed. Infrastructure/provider/observer failures stop collection, retain costs and leave unstarted slots visible. A red project check is an ordinary observation the agent may investigate and fix.

## Model and fixed bounds

Model: `meta/muse-ember-1.1:free`, Meta only, no fallback, zero price caps, temperature zero, 8,192 output tokens per response, provider-default reasoning, no seed. Current official metadata and advertised context/output limits are saved before collection. Initial request and largest source sizes are bytes, not estimated tokens; no exact tokenizer is claimed. History is never silently truncated. A provider context-limit response is an infrastructure/censored outcome, not an incorrect repair.

Per attempt: 24 responses, 80 tool actions, 20 minutes and 400,000 known tokens before admitting another request. Global: 144 requests, 130 minutes and 3,000,000 known tokens. The last admitted response can exceed a token bound; all of its usage still counts. Requests are sequential, spaced at least 3.1 seconds apart, with the pinned 90-second transport timeout and zero client HTTP retries. Checks have their own 120-second execution bound. These are containment limits, not quality targets.

Multiple tool calls in a valid response are accepted in order. Bad arguments and unsuccessful edits return ordinary errors. No automatic final-answer retry, hidden corrective hint, expected patch or oracle feedback is sent. Natural read/edit/check cycles and their costs are included.

## Accounting and interpretation

Recount every request/response/receipt independently. Validate identities, hashes, model/provider, unique generation IDs, zero reported cost and conversation continuity. Sum actual prompt plus completion tokens; reasoning is already inside completion, and cached input is already inside prompt. Unknown usage remains unknown. Include failed, truncated, interrupted, recovery and debugging calls. Keep end-to-end cost and initial presentation size separate.

The integrated `recount.py` rebuilds conversation history, edits, final source, diffs and check results from the retained primary records, then reconciles them with the runner's summaries. It preserves per-attempt agent and verification time, including partial collections. Only the already pinned transport's usage parser is shared; summation and reconciliation are independent. The auditor does not execute edited code and does not replace the blinded review of whether a repair addresses the defect generally.

All six scheduled slots appear, including unstarted slots. Review patches with opaque identifiers before opening their arm/cost mapping. Preserve negative results. Report source verification, final status, tool activity, known/unknown consumption and elapsed time per attempt. This small known task cannot establish a stable economic ranking.

The historical contextual campaign remains closed and immutable: 235 unique generations and 1,005,554 known tokens before this pilot. New consumption is separate and added once. Historical criteria and unfavorable results are not rewritten.

## Reproduction and launch

Implementation: `scripts/model-utility-work/`; workflow: `.github/workflows/model-utility-work.yml`. Source, scripts, task, package, originals, metadata and container identity freeze into `preflight/plan.json` before inference; the runner checks that freeze. Unchanged request/usage functions come from `fc19ab2459ccaf0d40ac6f663a9174f25298563b`; old quiz instructions and grader are not used.

Only the first workflow attempt of a commit marked `[lean-work-pilot-muse]` may collect responses. Re-runs and evidence-only commits cannot repeat consumption. Artifacts retain partial failures and completed work. Legitimate negative quality/economic results are data; integrity or infrastructure failures fail the workflow. Publication remains a draft; no merge or npm release.
