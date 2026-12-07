# OpenHands message-event rejection and protocol clarification

This snapshot records candidate `b8f3e7933079a2f1ca9cae64f272ccd23492ff1b`
on [run 47843182096, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47843182096).
The job **failed** at `native_transcript`: `native final answer is early, altered or incomplete`.
The guard combines several conditions; the retained evidence does not identify
which conjunct failed. It must not be presented as a diagnosis of the previous
AgentErrorEvent or the earlier receipt/digest mismatch.

The bounded receipt records eight events: one SystemPromptEvent, three
MessageEvents, two ActionEvents and two ObservationEvents. There is one terminal
action and one finish action, and zero AgentErrorEvents. Three provider
completions report the expected model. The terminal progress contains one exact
command and one compact observation with a recovery footer. None of those
intermediate observations qualifies the rejected transcript or the model answer.

The followup `1ee7a3862dc12cbd5af451d4923ddf083045919e` changes only the prompt:
request the terminal tool as the first response, then deliver the requested JSON
through one finish call whose message is a string. It clarifies an already
accepted native sequence and supplies no receipt, digest, job label, source row
or expected answer. The command, model and validators remain unchanged; the
entire module AST outside the PROMPT assignment is identical to its parent.
The 37 focused tests passed with no failures or skips, and two independent
reviews approved the bounded change. This historical snapshot does not assert
a result for that subsequent hosted execution.

The three receipt/provenance files are byte-identical to the ZIP members.
The archive size and SHA256 were verified against GitHub artifact metadata.
The manifest covers the retained files and generated provenance; private native
traces, conversations, completions, original logs and credentials are not included.
