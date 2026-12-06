# OpenRouter setup metadata

These are read-only setup checks for the separately authorized OpenRouter arm.
No model inference or corpus trial occurred in these checks.

- `quota.json` retains only the HTTP status and free-request counter from the
  authenticated official `/api/v1/key` response. It omits the credential and
  unrelated account fields. The observed allowance was used 0 / limit 1000 /
  remaining 1000; this does not establish monetary balance or payment history.
- `native-model-anonymous.json` is the first native metadata command receipt.
  Without an OpenRouter environment credential, `models openrouter --verbose`
  exited 1 with `Provider not found: openrouter`. This was a read-only metadata
  lookup, not a rejected inference request.
- `native-model-authenticated.json` is the same native metadata lookup with the
  authorized environment credential. It exited 0 and yielded exactly one entry
  for the selected model. The full listing was processed in memory; only its
  digest/size and the selected public model entry were retained.

The selected entry is frozen in
[`client-model-openrouter.json`](../../../../../docs/plans/observed-output/client-model-openrouter.json),
SHA-256 `33be6b48479c02517db8a11e317f7a5d6e2e83662020c53e07fb0b3c5af3a228`.
The selected public catalog/endpoint snapshot is
[`client-openrouter-public.json`](../../../../../docs/plans/observed-output/client-openrouter-public.json).
[`manifest.json`](manifest.json) indexes these three setup receipts.

Native commands used the unmodified OpenCode 1.18.17 Linux binary and ordinary
builtin provider. The key was read with terminal echo disabled and inherited in
the process environment. It was absent from command arguments and saved configs.
These records prove metadata recognition and reported request allowance; they do
not establish inference availability, model quality or savings.
