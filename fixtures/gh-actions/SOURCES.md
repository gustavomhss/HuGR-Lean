# GitHub Actions matrix fixtures

The controlled fixtures in `tests/profile-gh-actions.test.ts` are original MIT test
material, authored for this repository. They use GitHub CLI's documented tab-separated
`gh run view --log` output shape and deliberately include retries, duplicate labels,
UTF-8/BOM, mixed line endings, terminal controls, and unknown boundaries. They are not
copied public logs or evidence of a real native execution. Public captures are kept
outside Git and are recorded with their repository/run/version/hash by the benchmark.

## Native terminal progress grammar

The terminal preamble grammar is independently implemented from these pinned
upstream formatting contracts. No upstream implementation is copied:

- GitHub CLI 2.79.0, commit
  `6b19a854710ff2c81070f109f35434cd20e40115` (MIT):
  [`pkg/cmd/run/view/view.go`](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/view.go),
  [`pkg/iostreams/iostreams.go`](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/iostreams/iostreams.go)
  and `go.mod`. The admitted noninteractive log path uses unlabelled progress
  indicators, `spinner.CharSets[11]`, cyan, with a 120 ms update interval.
- `briandowns/spinner` 1.23.2, commit
  `55430861f77b20de3f456775b00c706519464f36` (Apache-2.0):
  [`spinner.go`](https://github.com/briandowns/spinner/blob/55430861f77b20de3f456775b00c706519464f36/spinner.go),
  [`character_sets.go`](https://github.com/briandowns/spinner/blob/55430861f77b20de3f456775b00c706519464f36/character_sets.go).
  These define cursor hide/show, line erasure, the ordered eight-frame Braille
  cycle, and optional cyan/reset escapes on the qualified POSIX terminal path.

Local tests construct small controlled sequences from the format, preserving the
original prefix in the same UTF-16 source spans and recovery entry. Unsupported
colors, cursor instructions, ordering, warnings or incomplete progress frames
remain native. Real terminal capture hashes and CLI versions belong to the
separate native-process evidence; source inspection alone does not qualify an
actual terminal execution.
