# GraphQL integration fixtures

These are synthetic fixtures from HuGR-Lean's completed W05 GraphQL work. They
contain no private endpoint response or newly captured output. The complete
38-case corpus is retained: 24 admitted cases and 14 refused cases, including
partial data, GraphQL errors, extra extensions and unsupported reference depth.

## Immutable origin

- Repository: `gustavomhss/HuGR-Lean`, MIT; see the [project license](../../LICENSE).
- Numeric semantic candidate: `18420f6eef7b05e0e2dcedb413d806ea015ff90e`.
- Original semantic manifest: `semantic/manifest.json`, SHA-256
  `bbe15b563e9fd099940e669427a347e488fc5727509236f50e9a9149d7d50a3e`.
- Retaining POST candidate: `bca809927f8465e9e9bee9d438072df8ce1299d6`;
  [run 48896529889](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48896529889),
  artifact `16581860201`.
- POST ZIP: 1,033,307 bytes, SHA-256
  `a66bd149ef551475f5362c94d5dbfb3a90878ffcd1f3c707016401f48bd2e9e3`.
- All copied bytes come from that artifact's `semantic/` directory, which
  preserved the earlier numeric artifact under its original candidate identity.

## Retained files and modifications

| Local path | Original path | Modification |
| --- | --- | --- |
| `sources/<index>.json` | `semantic/sources/<index>.bin` | Filename extension only; all 1,395,537 source bytes unchanged. |
| `bodies/<index>.txt` | `semantic/bodies/<index>.txt` | None; all 201,934 expected body bytes unchanged. Files exist only for the 24 admitted cases. |
| `manifest.json` | `semantic/manifest.json` | Only the 38 `sourcePath` extensions change from `.bin` to `.json`. All identities, hashes, decisions and historical oracle/token fields remain unchanged. |
| `query.graphql` | UTF-8 bytes of `semantic/manifest.json` field `query` | Extracted verbatim, without adding a terminal newline. |
| `SOURCES.md` | New integration documentation | Records origin, scope and notices; it is not an execution receipt. |

The local manifest SHA-256 is
`fbc6feda5702e96b7201c25c5964a3d70c8b0b23c0190255024e590936a3a40c`.
The query is exactly 2,053 UTF-8 bytes, SHA-256
`5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663`.
It is the frozen full introspection query with reference depth nine. Equivalent
query text or a new selection is not silently substituted.

`tests/graphql-projection.test.ts` checks every copied source/body hash, reverses
the manifest path relocation to recover its original hash, and compares the
ported projection with every stored decision and body. Historical oracle and
token fields describe the earlier execution; the integration test does not rerun
GraphQL.js, a model, capture, tokenization or a performance study. The fixture
index 0 is `development/tiny-compact`; index 18 is the nested custom-numeric
`holdout/laboratory-compact` witness.

The [integration provenance](../../docs/GRAPHQL-PROVENANCE.md) records the source
port, original qualification and current delivery boundary.

## GraphQL.js notice

The original synthetic schemas, standard introspection descriptions and query
were produced with `graphql@16.11.0`. The retained oracle lock pins the release
at `https://registry.npmjs.org/graphql/-/graphql-16.11.0.tgz`, integrity
`sha512-mS1lbMsxgQj6hge1XZ6p7GPhbrtFwUFYi3wRzXAC/FmYnyXMTvvI3td3rjmQ2u8ewXueaSvRPWaEcgVVOT9Jnw==`.
The following is the unmodified `LICENSE` notice from that package. No GraphQL.js
runtime or implementation is added to the product dependencies by these fixtures.

```text
MIT License

Copyright (c) GraphQL Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
