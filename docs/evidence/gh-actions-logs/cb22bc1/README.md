# Fresh public native-step capture

This probe belongs to candidate `cb22bc15a21b0f52cf47162f4fdf93f35a56f923`,
tree `1e518946af535b0a6ce3323d17c2ae314bd4794c`, in
[CI 47562619536](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47562619536).
The exact-head CI completed successfully: **2,215 tests, zero failures/skips**,
typecheck, build, structure, package smoke, 44 controlled process checks, the
existing 17 real-gh cases, native OpenCode consumption and six restored mutants.
It precedes the complete-Run-script correction. This receipt qualifies the pure
view and exact RawStore round trip at that candidate; installed qualification
belongs to the subsequent candidate and its same-invocation terminal receipt.

The public [SciPy run 47558883126](https://github.com/scipy/scipy/actions/runs/47558883126),
attempt 1, completed at **2026-12-05T19:50:04Z**. Its source head is
`b10959c5dc32c5f3f00d248a43cea2cb47dd71c8`, workflow
`.github/workflows/array_api.yml`, with provenance and license in
[SOURCES.md](../../../../fixtures/gh-actions/SOURCES.md).
The native capture started at **19:58:48.104Z**, **524,104 ms** after completion:

```sh
gh run view 47558883126 -R scipy/scipy --log --attempt 1
```

GitHub CLI **2.79.0** returned native `Test` labels for both matrix jobs.
The independent named-step verifier checked the original failure and a displayed
`Reported step comparison: Test`, in addition to all 31 rendered rows in three
excerpts. Metadata was kept separate and did not supply labels to the product.

| Native evidence | Original location |
| --- | --- |
| `test-strict test-torch test-torch-float32 test-torch-meta test-dask test-mparray`, `Test`: failing `TestNSum::test_special_case[torch]` | L4565; failure excerpt L4565–L4568 |
| `test-jax`, `Test`: `19355 passed, 11483 skipped, 335 xfailed, 2 xpassed` | L7613 |

The JAX evidence is the aggregate result of that reported step. It does not
establish that the torch-specific failing case passed under JAX. The view keeps
job conclusions unknown. The auxiliary job still contains native `UNKNOWN STEP`.

| Measurement | Observed value |
| --- | ---: |
| Original | 1,479,903 bytes; 557,490 `o200k_base` tokens; 7,688 rows |
| Pure view | 6,358 bytes; 2,511 tokens |
| View computation, three attempts | 44.866728 / 33.125535 / 27.571263 ms |
| RawStore save plus readback | 34.955543 ms |
| Native fetch | 2,346.625474 ms |
| Raw permissions | Directory 0700; entry 0600 |

Original and recovered buffers were compared directly and share SHA-256
`34446898e64e33dc1629a29764bc2088c0879e84e814884d6966c5c0d8fc8e5e`.
The pure-view SHA-256 is
`20b3b007b1146db03be00aa3b68327dbe7d6bf056b10558ca16f55c7e63910dd`.

The read-only archive inventory observed **3 job, 26 step and 3 other entries**
in a **268,098-byte** archive, SHA-256
`e94ea27886c74e5a9c696862da948f020bf2012cfc8cf4522e337d7389e60e41`.
This is evidence that this particular fresh download retained per-step entries.
It does not establish a service retention deadline or prove why an older run
lost those entries.

The early bounded artifact is `15951405028`, **34,879 bytes**, SHA-256
`53698dfc64426b237482c5b10046609bfbc0e61f8541052153b71c3fa3696e9b`.
[manifest.json](manifest.json) fingerprints the four retained files copied
byte for byte from that artifact. Complete logs, ZIP contents and recovery
entries remain excluded from the repository and artifacts. The included public
measurement report also records the seven existing cases at this probe candidate.
