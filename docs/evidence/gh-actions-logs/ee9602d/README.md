# ee9602d — isolated OpenHands observation

Candidate `ee9602d26c0ec73252b75e9cc944524553937e2f`, tree `52d868a2127fa04ff834bb46275f7c7f15895b39`. [Run 47893491710/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47893491710/attempts/1), job 146889708591. Overall **FAILURE**. This commit adds only the isolated workflow to 661540a; model, prompt, product and strict grading remain unchanged. 34 focused diagnostics/proof tests passed, no failures or skips. One native model observation, no retry.

OpenHands 1.16.0 / SDK 1.21.0, Linux tmux native TerminalTool, model `nvidia/nemotron-3.5-super-vl:free` through OpenRouter. Inference process exited zero in 21,889 ms. One exact terminal command, one finish action, two successful completions and no agent error events.

- 5,079,440 original bytes recovered exactly, digest `5534df1c5a97959d0042a93281afcdce82c2dec7a536e3212657521208d34f46`.
- 8,703-byte compact first view, 116 lines, digest `b39e2362010e1bb0cfad85d2714fa0cb374289c2ed2759b7a9f288cf132def71`.
- Independent source oracle verified six jobs and the two common commands. Pipe and redirection controls matched.
- The strict model answer rejected at `model_answer`: "model did not reproduce the fresh observed receipt and digest". The bounded diagnostic identified the receipt as a 60-character string, `recallCommandOnlyMatch=true`, `exactMatch=false`; the 64-character digest matched exactly. The model reproduced the recall command rather than the required identifier. It did not reach the source-result equality gate, so the new result-field diagnostic was not exercised by this live rejection. The earlier unknown source-result mismatch remains unexplained.
- Final distribution and native host integrity qualification was not reached; earlier positive observations remain separate. No complete compact harness qualification claimed for this run.

[Artifact 16092048697](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47893491710/artifacts/16092048697), 8,235 bytes, three members, SHA-256 `7d49f84fab54518ad52e008033e20864932afa7f946ba6e0a47fc8961558ba9c`. Downloaded ZIP size and digest verified. The exact `openhands-native-receipt.json` member SHA-256 is `5d0d9aa61a1033cd04856bbbd633a33d2254718cc8ec1e8cb03b30061a2900d8`. No raw answer, trace, credential or full original log is included. Package size 294,631, reported SHA-256 `9acad7fd76a64f84ba0e6987798d8e1f83efb9faf282f5bcae2158670dcf6af2`, same as the 661540a installed observation.

The evidence distinguishes deterministic compact delivery/recovery from the model's exact-copy task. Do not reclassify the rejected answer or infer a model reliability rate from a single trial. Do not rerun merely to obtain a green result.
