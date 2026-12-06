# Completed protocol-8 native observation

The fixed synthetic interpretation study completed all 16 planned sessions with
the pinned OpenCode/Nemotron configuration. All 16 native observations qualified;
all input/output usage is known. There was one observed SDK call per session,
zero native retries and zero forced backend cleanups. Provider HTTP request count
remains unknown. These are interpretation replays, not 16 new Kafka producer calls.

The original generated report remains unchanged, including its ungraded semantic
fields. Independent agent grades and the derived decision are recorded separately
under `review/` and in the results document. No observation was discarded or rerun.

## Exact execution identity

- Execution tooling/bundle commit: `8627c9f62308f87fb5d0dc38645896766b84031c`.
- Successful Linux CI: [47611037961, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47611037961).
- Prepared manifest: `9081d7fdcbbd24576509cc0570c80bc4948bf971b968af2d08120a8389a0f646`.
- Original observation report: `84b13bb8c346f749a6d1eede2c6da508044b43e2337c5179e908718b77fd25d3`.
- Original tooling CI ZIP: `ab66a3bcf824469c6c6a664a2c495d6f036da8fe63d5dcb88d9065e6f95161b6`.

## Retention

`observed/observation-evidence.tar.gz` retains 303 original files beneath
`observation-evidence/`: the complete native captures, literal CLI streams,
SSE, exported sessions, SDK spans, process receipts, configuration validation,
original report, console output and exact execution-CI receipts/tooling ZIP.

The inventory covers all 304 original files. The sole exclusion is the
operational `observed/runtime/config/opencode/.gitignore`; every model observation
is retained byte-for-byte. The archive also includes the inventory itself.
Nineteen exact outer copies expose the original manifest, report, blank grading
template and all 16 result rows without requiring archive extraction.

| Retained item | SHA-256 |
| --- | --- |
| Observation archive | `dbf9ad42c55c296d95a11b60516246be2f94812566f681030e3b2e3c2ac5e646` |
| Complete inventory | `9982b5af3b7e0b2fd0a7a6835a3127e9f4ced0310922db8dee1474b3fe9b57f1` |
| Publication index | `84e3ccfa764dd01e5331bd211eb55ddaf11df8e0466ee001fd6639bbb4a77480` |

Root independently compared every original source file, retained archive member
and outer review copy. The workflow pins and verifies the archive, complete
inventory and all outer copies without making provider calls. The prospective
published bytes were checked for the credential pattern before retention; the
private launcher environment was closed and its temporary script removed.

## Inclusive cost

| Condition | Input tokens | Output tokens | Total |
| --- | ---: | ---: | ---: |
| Original JSON | 5,896 | 3,068 | 8,964 |
| Named-record candidate | 5,216 | 2,672 | 7,888 |
| Both conditions | 11,112 | 5,740 | 16,852 |

The observed full-cost reduction is **12.0035698%**, below the fixed 20% gate.
Both no-gain controls remain included, with identical input prompts and their
actual observed output costs. The token result does not establish semantic
correctness; see the independent grades and final decision.
