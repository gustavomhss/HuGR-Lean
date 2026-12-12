# Raw maintenance

Run from the repository root after `npm ci`:
```sh
node --import tsx --test tests/raw*.test.ts tests/plugin.test.ts
npm run typecheck && npm run build
```
1. Reproduce with a disposable dedicated directory, exact text/options, filesystem state, and actual owner/PID evidence; preserve existing records when diagnosing corruption.
2. Add success/refusal controls for serialized bytes, TTL boundary, identifier/link checks, unknown files, and exact Unicode/lone-surrogate recovery as relevant.
   Fault-injection fixtures must resolve temporary-directory aliases before comparing filesystem paths; retain the symlink-parent regression for macOS `/var` and Windows junctions.
   For parent-directory swap faults, close the owner handle before renaming so Windows sharing restrictions do not abort the intended replacement; assert that the swap actually ran.
   The [verified publication tests](../../tests/raw-verified.test.ts) cover disk readback under the same lock, corruption/mismatch before planned eviction, expiry boundaries, combined read/close/cleanup failures and real-process interruption during verification. A mutation that skips the verification block must fail the corrupt-readback witness; restore the ordinary source afterward.
3. Use the real-process crash/reclaimer tests for publication or lock changes. Live, `EPERM`, malformed, or missing owners are ambiguous; age never proves death.
4. Mutation-probe prepublication eviction, masking record-read errors with close failures, or treating `EPERM` as a dead PID; retention/ambiguous-owner regressions must fail. Include read/write/sync/close/link/unlink faults, crash boundaries, count-cap residue and combined operation/cleanup failures. Restore, rerun focused tests and typecheck/build, and inspect the diff.

Windows permission tests do not establish ACL isolation; inspect CI skips and keep POSIX ownership/mode assertions distinct from caller-managed ACLs on all OSes.
File budget: target 400 LOC, allow 600, tolerate 750; above 750 split record handling from locking within this package.
Update [manual](MANUAL.md) and [blast radius](BLAST_RADIUS.md) for format, defaults, retention, or error changes.

Verified publication and its focused tests are ported from MIT-licensed
[`src/raw/index.ts`](https://github.com/gustavomhss/HuGR-Lean/blob/b58276435c2cea31c995ab2c44bc7bffbac0afb3/src/raw/index.ts)
and [`tests/raw-verified.test.ts`](https://github.com/gustavomhss/HuGR-Lean/blob/b58276435c2cea31c995ab2c44bc7bffbac0afb3/tests/raw-verified.test.ts).
Only the publication methods and unchanged focused tests were copied; the delivery serial scan and every other storage method retain their original source.
