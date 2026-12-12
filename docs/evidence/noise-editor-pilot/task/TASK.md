# Repair the JSON-preservation CI failure

The supplied checkout fails its JSON-preservation acceptance checks. Reproduce the failure, fix the production code, and verify the repaired checkout.

Preserve the original data when a proposed presentation is ambiguous. Keep existing behavior working for inputs that do not have that ambiguity. Do not disable the JSON-processing route as a blanket workaround, and do not remove or change the acceptance checks or their helper.

The initial observation contains the actual output and exit status of the failing acceptance command. You can inspect the source, read complete outputs, edit production code and run checks as needed. The acceptance file and helper belong in the checkout's `tests/` directory.

Verify with:

```sh
node --import tsx --test --test-reporter=tap tests/noise-editor-collision.test.ts
npm run typecheck
npm run build
```

Finish by explaining the production change and the verification you actually performed. The independent verifier will rerun the original acceptance, typecheck and build, and will check that the acceptance files were not changed. A statement that the issue is fixed is insufficient without a passing repaired checkout.
