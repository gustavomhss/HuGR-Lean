# Apêndice: todas as coortes, sem substituição de resultados

Resultados completos de cada modelo/configuração. O seletor congelado indica quais casos são primários; todos os demais permanecem como evidência anterior. Não se combinam pares entre seções.

## nemotron

Modelo `nvidia/nemotron-3-ultra-550b-a55b:free`, provedor `Nvidia`, configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`.

### Resultados desta coorte

Cada linha é um cenário congelado, com até três pares. N = original; L = Lean. As colunas entrada/saída/total somam todas as chamadas tentadas com uso conhecido, inclusive recuperação e novas tentativas. `+ ?` indica consumo desconhecido; `†` indica que há slots não executados. `—` indica ausência de execução, não custo zero.

G1 separa resposta correta, resposta errada, pedido de recall e resposta indisponível. Um pedido de recall não é pontuado como resposta errada. A coluna de acertos compara a primeira resposta textual com a conclusão, N e L separadamente, com denominadores de observações avaliáveis. C/R/T = chamadas / pedidos de recuperação (incluídos os recusados) / novas tentativas. A variação do total é mediana [mínimo; máximo] dos pares válidos; cada caso mantém os três pares no JSON.

Cada linha usa uma única coorte de modelo e configuração. Resultados do mesmo caso em outra coorte permanecem no apêndice; não completam as três repetições desta linha.

Os campos `elapsedSeconds` preservados no JSON incluem esperas do harness, limitação de taxa e agendamento da API. Esses tempos não medem aceleração do produto em uma sessão nativa.

| Caso | Coorte | Tarefas tentadas/válidas (N; L) | G1 correta/errada/recall/? (N; L) | 1ª resposta textual→final (N; L) | Entrada N→L | Saída N→L | Total N→L | C/R/T (N; L) | Pares válidos | Δ total mediana [mín; máx] | Disposição; qualidade / economia | Prova |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- |
| `structured-json` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 216 † → 205 † | 41 † → 41 † | 257 † → 246 † | 1/0/0; 1/0/0 | 1/3 | -4,28% [-4,28; -4,28] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-table` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 227 † → 196 † | 52 † → 52 † | 279 † → 248 † | 1/0/0; 1/0/0 | 1/3 | -11,11% [-11,11; -11,11] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-progress` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 340 † → 269 † | 51 † → 51 † | 391 † → 320 † | 1/0/0; 1/0/0 | 1/3 | -18,16% [-18,16; -18,16] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-processes` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 216 † → 185 † | 24 † → 24 † | 240 † → 209 † | 1/0/0; 1/0/0 | 1/3 | -12,92% [-12,92; -12,92] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-files` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 240 † → 215 † | 38 † → 38 † | 278 † → 253 † | 1/0/0; 1/0/0 | 1/3 | -8,99% [-8,99; -8,99] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-windows` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 231 † → 210 † | 47 † → 47 † | 278 † → 257 † | 1/0/0; 1/0/0 | 1/3 | -7,55% [-7,55; -7,55] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-events` | nemotron | 1/1; 1/1 | 1/0/0/0; 0/1/0/0 | 1/1 → 1/1; 0/1 → 0/1 | 459 † → 1.281 † | 87 † → 216 † | 546 † → 1.497 † | 1/0/0; 3/0/2 | 1/3 | 174,18% [174,18; 174,18] | FAIL_QUALIDADE; FAIL / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `structured-accessibility` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 1.194 † → 946 † | 136 † → 136 † | 1.330 † → 1.082 † | 2/0/0; 2/0/0 | 2/3 | -18,65% [-18,65; -18,65] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) · [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `structured-accessibility-properties` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 1.160 † → 802 † | 66 † → 66 † | 1.226 † → 868 † | 2/0/0; 2/0/0 | 2/3 | -29,20% [-29,20; -29,20] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) · [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `structured-accessibility-scope` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 1.194 † → 1.096 † | 136 † → 136 † | 1.330 † → 1.232 † | 2/0/0; 2/0/0 | 2/3 | -7,37% [-7,37; -7,37] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) · [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-cli-ps` | nemotron | 1/0; 0/0 | 0/0/0/1; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | 0 + ? → — | 0 + ? → — | 0 + ? → — | 1/0/0; 0/0/0 | 0/3 | — | BLOQUEADO; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173) |
| `auto-cli-ls` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 600 † → 614 † | 72 † → 72 † | 672 † → 686 † | 2/0/0; 2/0/0 | 2/3 | 2,08% [2,08; 2,08] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-cli-ffmpeg` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 678 † → 482 † | 118 † → 118 † | 796 † → 600 † | 2/0/0; 2/0/0 | 2/3 | -24,62% [-24,62; -24,62] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-files-glob` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 388 † → 338 † | 148 † → 148 † | 536 † → 486 † | 2/0/0; 2/0/0 | 2/3 | -9,33% [-9,33; -9,33] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-files-directory` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 364 † → 352 † | 92 † → 92 † | 456 † → 444 † | 2/0/0; 2/0/0 | 2/3 | -2,63% [-2,63; -2,63] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-files-grep` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 708 † → 512 † | 452 † → 452 † | 1.160 † → 964 † | 2/0/0; 2/0/0 | 2/3 | -16,90% [-16,90; -16,90] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-snapshot-playwright-before` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 742 † → 690 † | 68 † → 68 † | 810 † → 758 † | 2/0/0; 2/0/0 | 2/3 | -6,42% [-6,42; -6,42] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-snapshot-devtools-before` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 700 † → 676 † | 62 † → 62 † | 762 † → 738 † | 2/0/0; 2/0/0 | 2/3 | -3,15% [-3,15; -3,15] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-snapshot-playwright-modal` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 840 † → 766 † | 66 † → 66 † | 906 † → 832 † | 2/0/0; 2/0/0 | 2/3 | -8,17% [-8,17; -8,17] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-snapshot-devtools-modal` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 472 † → 460 † | 66 † → 66 † | 538 † → 526 † | 2/0/0; 2/0/0 | 2/3 | -2,23% [-2,23; -2,23] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-cdp-modal` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 7.082 † → 6.468 † | 144 † → 118 † | 7.226 † → 6.586 † | 2/0/0; 2/0/0 | 2/3 | -8,86% [-9,18; -8,53] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-json-playwright-dom` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 618 † → 524 † | 168 † → 132 † | 786 † → 656 † | 2/0/0; 2/0/0 | 2/3 | -16,54% [-16,54; -16,54] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-json-mcp-json` | nemotron | 2/2; 2/2 | 2/0/0/0; 2/0/0/0 | 2/2 → 2/2; 2/2 → 2/2 | 590 † → 492 † | 136 † → 136 † | 726 † → 628 † | 2/0/0; 2/0/0 | 2/3 | -13,50% [-13,50; -13,50] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `auto-json-mcp-ndjson` | nemotron | 1/0; 1/1 | 0/0/0/1; 1/0/0/0 | 0/0 → 0/0; 1/1 → 1/1 | 0 + ? → 245 † | 0 + ? → 68 † | 0 + ? → 313 † | 1/0/0; 1/0/0 | 0/3 | — | BLOQUEADO; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-cargo-test` | nemotron | 2/1; 2/2 | 0/1/0/1; 0/2/0/0 | 0/1 → 0/1; 0/2 → 0/2 | 3.537 + ? → 3.774 † | 252 + ? → 510 † | 3.789 + ? → 4.284 † | 4/0/2; 6/0/4 | 1/3 | -43,31% [-43,31; -43,31] | BLOQUEADO; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-cargo-build` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 511 † → 341 † | 115 † → 115 † | 626 † → 456 † | 1/0/0; 1/0/0 | 1/3 | -27,16% [-27,16; -27,16] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-cargo-check` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 479 † → 311 † | 115 † → 115 † | 594 † → 426 † | 1/0/0; 1/0/0 | 1/3 | -28,28% [-28,28; -28,28] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-pytest` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 2.655 † → 2.103 † | 447 † → 447 † | 3.102 † → 2.550 † | 3/0/2; 3/0/2 | 1/3 | -17,79% [-17,79; -17,79] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-go-test-verbose` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 3.681 † → 1.773 † | 459 † → 498 † | 4.140 † → 2.271 † | 3/0/2; 3/0/2 | 1/3 | -45,14% [-45,14; -45,14] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-git-status` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 325 † → 256 † | 113 † → 113 † | 438 † → 369 † | 1/0/0; 1/0/0 | 1/3 | -15,75% [-15,75; -15,75] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-rg` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.032 † → 996 † | 267 † → 267 † | 1.299 † → 1.263 † | 3/0/2; 3/0/2 | 1/3 | -2,77% [-2,77; -2,77] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-node-test` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 1.696 † → 515 † | 156 † → 156 † | 1.852 † → 671 † | 1/0/0; 1/0/0 | 1/3 | -63,77% [-63,77; -63,77] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-biome` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 2.943 † → 2.373 † | 345 † → 345 † | 3.288 † → 2.718 † | 3/0/2; 3/0/2 | 1/3 | -17,34% [-17,34; -17,34] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-cargo-clippy` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 996 † → 935 † | 170 † → 170 † | 1.166 † → 1.105 † | 1/0/0; 1/0/0 | 1/3 | -5,23% [-5,23; -5,23] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-docker-ps` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.920 † → 1.926 † | 396 † → 396 † | 2.316 † → 2.322 † | 3/0/2; 3/0/2 | 1/3 | 0,26% [0,26; 0,26] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-eslint` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 2.223 † → 2.223 † | 873 † → 873 † | 3.096 † → 3.096 † | 3/0/2; 3/0/2 | 1/3 | 0,00% [0,00; 0,00] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-go-mod` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 220 † → 186 † | 92 † → 92 † | 312 † → 278 † | 1/0/0; 1/0/0 | 1/3 | -10,90% [-10,90; -10,90] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-go-test-json` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 9.807 † → 7.875 † | 591 † → 579 † | 10.398 † → 8.454 † | 3/0/2; 3/0/2 | 1/3 | -18,70% [-18,70; -18,70] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-pnpm-install` | nemotron | 1/1; 1/1 | 0/1/0/0; 1/0/0/0 | 0/1 → 0/1; 1/1 → 1/1 | 1.548 † → 299 † | 390 † → 103 † | 1.938 † → 402 † | 3/0/2; 1/0/0 | 1/3 | -79,26% [-79,26; -79,26] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-pylint` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 761 † → 602 † | 103 † → 103 † | 864 † → 705 † | 1/0/0; 1/0/0 | 1/3 | -18,40% [-18,40; -18,40] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-pyright` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 879 † → 700 † | 137 † → 137 † | 1.016 † → 837 † | 1/0/0; 1/0/0 | 1/3 | -17,62% [-17,62; -17,62] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-ruff` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 2.184 † → 1.830 † | 321 † → 321 † | 2.505 † → 2.151 † | 3/0/2; 3/0/2 | 1/3 | -14,13% [-14,13; -14,13] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-tsc` | nemotron | 1/1; 1/1 | 0/1/0/0; 1/0/0/0 | 0/1 → 0/1; 1/1 → 1/1 | 1.650 † → 412 † | 210 † → 66 † | 1.860 † → 478 † | 3/0/2; 1/0/0 | 1/3 | -74,30% [-74,30; -74,30] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-turbo` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 881 † → 786 † | 170 † → 170 † | 1.051 † → 956 † | 1/0/0; 1/0/0 | 1/3 | -9,04% [-9,04; -9,04] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-docker-ps-running` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.644 † → 1.647 † | 414 † → 414 † | 2.058 † → 2.061 † | 3/0/2; 3/0/2 | 1/3 | 0,15% [0,15; 0,15] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `profile-turbo-direct` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 881 † → 713 † | 170 † → 170 † | 1.051 † → 883 † | 1/0/0; 1/0/0 | 1/3 | -15,98% [-15,98; -15,98] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `gh-log-named` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/0/1/0 | 0/1 → 0/1; 1/1 → 1/1 | 22.035 † → 9.908 † | 291 † → 155 † | 22.326 † → 10.063 † | 3/0/2; 2/1/0 | 1/3 | -54,93% [-54,93; -54,93] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `gh-log-unknown` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/0/1/0 | 0/1 → 0/1; 1/1 → 1/1 | 22.416 † → 10.078 † | 294 † → 158 † | 22.710 † → 10.236 † | 3/0/2; 2/1/0 | 1/3 | -54,93% [-54,93; -54,93] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `gh-log-failed-unknown` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/0/1/0 | 0/1 → 0/1; 1/1 → 1/1 | 9.063 † → 4.555 † | 252 † → 140 † | 9.315 † → 4.695 † | 3/0/2; 2/1/0 | 1/3 | -49,60% [-49,60; -49,60] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `summarize-shell-recall` | nemotron | 1/1; 1/1 | 1/0/0/0; 0/0/1/0 | 1/1 → 1/1; 1/1 → 1/1 | 5.508 † → 7.476 † | 43 † → 96 † | 5.551 † → 7.572 † | 1/0/0; 2/1/0 | 1/3 | 36,41% [36,41; 36,41] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `summarize-read-recall` | nemotron | 1/1; 1/1 | 1/0/0/0; 0/0/1/0 | 1/1 → 1/1; 1/1 → 1/1 | 5.689 † → 7.106 † | 56 † → 123 † | 5.745 † → 7.229 † | 1/0/0; 2/1/0 | 1/3 | 25,83% [25,83; 25,83] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `summarize-webfetch-recall` | nemotron | 1/1; 1/1 | 1/0/0/0; 0/0/1/0 | 1/1 → 1/1; 1/1 → 1/1 | 6.117 † → 9.788 † | 51 † → 100 † | 6.168 † → 9.888 † | 1/0/0; 2/1/0 | 1/3 | 60,31% [60,31; 60,31] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-curl-json-lexemes` | nemotron | 1/1; 1/1 | 1/0/0/0; 0/1/0/0 | 1/1 → 1/1; 0/1 → 0/1 | 2.083 † → 2.361 † | 115 † → 363 † | 2.198 † → 2.724 † | 1/0/0; 3/0/2 | 1/3 | 23,93% [23,93; 23,93] | FAIL_QUALIDADE; FAIL / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-bun-install` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.236 † → 1.224 † | 117 † → 117 † | 1.353 † → 1.341 † | 3/0/2; 3/0/2 | 1/3 | -0,89% [-0,89; -0,89] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-bun-build` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 237 † → 225 † | 39 † → 39 † | 276 † → 264 † | 1/0/0; 1/0/0 | 1/3 | -4,35% [-4,35; -4,35] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-bun-test` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 926 † → 886 † | 70 † → 70 † | 996 † → 956 † | 1/0/0; 1/0/0 | 1/3 | -4,02% [-4,02; -4,02] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-tsgo-warm` | nemotron | 1/1; 1/1 | 1/0/0/0; 1/0/0/0 | 1/1 → 1/1; 1/1 → 1/1 | 329 † → 289 † | 137 † → 93 † | 466 † → 382 † | 1/0/0; 1/0/0 | 1/3 | -18,03% [-18,03; -18,03] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-vite-build` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.176 † → 1.173 † | 171 † → 171 † | 1.347 † → 1.344 † | 3/0/2; 3/0/2 | 1/3 | -0,22% [-0,22; -0,22] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-vitest-run` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.767 † → 1.758 † | 255 † → 255 † | 2.022 † → 2.013 † | 3/0/2; 3/0/2 | 1/3 | -0,45% [-0,45; -0,45] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-npm-run` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.194 † → 1.158 † | 177 † → 177 † | 1.371 † → 1.335 † | 3/0/2; 3/0/2 | 1/3 | -2,63% [-2,63; -2,63] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-pnpm-run` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.134 † → 1.098 † | 177 † → 177 † | 1.311 † → 1.275 † | 3/0/2; 3/0/2 | 1/3 | -2,75% [-2,75; -2,75] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |
| `native-yarn-run` | nemotron | 1/1; 1/1 | 0/1/0/0; 0/1/0/0 | 0/1 → 0/1; 0/1 → 0/1 | 1.206 † → 1.170 † | 177 † → 177 † | 1.383 † → 1.347 † | 3/0/2; 3/0/2 | 1/3 | -2,60% [-2,60; -2,60] | PARCIAL; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094) |

## Entrada menor e total maior

| Caso / repetição / coorte | Primeira entrada N→L | Entrada acumulada N→L | Total N→L | Qualidade N/L | Interpretação |
| --- | ---: | ---: | ---: | --- | --- |
| `structured-events` r1 (nemotron) | 459→306 | 459→1.281 | 546→1.497 (174,18%) | True/False | Somente a primeira entrada é menor |
| `summarize-shell-recall` r1 (nemotron) | 5.508→1.175 | 5.508→7.476 | 5.551→7.572 (36,41%) | True/True | Somente a primeira entrada é menor |
| `summarize-read-recall` r1 (nemotron) | 5.689→2.213 | 5.689→7.106 | 5.745→7.229 (25,83%) | True/True | Somente a primeira entrada é menor |
| `summarize-webfetch-recall` r1 (nemotron) | 6.117→2.024 | 6.117→9.788 | 6.168→9.888 (60,31%) | True/True | Somente a primeira entrada é menor |
| `native-curl-json-lexemes` r1 (nemotron) | 2.083→617 | 2.083→2.361 | 2.198→2.724 (23,93%) | True/False | Somente a primeira entrada é menor |

## Prova primária por caso

### structured-json

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-table

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-table/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-progress

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-progress/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-processes

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-processes/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-files

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-files/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-windows

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-windows/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-events

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **FAIL_QUALIDADE**. Qualidade: FAIL; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-events/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-accessibility/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).
- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/structured-accessibility/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility-properties

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-accessibility-properties/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).
- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/structured-accessibility-properties/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility-scope

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/structured-accessibility-scope/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).
- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/structured-accessibility-scope/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-cli-ps

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **BLOQUEADO**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173), SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`. Membros: `execution/tasks/auto-cli-ps/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. The complete native capture is 65,643 bytes, intentionally retained without sampling or clipping.

### auto-cli-ls

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-cli-ls/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Published lexical fixture previously showed fewer bytes but more local o200k_base tokens.

### auto-cli-ffmpeg

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-cli-ffmpeg/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Intermediate progress removal is part of the declared contract; this task asks about the final state only.

### auto-files-glob

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-files-glob/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-files-directory

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-files-directory/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-files-grep

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-files-grep/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-playwright-before

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-snapshot-playwright-before/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-devtools-before

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-snapshot-devtools-before/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-playwright-modal

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-snapshot-playwright-modal/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-devtools-modal

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-snapshot-devtools-modal/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-cdp-modal

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-cdp-modal/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-json-playwright-dom

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-json-playwright-dom/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-json-mcp-json

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-json-mcp-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Generic lexical JSON/NDJSON, not native curl references or Kubernetes v2 encoding.

### auto-json-mcp-ndjson

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **BLOQUEADO**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/auto-json-mcp-ndjson/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Generic lexical JSON/NDJSON, not native curl references or Kubernetes v2 encoding.

### profile-cargo-test

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **BLOQUEADO**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-cargo-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-build

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-cargo-build/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-check

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-cargo-check/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pytest

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-pytest/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-go-test-verbose

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-go-test-verbose/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-git-status

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-git-status/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of a pinned third-party fixture; not a new native capture. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-rg

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-rg/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of a pinned third-party fixture; not a new native capture. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-node-test

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-node-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-biome

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-biome/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-clippy

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-cargo-clippy/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-docker-ps

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-docker-ps/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. ps -a and --all original/compact fixture hashes coincide; plain ps selects a different row set and is a separate case.

### profile-eslint

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-eslint/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. Only two UTF-8 bytes are removed here; a meaningful task-token saving is not assumed.

### profile-go-mod

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-go-mod/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-go-test-json

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-go-test-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pnpm-install

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-pnpm-install/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pylint

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-pylint/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pyright

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-pyright/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-ruff

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-ruff/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-tsc

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-tsc/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-turbo

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-turbo/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-docker-ps-running

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-docker-ps-running/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay; no native Docker execution in this campaign. Does not prove all containers are running; only the displayed table has two running rows.

### profile-turbo-direct

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/profile-turbo-direct/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. This is the direct profile source-span contract. The core/CLI warning-index representation is the separate profile-turbo case.

### gh-log-named

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/gh-log-named/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### gh-log-unknown

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/gh-log-unknown/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### gh-log-failed-unknown

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/gh-log-failed-unknown/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-shell-recall

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/summarize-shell-recall/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-read-recall

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/summarize-read-recall/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-webfetch-recall

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/summarize-webfetch-recall/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### native-curl-json-lexemes

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **FAIL_QUALIDADE**. Qualidade: FAIL; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-curl-json-lexemes/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. All source value lexemes remain inline through definitions/rows; the published curl renderer supplies no RawStore recovery footer and no curl-specific public CLI decoder. No fabricated recall tool is attached. Insignificant JSON layout whitespace is not byte-recoverable from this rendered view; lexical values, nested structure and order are the tested contract.

### native-bun-install

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-bun-install/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-bun-build

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-bun-build/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-bun-test

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-bun-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-tsgo-warm

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-tsgo-warm/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim.

### native-vite-build

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-vite-build/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Terminal renderer is called directly. Executable identity and project-config admission are not exercised by this case.

### native-vitest-run

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-vitest-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Terminal renderer is called directly. Executable identity and project-config admission are not exercised by this case.

### native-npm-run

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-npm-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-pnpm-run

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-pnpm-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-yarn-run

Coorte `nemotron`; modelo `nvidia/nemotron-3-ultra-550b-a55b:free`; provedor `Nvidia`; configuração `nemotron-nvidia-disabled-reasoning-seeded-v1`. Disposição: **PARCIAL**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact run2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736/artifacts/16558862094), SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858`. Membros: `execution/tasks/native-yarn-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

## muse-rejected

Modelo `meta/muse-ember-1.1:free`, provedor `Meta`, configuração `muse-meta-disabled-reasoning-v1`.

### Resultados desta coorte

Cada linha é um cenário congelado, com até três pares. N = original; L = Lean. As colunas entrada/saída/total somam todas as chamadas tentadas com uso conhecido, inclusive recuperação e novas tentativas. `+ ?` indica consumo desconhecido; `†` indica que há slots não executados. `—` indica ausência de execução, não custo zero.

G1 separa resposta correta, resposta errada, pedido de recall e resposta indisponível. Um pedido de recall não é pontuado como resposta errada. A coluna de acertos compara a primeira resposta textual com a conclusão, N e L separadamente, com denominadores de observações avaliáveis. C/R/T = chamadas / pedidos de recuperação (incluídos os recusados) / novas tentativas. A variação do total é mediana [mínimo; máximo] dos pares válidos; cada caso mantém os três pares no JSON.

Cada linha usa uma única coorte de modelo e configuração. Resultados do mesmo caso em outra coorte permanecem no apêndice; não completam as três repetições desta linha.

Os campos `elapsedSeconds` preservados no JSON incluem esperas do harness, limitação de taxa e agendamento da API. Esses tempos não medem aceleração do produto em uma sessão nativa.

| Caso | Coorte | Tarefas tentadas/válidas (N; L) | G1 correta/errada/recall/? (N; L) | 1ª resposta textual→final (N; L) | Entrada N→L | Saída N→L | Total N→L | C/R/T (N; L) | Pares válidos | Δ total mediana [mín; máx] | Disposição; qualidade / economia | Prova |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- |
| `structured-json` | muse-rejected | 1/0; 0/0 | 0/0/0/1; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | 0 + ? → — | 0 + ? → — | 0 + ? → — | 1/0/0; 0/0/0 | 0/3 | — | BLOQUEADO; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | [muse-rejected](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48853519332/artifacts/16557534177) |
| `structured-table` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-progress` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-processes` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-files` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-windows` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-accessibility` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-accessibility-properties` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `structured-accessibility-scope` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-cli-ps` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-cli-ls` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-cli-ffmpeg` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-files-glob` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-files-directory` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-files-grep` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-snapshot-playwright-before` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-snapshot-devtools-before` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-snapshot-playwright-modal` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-snapshot-devtools-modal` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-cdp-modal` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-json-playwright-dom` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-json-mcp-json` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `auto-json-mcp-ndjson` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-cargo-test` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-cargo-build` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-cargo-check` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-pytest` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-go-test-verbose` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-git-status` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-rg` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-node-test` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-biome` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-cargo-clippy` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-docker-ps` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-eslint` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-go-mod` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-go-test-json` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-pnpm-install` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-pylint` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-pyright` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-ruff` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-tsc` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-turbo` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-docker-ps-running` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `profile-turbo-direct` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `gh-log-named` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `gh-log-unknown` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `gh-log-failed-unknown` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `summarize-shell-recall` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `summarize-read-recall` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `summarize-webfetch-recall` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-bun-install` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-bun-build` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-bun-test` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-tsgo-warm` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-vite-build` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-vitest-run` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-npm-run` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-pnpm-run` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-yarn-run` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-bun-pipes-test` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |
| `native-eslint-foreground` | muse-rejected | 0/0; 0/0 | 0/0/0/0; 0/0/0/0 | 0/0 → 0/0; 0/0 → 0/0 | — → — | — → — | — → — | 0/0/0; 0/0/0 | 0/3 | — | SEM_PROVA_SUFICIENTE; SEM_PROVA_SUFICIENTE / SEM_PROVA_SUFICIENTE | Sem execução |

## Entrada menor e total maior

| Caso / repetição / coorte | Primeira entrada N→L | Entrada acumulada N→L | Total N→L | Qualidade N/L | Interpretação |
| --- | ---: | ---: | ---: | --- | --- |
| Nenhum par válido observado com essas condições | — | — | — | — | Ausência neste recorte; não é garantia universal |

## Prova primária por caso

### structured-json

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **BLOQUEADO**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

- [Artifact muse-rejected](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48853519332/artifacts/16557534177), SHA-256 `53fa97f24c90c4662be2b034f76453808d266c128b0acd7330fc74c0fea1a141`. Membros: `execution/tasks/structured-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-table

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-progress

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-processes

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-files

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-windows

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility-properties

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility-scope

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-cli-ps

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. The complete native capture is 65,643 bytes, intentionally retained without sampling or clipping.

### auto-cli-ls

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Published lexical fixture previously showed fewer bytes but more local o200k_base tokens.

### auto-cli-ffmpeg

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Intermediate progress removal is part of the declared contract; this task asks about the final state only.

### auto-files-glob

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-files-directory

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-files-grep

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-playwright-before

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-devtools-before

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-playwright-modal

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-devtools-modal

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-cdp-modal

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-json-playwright-dom

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-json-mcp-json

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Generic lexical JSON/NDJSON, not native curl references or Kubernetes v2 encoding.

### auto-json-mcp-ndjson

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Generic lexical JSON/NDJSON, not native curl references or Kubernetes v2 encoding.

### profile-cargo-test

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-build

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-check

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pytest

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-go-test-verbose

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-git-status

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of a pinned third-party fixture; not a new native capture. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-rg

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of a pinned third-party fixture; not a new native capture. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-node-test

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-biome

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-clippy

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-docker-ps

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. ps -a and --all original/compact fixture hashes coincide; plain ps selects a different row set and is a separate case.

### profile-eslint

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. Only two UTF-8 bytes are removed here; a meaningful task-token saving is not assumed.

### profile-go-mod

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-go-test-json

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pnpm-install

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pylint

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pyright

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-ruff

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-tsc

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-turbo

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-docker-ps-running

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay; no native Docker execution in this campaign. Does not prove all containers are running; only the displayed table has two running rows.

### profile-turbo-direct

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. This is the direct profile source-span contract. The core/CLI warning-index representation is the separate profile-turbo case.

### gh-log-named

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### gh-log-unknown

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### gh-log-failed-unknown

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-shell-recall

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-read-recall

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-webfetch-recall

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### native-bun-install

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-bun-build

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-bun-test

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-tsgo-warm

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim.

### native-vite-build

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Terminal renderer is called directly. Executable identity and project-config admission are not exercised by this case.

### native-vitest-run

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Terminal renderer is called directly. Executable identity and project-config admission are not exercised by this case.

### native-npm-run

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-pnpm-run

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-yarn-run

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-bun-pipes-test

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through exact installed 0.8.0. No new producer, terminal, descriptor, process, signal or native host delivery is claimed. Only this frozen question and presentation are qualified; native admission and whole-host economy remain separate. The constant two-stream envelope belongs to this semantic harness, not to an asserted native host payload. The stdout and stderr bytes themselves are exact. Install/build pipe reports and other Bun versions remain outside this single test-case result.

### native-eslint-foreground

Coorte `muse-rejected`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-disabled-reasoning-v1`. Disposição: **SEM_PROVA_SUFICIENTE**. Qualidade: SEM_PROVA_SUFICIENTE; economia: SEM_PROVA_SUFICIENTE.

Sem recibo de execução nesta coorte. Nenhum resultado de outra coorte é usado para preencher a lacuna.

Limite: Fixed-observation semantic replay through exact installed 0.8.0. No new producer, terminal, descriptor, process, signal or native host delivery is claimed. Only this frozen question and presentation are qualified; native admission and whole-host economy remain separate. The foreground renderer accepts this uncolored native report, but no TTY/bin resolution/configuration/admission is executed. Exactly one UTF-8 byte is removed. A token saving is not assumed. Manager-specific frames remain separate.

## muse

Modelo `meta/muse-ember-1.1:free`, provedor `Meta`, configuração `muse-meta-mandatory-reasoning-default-v1`.

### Resultados desta coorte

Cada linha é um cenário congelado, com até três pares. N = original; L = Lean. As colunas entrada/saída/total somam todas as chamadas tentadas com uso conhecido, inclusive recuperação e novas tentativas. `+ ?` indica consumo desconhecido; `†` indica que há slots não executados. `—` indica ausência de execução, não custo zero.

G1 separa resposta correta, resposta errada, pedido de recall e resposta indisponível. Um pedido de recall não é pontuado como resposta errada. A coluna de acertos compara a primeira resposta textual com a conclusão, N e L separadamente, com denominadores de observações avaliáveis. C/R/T = chamadas / pedidos de recuperação (incluídos os recusados) / novas tentativas. A variação do total é mediana [mínimo; máximo] dos pares válidos; cada caso mantém os três pares no JSON.

Cada linha usa uma única coorte de modelo e configuração. Resultados do mesmo caso em outra coorte permanecem no apêndice; não completam as três repetições desta linha.

Os campos `elapsedSeconds` preservados no JSON incluem esperas do harness, limitação de taxa e agendamento da API. Esses tempos não medem aceleração do produto em uma sessão nativa.

| Caso | Coorte | Tarefas tentadas/válidas (N; L) | G1 correta/errada/recall/? (N; L) | 1ª resposta textual→final (N; L) | Entrada N→L | Saída N→L | Total N→L | C/R/T (N; L) | Pares válidos | Δ total mediana [mín; máx] | Disposição; qualidade / economia | Prova |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- | --- | --- |
| `structured-json` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 558 → 525 | 984 → 1.397 | 1.542 → 1.922 | 3/0/0; 3/0/0 | 3/3 | 24,71% [24,51; 24,71] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-table` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 639 → 534 | 1.221 → 1.011 | 1.860 → 1.545 | 3/0/0; 3/0/0 | 3/3 | -16,94% [-16,94; -16,94] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-progress` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 978 → 756 | 1.800 → 1.958 | 2.778 → 2.714 | 3/0/0; 3/0/0 | 3/3 | -2,38% [-2,38; -2,16] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-processes` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 603 → 504 | 1.321 → 2.212 | 1.924 → 2.716 | 3/0/0; 3/0/0 | 3/3 | 41,14% [38,67; 43,77] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-files` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 654 → 573 | 1.589 → 1.316 | 2.243 → 1.889 | 3/0/0; 3/0/0 | 3/3 | -15,41% [-18,15; -13,74] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-windows` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 636 → 570 | 1.183 → 1.772 | 1.819 → 2.342 | 3/0/0; 3/0/0 | 3/3 | 27,66% [27,24; 31,43] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-accessibility` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.701 → 1.314 | 2.942 → 2.992 | 4.643 → 4.306 | 3/0/0; 3/0/0 | 3/3 | -7,20% [-7,88; -6,68] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-accessibility-properties` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.644 → 1.047 | 2.372 → 1.785 | 4.016 → 2.832 | 3/0/0; 3/0/0 | 3/3 | -28,88% [-31,12; -28,43] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `structured-accessibility-scope` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.701 → 1.539 | 2.943 → 3.156 | 4.644 → 4.695 | 3/0/0; 3/0/0 | 3/3 | 1,49% [0,19; 1,62] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-cli-ps` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 55.584 → 49.563 | 1.624 → 1.950 | 57.208 → 51.513 | 3/0/0; 3/0/0 | 3/3 | -9,99% [-10,00; -9,87] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-cli-ls` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 798 → 816 | 1.238 → 2.262 | 2.036 → 3.078 | 3/0/0; 3/0/0 | 3/3 | 52,84% [47,41; 53,43] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-cli-ffmpeg` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 879 → 639 | 2.031 → 1.242 | 2.910 → 1.881 | 3/0/0; 3/0/0 | 3/3 | -35,16% [-35,76; -35,16] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-files-glob` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 519 → 462 | 1.335 → 1.812 | 1.854 → 2.274 | 3/0/0; 3/0/0 | 3/3 | 22,82% [22,01; 23,14] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-files-directory` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 501 → 483 | 1.005 → 1.026 | 1.506 → 1.509 | 3/0/0; 3/0/0 | 3/3 | 0,20% [0,20; 0,20] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-files-grep` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 924 → 696 | 2.259 → 2.206 | 3.183 → 2.902 | 3/0/0; 3/0/0 | 3/3 | -8,87% [-9,04; -8,58] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-snapshot-playwright-before` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.053 → 963 | 1.427 → 1.358 | 2.480 → 2.321 | 3/0/0; 3/0/0 | 3/3 | -6,34% [-8,57; -4,27] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-snapshot-devtools-before` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 972 → 936 | 1.697 → 1.650 | 2.669 → 2.586 | 3/0/0; 3/0/0 | 3/3 | -3,88% [-5,47; 0,11] | INCONCLUSIVO; PASS_DELIMITADO / INCONCLUSIVO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-snapshot-playwright-modal` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.176 → 1.050 | 1.628 → 1.488 | 2.804 → 2.538 | 3/0/0; 3/0/0 | 3/3 | -9,41% [-11,61; -7,40] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-snapshot-devtools-modal` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 651 → 633 | 954 → 1.072 | 1.605 → 1.705 | 3/0/0; 3/0/0 | 3/3 | 4,67% [4,67; 9,35] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-cdp-modal` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 8.982 → 8.466 | 1.329 → 1.595 | 10.311 → 10.061 | 3/0/0; 3/0/0 | 3/3 | -2,47% [-2,47; -2,33] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-json-playwright-dom` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 894 → 744 | 1.587 → 1.301 | 2.481 → 2.045 | 3/0/0; 3/0/0 | 3/3 | -16,67% [-19,86; -16,18] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-json-mcp-json` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 843 → 684 | 3.096 → 4.224 | 3.939 → 4.908 | 3/0/0; 3/0/0 | 3/3 | 24,28% [24,15; 25,38] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `auto-json-mcp-ndjson` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 756 → 690 | 5.490 → 5.754 | 6.246 → 6.444 | 3/0/0; 3/0/0 | 3/3 | 3,41% [2,63; 3,47] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-cargo-test` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.577 → 1.338 | 3.398 → 5.223 | 5.975 → 6.561 | 3/0/0; 3/0/0 | 3/3 | 8,94% [8,78; 11,71] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-cargo-build` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.341 → 930 | 2.011 → 1.794 | 3.352 → 2.724 | 3/0/0; 3/0/0 | 3/3 | -18,79% [-18,97; -18,44] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-cargo-check` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.248 → 843 | 2.525 → 1.986 | 3.773 → 2.829 | 3/0/0; 3/0/0 | 3/3 | -24,94% [-25,65; -24,46] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-pytest` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.695 → 1.335 | 3.613 → 4.135 | 5.308 → 5.470 | 3/0/0; 3/0/0 | 3/3 | 2,94% [2,88; 3,34] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-go-test-verbose` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.706 → 1.023 | 3.020 → 3.294 | 5.726 → 4.317 | 3/0/0; 3/0/0 | 3/3 | -24,66% [-24,67; -24,49] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-git-status` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 939 → 732 | 2.388 → 1.948 | 3.327 → 2.680 | 3/0/0; 3/0/0 | 3/3 | -18,73% [-21,77; -17,77] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-rg` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 573 → 537 | 1.622 → 2.229 | 2.195 → 2.766 | 3/0/0; 3/0/0 | 3/3 | 25,62% [24,18; 28,26] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-node-test` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 4.440 → 1.290 | 3.146 → 2.719 | 7.586 → 4.009 | 3/0/0; 3/0/0 | 3/3 | -47,10% [-47,60; -46,76] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-biome` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.812 → 1.749 | 3.897 → 3.831 | 5.709 → 5.580 | 3/0/0; 3/0/0 | 3/3 | -2,26% [-2,62; -1,89] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-cargo-clippy` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.706 → 2.559 | 2.514 → 4.280 | 5.220 → 6.839 | 3/0/0; 3/0/0 | 3/3 | 31,19% [30,38; 31,47] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-docker-ps` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.125 → 1.116 | 2.450 → 2.494 | 3.575 → 3.610 | 3/0/0; 3/0/0 | 3/3 | 1,43% [-0,08; 1,60] | INCONCLUSIVO; PASS_DELIMITADO / INCONCLUSIVO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-eslint` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.074 → 1.074 | 6.119 → 4.808 | 7.193 → 5.882 | 3/0/0; 3/0/0 | 3/3 | -17,67% [-20,33; -16,69] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-go-mod` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 612 → 519 | 1.715 → 1.426 | 2.327 → 1.945 | 3/0/0; 3/0/0 | 3/3 | -15,92% [-18,69; -14,64] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-go-test-json` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 7.158 → 5.697 | 2.882 → 3.144 | 10.040 → 8.841 | 3/0/0; 3/0/0 | 3/3 | -12,00% [-12,04; -11,79] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-pnpm-install` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 927 → 813 | 2.402 → 2.851 | 3.329 → 3.664 | 3/0/0; 3/0/0 | 3/3 | 9,38% [9,01; 11,83] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-pylint` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.067 → 1.575 | 3.548 → 2.944 | 5.615 → 4.519 | 3/0/0; 3/0/0 | 3/3 | -20,35% [-21,81; -16,40] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-pyright` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.355 → 1.788 | 2.150 → 2.129 | 4.505 → 3.917 | 3/0/0; 3/0/0 | 3/3 | -12,72% [-13,91; -12,53] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-ruff` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.584 → 1.197 | 10.162 → 5.316 | 11.746 → 6.513 | 3/0/0; 3/0/0 | 3/3 | -44,55% [-44,62; -44,48] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-tsc` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.104 → 1.062 | 2.428 → 2.556 | 3.532 → 3.618 | 3/0/0; 3/0/0 | 3/3 | 2,54% [1,52; 3,25] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-turbo` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.427 → 2.106 | 4.831 → 3.626 | 7.258 → 5.732 | 3/0/0; 3/0/0 | 3/3 | -20,98% [-21,19; -20,90] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-docker-ps-running` | muse | 3/3; 3/3 | 0/3/0/0; 0/3/0/0 | 0/3 → 0/3; 0/3 → 0/3 | 11.229 → 10.644 | 7.643 → 7.187 | 18.872 → 17.831 | 9/0/6; 9/0/6 | 3/3 | -5,36% [-6,05; -5,13] | INCONCLUSIVO; INCONCLUSIVO / NAO_QUALIFICADO_POR_QUALIDADE | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `profile-turbo-direct` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.427 → 1.899 | 4.833 → 3.632 | 7.260 → 5.531 | 3/0/0; 3/0/0 | 3/3 | -23,78% [-24,06; -23,61] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `gh-log-named` | muse | 3/3; 3/3 | 3/0/0/0; 0/0/3/0 | 3/3 → 3/3; 3/3 → 3/3 | 18.084 → 30.072 | 5.490 → 5.870 | 23.574 → 35.942 | 3/0/0; 6/3/0 | 3/3 | 52,46% [52,08; 52,86] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `gh-log-unknown` | muse | 3/3; 3/3 | 3/0/0/0; 0/0/3/0 | 3/3 → 3/3; 3/3 → 3/3 | 17.706 → 28.860 | 7.043 → 5.801 | 24.749 → 34.661 | 3/0/0; 6/3/0 | 3/3 | 40,10% [39,92; 40,13] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `gh-log-failed-unknown` | muse | 3/3; 3/3 | 0/0/3/0; 0/0/3/0 | 3/3 → 3/3; 3/3 → 3/3 | 23.811 → 15.816 | 9.101 → 5.258 | 32.912 → 21.074 | 6/3/0; 6/3/0 | 3/3 | -36,10% [-36,11; -35,70] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `summarize-shell-recall` | muse | 3/3; 3/3 | 3/0/0/0; 0/0/3/0 | 3/3 → 3/3; 3/3 → 3/3 | 13.779 → 20.193 | 831 → 1.497 | 14.610 → 21.690 | 3/0/0; 6/3/0 | 3/3 | 48,46% [48,46; 48,46] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `summarize-read-recall` | muse | 3/3; 3/3 | 3/0/0/0; 0/0/3/0 | 3/3 → 3/3; 3/3 → 3/3 | 15.159 → 27.282 | 591 → 1.131 | 15.750 → 28.413 | 3/0/0; 6/3/0 | 3/3 | 80,40% [80,40; 80,40] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `summarize-webfetch-recall` | muse | 3/3; 3/3 | 3/0/0/0; 0/0/3/0 | 3/3 → 3/3; 3/3 → 3/3 | 16.317 → 27.120 | 705 → 1.248 | 17.022 → 28.368 | 3/0/0; 6/3/0 | 3/3 | 66,65% [66,65; 66,65] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-bun-install` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 894 → 894 | 1.994 → 2.813 | 2.888 → 3.707 | 3/0/0; 3/0/0 | 3/3 | 28,45% [27,38; 29,26] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-bun-build` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 639 → 612 | 1.050 → 1.520 | 1.689 → 2.132 | 3/0/0; 3/0/0 | 3/3 | 27,18% [23,45; 28,06] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-bun-test` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 2.520 → 2.400 | 1.654 → 1.781 | 4.174 → 4.181 | 3/0/0; 3/0/0 | 3/3 | 0,51% [-0,57; 0,58] | INCONCLUSIVO; PASS_DELIMITADO / INCONCLUSIVO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-tsgo-warm` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 894 → 798 | 2.101 → 2.169 | 2.995 → 2.967 | 3/0/0; 3/0/0 | 3/3 | -1,10% [-1,10; -0,60] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-vite-build` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 759 → 756 | 5.784 → 3.701 | 6.543 → 4.457 | 3/0/0; 3/0/0 | 3/3 | -32,13% [-32,23; -31,28] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-vitest-run` | muse | 3/3; 3/3 | 0/3/0/0; 3/0/0/0 | 0/3 → 1/3; 3/3 → 3/3 | 31.128 → 1.119 | 26.552 → 11.506 | 57.680 → 12.625 | 9/0/6; 3/0/0 | 3/3 | -78,00% [-78,89; -77,40] | INCONCLUSIVO; INCONCLUSIVO / NAO_QUALIFICADO_POR_QUALIDADE | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-npm-run` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 783 → 756 | 1.460 → 1.421 | 2.243 → 2.177 | 3/0/0; 3/0/0 | 3/3 | -2,91% [-5,96; 0,14] | INCONCLUSIVO; PASS_DELIMITADO / INCONCLUSIVO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-pnpm-run` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 735 → 708 | 2.831 → 2.361 | 3.566 → 3.069 | 3/0/0; 3/0/0 | 3/3 | -13,82% [-14,81; -13,18] | PASS_DELIMITADO; PASS_DELIMITADO / PASS_DELIMITADO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-yarn-run` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 783 → 759 | 1.617 → 1.677 | 2.400 → 2.436 | 3/0/0; 3/0/0 | 3/3 | 0,25% [-0,37; 4,77] | INCONCLUSIVO; PASS_DELIMITADO / INCONCLUSIVO | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-bun-pipes-test` | muse | 3/3; 3/3 | 3/0/0/0; 3/0/0/0 | 3/3 → 3/3; 3/3 → 3/3 | 1.008 → 978 | 2.305 → 2.358 | 3.313 → 3.336 | 3/0/0; 3/0/0 | 3/3 | 0,81% [0,18; 1,09] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |
| `native-eslint-foreground` | muse | 3/3; 3/3 | 3/0/0/0; 0/3/0/0 | 3/3 → 3/3; 0/3 → 3/3 | 1.074 → 14.568 | 5.565 → 17.218 | 6.639 → 31.786 | 3/0/0; 6/0/3 | 3/3 | 344,93% [340,47; 472,12] | FAIL_ECONOMICO; PASS_DELIMITADO / FAIL | [muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189) |

## Entrada menor e total maior

| Caso / repetição / coorte | Primeira entrada N→L | Entrada acumulada N→L | Total N→L | Qualidade N/L | Interpretação |
| --- | ---: | ---: | ---: | --- | --- |
| `structured-json` r1 (muse) | 186→175 | 186→175 | 514→640 (24,51%) | True/True | Entrada acumulada menor |
| `structured-json` r2 (muse) | 186→175 | 186→175 | 514→641 (24,71%) | True/True | Entrada acumulada menor |
| `structured-json` r3 (muse) | 186→175 | 186→175 | 514→641 (24,71%) | True/True | Entrada acumulada menor |
| `structured-processes` r1 (muse) | 201→168 | 201→168 | 649→900 (38,67%) | True/True | Entrada acumulada menor |
| `structured-processes` r2 (muse) | 201→168 | 201→168 | 649→916 (41,14%) | True/True | Entrada acumulada menor |
| `structured-processes` r3 (muse) | 201→168 | 201→168 | 626→900 (43,77%) | True/True | Entrada acumulada menor |
| `structured-windows` r1 (muse) | 212→190 | 212→190 | 595→782 (31,43%) | True/True | Entrada acumulada menor |
| `structured-windows` r2 (muse) | 212→190 | 212→190 | 613→780 (27,24%) | True/True | Entrada acumulada menor |
| `structured-windows` r3 (muse) | 212→190 | 212→190 | 611→780 (27,66%) | True/True | Entrada acumulada menor |
| `structured-accessibility-scope` r1 (muse) | 567→513 | 567→513 | 1.561→1.564 (0,19%) | True/True | Entrada acumulada menor |
| `structured-accessibility-scope` r2 (muse) | 567→513 | 567→513 | 1.541→1.564 (1,49%) | True/True | Entrada acumulada menor |
| `structured-accessibility-scope` r3 (muse) | 567→513 | 567→513 | 1.542→1.567 (1,62%) | True/True | Entrada acumulada menor |
| `auto-files-glob` r1 (muse) | 173→154 | 173→154 | 618→759 (22,82%) | True/True | Entrada acumulada menor |
| `auto-files-glob` r2 (muse) | 173→154 | 173→154 | 618→761 (23,14%) | True/True | Entrada acumulada menor |
| `auto-files-glob` r3 (muse) | 173→154 | 173→154 | 618→754 (22,01%) | True/True | Entrada acumulada menor |
| `auto-files-directory` r1 (muse) | 167→161 | 167→161 | 502→503 (0,20%) | True/True | Entrada acumulada menor |
| `auto-files-directory` r2 (muse) | 167→161 | 167→161 | 502→503 (0,20%) | True/True | Entrada acumulada menor |
| `auto-files-directory` r3 (muse) | 167→161 | 167→161 | 502→503 (0,20%) | True/True | Entrada acumulada menor |
| `auto-snapshot-devtools-before` r1 (muse) | 324→312 | 324→312 | 872→873 (0,11%) | True/True | Entrada acumulada menor |
| `auto-snapshot-devtools-modal` r1 (muse) | 217→211 | 217→211 | 535→560 (4,67%) | True/True | Entrada acumulada menor |
| `auto-snapshot-devtools-modal` r2 (muse) | 217→211 | 217→211 | 535→585 (9,35%) | True/True | Entrada acumulada menor |
| `auto-snapshot-devtools-modal` r3 (muse) | 217→211 | 217→211 | 535→560 (4,67%) | True/True | Entrada acumulada menor |
| `auto-json-mcp-json` r1 (muse) | 281→228 | 281→228 | 1.314→1.633 (24,28%) | True/True | Entrada acumulada menor |
| `auto-json-mcp-json` r2 (muse) | 281→228 | 281→228 | 1.304→1.635 (25,38%) | True/True | Entrada acumulada menor |
| `auto-json-mcp-json` r3 (muse) | 281→228 | 281→228 | 1.321→1.640 (24,15%) | True/True | Entrada acumulada menor |
| `auto-json-mcp-ndjson` r1 (muse) | 252→230 | 252→230 | 2.072→2.144 (3,47%) | True/True | Entrada acumulada menor |
| `auto-json-mcp-ndjson` r2 (muse) | 252→230 | 252→230 | 2.090→2.145 (2,63%) | True/True | Entrada acumulada menor |
| `auto-json-mcp-ndjson` r3 (muse) | 252→230 | 252→230 | 2.084→2.155 (3,41%) | True/True | Entrada acumulada menor |
| `profile-cargo-test` r1 (muse) | 859→446 | 859→446 | 1.990→2.223 (11,71%) | True/True | Entrada acumulada menor |
| `profile-cargo-test` r2 (muse) | 859→446 | 859→446 | 1.991→2.169 (8,94%) | True/True | Entrada acumulada menor |
| `profile-cargo-test` r3 (muse) | 859→446 | 859→446 | 1.994→2.169 (8,78%) | True/True | Entrada acumulada menor |
| `profile-pytest` r1 (muse) | 565→445 | 565→445 | 1.772→1.823 (2,88%) | True/True | Entrada acumulada menor |
| `profile-pytest` r2 (muse) | 565→445 | 565→445 | 1.769→1.821 (2,94%) | True/True | Entrada acumulada menor |
| `profile-pytest` r3 (muse) | 565→445 | 565→445 | 1.767→1.826 (3,34%) | True/True | Entrada acumulada menor |
| `profile-rg` r1 (muse) | 191→179 | 191→179 | 736→914 (24,18%) | True/True | Entrada acumulada menor |
| `profile-rg` r2 (muse) | 191→179 | 191→179 | 730→917 (25,62%) | True/True | Entrada acumulada menor |
| `profile-rg` r3 (muse) | 191→179 | 191→179 | 729→935 (28,26%) | True/True | Entrada acumulada menor |
| `profile-cargo-clippy` r1 (muse) | 902→853 | 902→853 | 1.738→2.285 (31,47%) | True/True | Entrada acumulada menor |
| `profile-cargo-clippy` r2 (muse) | 902→853 | 902→853 | 1.741→2.284 (31,19%) | True/True | Entrada acumulada menor |
| `profile-cargo-clippy` r3 (muse) | 902→853 | 902→853 | 1.741→2.270 (30,38%) | True/True | Entrada acumulada menor |
| `profile-docker-ps` r1 (muse) | 375→372 | 375→372 | 1.191→1.210 (1,60%) | True/True | Entrada acumulada menor |
| `profile-docker-ps` r2 (muse) | 375→372 | 375→372 | 1.191→1.208 (1,43%) | True/True | Entrada acumulada menor |
| `profile-pnpm-install` r1 (muse) | 309→271 | 309→271 | 1.120→1.225 (9,38%) | True/True | Entrada acumulada menor |
| `profile-pnpm-install` r2 (muse) | 309→271 | 309→271 | 1.099→1.229 (11,83%) | True/True | Entrada acumulada menor |
| `profile-pnpm-install` r3 (muse) | 309→271 | 309→271 | 1.110→1.210 (9,01%) | True/True | Entrada acumulada menor |
| `profile-tsc` r1 (muse) | 368→354 | 368→354 | 1.181→1.211 (2,54%) | True/True | Entrada acumulada menor |
| `profile-tsc` r2 (muse) | 368→354 | 368→354 | 1.170→1.208 (3,25%) | True/True | Entrada acumulada menor |
| `profile-tsc` r3 (muse) | 368→354 | 368→354 | 1.181→1.199 (1,52%) | True/True | Entrada acumulada menor |
| `gh-log-named` r1 (muse) | 6.028→1.585 | 6.028→10.024 | 7.851→12.001 (52,86%) | True/True | Somente a primeira entrada é menor |
| `gh-log-named` r2 (muse) | 6.028→1.585 | 6.028→10.024 | 7.856→11.977 (52,46%) | True/True | Somente a primeira entrada é menor |
| `gh-log-named` r3 (muse) | 6.028→1.585 | 6.028→10.024 | 7.867→11.964 (52,08%) | True/True | Somente a primeira entrada é menor |
| `gh-log-unknown` r1 (muse) | 5.902→1.584 | 5.902→9.620 | 8.243→11.551 (40,13%) | True/True | Somente a primeira entrada é menor |
| `gh-log-unknown` r2 (muse) | 5.902→1.584 | 5.902→9.620 | 8.255→11.550 (39,92%) | True/True | Somente a primeira entrada é menor |
| `gh-log-unknown` r3 (muse) | 5.902→1.584 | 5.902→9.620 | 8.251→11.560 (40,10%) | True/True | Somente a primeira entrada é menor |
| `summarize-shell-recall` r1 (muse) | 4.593→1.196 | 4.593→6.731 | 4.870→7.230 (48,46%) | True/True | Somente a primeira entrada é menor |
| `summarize-shell-recall` r2 (muse) | 4.593→1.196 | 4.593→6.731 | 4.870→7.230 (48,46%) | True/True | Somente a primeira entrada é menor |
| `summarize-shell-recall` r3 (muse) | 4.593→1.196 | 4.593→6.731 | 4.870→7.230 (48,46%) | True/True | Somente a primeira entrada é menor |
| `summarize-read-recall` r1 (muse) | 5.053→2.202 | 5.053→9.094 | 5.250→9.471 (80,40%) | True/True | Somente a primeira entrada é menor |
| `summarize-read-recall` r2 (muse) | 5.053→2.202 | 5.053→9.094 | 5.250→9.471 (80,40%) | True/True | Somente a primeira entrada é menor |
| `summarize-read-recall` r3 (muse) | 5.053→2.202 | 5.053→9.094 | 5.250→9.471 (80,40%) | True/True | Somente a primeira entrada é menor |
| `summarize-webfetch-recall` r1 (muse) | 5.439→1.993 | 5.439→9.040 | 5.674→9.456 (66,65%) | True/True | Somente a primeira entrada é menor |
| `summarize-webfetch-recall` r2 (muse) | 5.439→1.993 | 5.439→9.040 | 5.674→9.456 (66,65%) | True/True | Somente a primeira entrada é menor |
| `summarize-webfetch-recall` r3 (muse) | 5.439→1.993 | 5.439→9.040 | 5.674→9.456 (66,65%) | True/True | Somente a primeira entrada é menor |
| `native-bun-build` r1 (muse) | 213→204 | 213→204 | 563→721 (28,06%) | True/True | Entrada acumulada menor |
| `native-bun-build` r2 (muse) | 213→204 | 213→204 | 563→716 (27,18%) | True/True | Entrada acumulada menor |
| `native-bun-build` r3 (muse) | 213→204 | 213→204 | 563→695 (23,45%) | True/True | Entrada acumulada menor |
| `native-bun-test` r2 (muse) | 840→800 | 840→800 | 1.386→1.394 (0,58%) | True/True | Entrada acumulada menor |
| `native-bun-test` r3 (muse) | 840→800 | 840→800 | 1.386→1.393 (0,51%) | True/True | Entrada acumulada menor |
| `native-npm-run` r3 (muse) | 261→252 | 261→252 | 732→733 (0,14%) | True/True | Entrada acumulada menor |
| `native-yarn-run` r1 (muse) | 261→253 | 261→253 | 775→812 (4,77%) | True/True | Entrada acumulada menor |
| `native-yarn-run` r3 (muse) | 261→253 | 261→253 | 810→812 (0,25%) | True/True | Entrada acumulada menor |
| `native-bun-pipes-test` r1 (muse) | 336→326 | 336→326 | 1.104→1.106 (0,18%) | True/True | Entrada acumulada menor |
| `native-bun-pipes-test` r2 (muse) | 336→326 | 336→326 | 1.108→1.117 (0,81%) | True/True | Entrada acumulada menor |
| `native-bun-pipes-test` r3 (muse) | 336→326 | 336→326 | 1.101→1.113 (1,09%) | True/True | Entrada acumulada menor |

## Prova primária por caso

### structured-json

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-table

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-table/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-progress

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-progress/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-processes

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-processes/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-files

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-files/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-windows

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-windows/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-accessibility/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility-properties

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-accessibility-properties/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### structured-accessibility-scope

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/structured-accessibility-scope/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-cli-ps

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-cli-ps/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. The complete native capture is 65,643 bytes, intentionally retained without sampling or clipping.

### auto-cli-ls

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-cli-ls/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Published lexical fixture previously showed fewer bytes but more local o200k_base tokens.

### auto-cli-ffmpeg

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-cli-ffmpeg/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Intermediate progress removal is part of the declared contract; this task asks about the final state only.

### auto-files-glob

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-files-glob/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-files-directory

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-files-directory/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-files-grep

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-files-grep/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-playwright-before

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-snapshot-playwright-before/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-devtools-before

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: PASS_DELIMITADO; economia: INCONCLUSIVO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-snapshot-devtools-before/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-playwright-modal

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-snapshot-playwright-modal/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-snapshot-devtools-modal

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-snapshot-devtools-modal/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-cdp-modal

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-cdp-modal/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-json-playwright-dom

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-json-playwright-dom/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification.

### auto-json-mcp-json

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-json-mcp-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Generic lexical JSON/NDJSON, not native curl references or Kubernetes v2 encoding.

### auto-json-mcp-ndjson

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/auto-json-mcp-ndjson/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic replay of a fixed observation through the published API; no fresh native producer or real OpenCode host qualification. Generic lexical JSON/NDJSON, not native curl references or Kubernetes v2 encoding.

### profile-cargo-test

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-cargo-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-build

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-cargo-build/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-check

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-cargo-check/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pytest

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-pytest/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-go-test-verbose

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-go-test-verbose/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-git-status

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-git-status/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of a pinned third-party fixture; not a new native capture. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-rg

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-rg/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of a pinned third-party fixture; not a new native capture. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-node-test

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-node-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-biome

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-biome/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-cargo-clippy

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-cargo-clippy/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-docker-ps

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: PASS_DELIMITADO; economia: INCONCLUSIVO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-docker-ps/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. ps -a and --all original/compact fixture hashes coincide; plain ps selects a different row set and is a separate case.

### profile-eslint

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-eslint/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. Only two UTF-8 bytes are removed here; a meaningful task-token saving is not assumed.

### profile-go-mod

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-go-mod/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-go-test-json

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-go-test-json/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pnpm-install

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-pnpm-install/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pylint

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-pylint/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-pyright

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-pyright/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-ruff

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-ruff/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-tsc

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-tsc/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-turbo

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-turbo/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry.

### profile-docker-ps-running

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: INCONCLUSIVO; economia: NAO_QUALIFICADO_POR_QUALIDADE.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-docker-ps-running/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay; no native Docker execution in this campaign. Does not prove all containers are running; only the displayed table has two running rows.

### profile-turbo-direct

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/profile-turbo-direct/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay of an archived native capture; no new execution of the original producer. One representative successful/admitted observation; does not prove arbitrary versions, native shell delivery, failures, or all command variants. Counts complete provider usage only if the execution harness retains every model call, recovery and retry. This is the direct profile source-span contract. The core/CLI warning-index representation is the separate profile-turbo case.

### gh-log-named

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/gh-log-named/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### gh-log-unknown

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/gh-log-unknown/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### gh-log-failed-unknown

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/gh-log-failed-unknown/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-shell-recall

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/summarize-shell-recall/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-read-recall

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/summarize-read-recall/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### summarize-webfetch-recall

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/summarize-webfetch-recall/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Semantic task replay through installed published presentation. No new native process/host delivery assertion. Controlled observations; this is a new bounded task, not a fresh external source capture or a repetition of K8s R2.

### native-bun-install

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-bun-install/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-bun-build

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-bun-build/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-bun-test

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: PASS_DELIMITADO; economia: INCONCLUSIVO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-bun-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. This covers the captured terminal presentation only; pipe stdout/stderr topology remains a separate native delivery surface.

### native-tsgo-warm

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-tsgo-warm/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim.

### native-vite-build

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-vite-build/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Terminal renderer is called directly. Executable identity and project-config admission are not exercised by this case.

### native-vitest-run

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: INCONCLUSIVO; economia: NAO_QUALIFICADO_POR_QUALIDADE.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-vitest-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Terminal renderer is called directly. Executable identity and project-config admission are not exercised by this case.

### native-npm-run

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: PASS_DELIMITADO; economia: INCONCLUSIVO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-npm-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-pnpm-run

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **PASS_DELIMITADO**. Qualidade: PASS_DELIMITADO; economia: PASS_DELIMITADO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-pnpm-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-yarn-run

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **INCONCLUSIVO**. Qualidade: PASS_DELIMITADO; economia: INCONCLUSIVO.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-yarn-run/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through the exact installed 0.8.0 compiled renderer. No fresh native producer, terminal relay, activation, descriptor, signal, or harness delivery claim. Metadata fixtures are not installed package-manager producers; their stub files are never executed. The manager and its build do not run. Native admission, real configuration discovery and process-boundary activation remain outside this semantic replay.

### native-bun-pipes-test

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-bun-pipes-test/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through exact installed 0.8.0. No new producer, terminal, descriptor, process, signal or native host delivery is claimed. Only this frozen question and presentation are qualified; native admission and whole-host economy remain separate. The constant two-stream envelope belongs to this semantic harness, not to an asserted native host payload. The stdout and stderr bytes themselves are exact. Install/build pipe reports and other Bun versions remain outside this single test-case result.

### native-eslint-foreground

Coorte `muse`; modelo `meta/muse-ember-1.1:free`; provedor `Meta`; configuração `muse-meta-mandatory-reasoning-default-v1`. Disposição: **FAIL_ECONOMICO**. Qualidade: PASS_DELIMITADO; economia: FAIL.

- [Artifact muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`. Membros: `execution/tasks/native-eslint-foreground/rN-native` e `rN-lean`; a localização de cada chamada e seus hashes estão em [cohort-results.json](cohort-results.json).

Limite: Fixed-observation semantic replay through exact installed 0.8.0. No new producer, terminal, descriptor, process, signal or native host delivery is claimed. Only this frozen question and presentation are qualified; native admission and whole-host economy remain separate. The foreground renderer accepts this uncolored native report, but no TTY/bin resolution/configuration/admission is executed. Exactly one UTF-8 byte is removed. A token saving is not assumed. Manager-specific frames remain separate.
