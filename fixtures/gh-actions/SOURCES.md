# GitHub Actions matrix fixtures

The controlled fixtures in `tests/profile-gh-actions.test.ts` are original MIT test
material, authored for this repository. They use GitHub CLI's documented tab-separated
`gh run view --log` output shape and deliberately include retries, duplicate labels,
UTF-8/BOM, mixed line endings, terminal controls, and unknown boundaries. They are not
copied public logs or evidence of a real native execution. Public captures are kept
outside Git and are recorded with their repository/run/version/hash by the benchmark.
