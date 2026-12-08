# Codex direct-command boundary: isolated follow-up

The lead asked why an AI model must remember to send an LF to an interactive
shell. The existing empirical smoke tests an intentionally interactive
protocol, not the ordinary one-call command experience. It must not be confused
with the product's expected interface.

## Separate observations

1. **Deterministic interactive product behavior:** preserve existing independent
   Bash/Zsh PTY, native signal, broker, raw store and recovery proofs. The
   passing exact-candidate public run 47950377905 includes 19 installed cases.
   The existing strict Codex interactive transcripts, including their failures,
   remain intact; no pass is inferred from the split.
2. **Deterministic ordinary sandbox path:** exercise the pinned real Codex
   Linux sandbox CLI before and after normal activation with a literal shell
   command. No inference and no extra stdin. Verify exact native argv,
   installed chain and unchanged stdout/stderr/status. This is not unified_exec.
3. **Normal model path:** same official Codex and previously selected model
   route; the model chooses its usual tool options and sends the literal
   command directly. Empty polls of an existing session are allowed, never
   extra input. Verify fresh native rollout, execution identities and subsequent
   response. Report actual truncation and compact markers; do not label that
   observation full answer or compact qualification.

## Product invariant

Current global-run.ts routes gh only when all standard descriptors are a TTY.
The independent foreground admission also requires the actual foreground
process group and excludes a session leader. Existing observed default Codex
sandbox detachment prevents that admission; ordinary captured stdout has no
proven harness-only destination. A generic pipe, redirection, or a shell
string alone is not a safe basis for rewriting stdout. Do not add a Codex
name exception, disable the sandbox, force a PTY, or silently reduce output
to arbitrary downstream consumers.

If the direct path is native, identify a proven host-consumption boundary
before any production interception change. The original product requirements
A1–A6 and previously required empirical gates are unchanged. Any new compact
route must prove actual native tool output, independent same-invocation
recovery, signal/exit preservation, no truncation, subsequent model evidence,
and byte-exact ordinary pipes and redirections. No merge or publication is
authorized by a diagnostic pass alone.
