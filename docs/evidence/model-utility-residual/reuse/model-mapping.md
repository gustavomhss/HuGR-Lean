# Reuso da avaliação de modelos por ID atual

**Main:** fc5f8ef87497d207f5458a29c9f3e93afc1b9744. **Data:** 12 de dezembro de 2026. Somente fontes e recibos existentes.

## Quanto já foi feito

**38/40 IDs (95%) já têm avaliação de modelo; os outros dois são controles de identidade.** Nos três registros são **35/37 (94,59%)**. Acrescentando bash/read/webfetch, são 38/40. Entre os 38 IDs transformadores elegíveis, **38/38 já foram avaliados**. Não há ausência de prova nesta fatia que obrigue reiniciar uma campanha. Isso conta trabalho feito, não só PASSs. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json)

| Categoria | IDs | Avaliados por modelo | Controles identidade | Casos #248 | Prova reutilizável |
| --- | ---: | ---: | ---: | ---: | ---: |
| profile | 22 | 20 | 2 | 22 | 22 |
| automatic | 5 | 5 | 0 | 14 | 5 |
| structured | 10 | 10 | 0 | 10 | 10 |
| summarize | 3 | 3 | 0 | 3 | 3 |

Os 49 casos #248 desta fatia pertencem ao conjunto de 64. Os outros 15 são rotas nativas distintas, preservadas no apêndice para cruzamento com a outra auditoria. Os 40 IDs não incluem as novas famílias GraphQL/Deployments/ReplicaSets/Nodes. **Não usar 95% como percentual de todo o produto.**

Com as correções mantidas #250, **38/38** IDs avaliados têm alguma observação delimitada de resposta correta; **37/38** têm qualidade aprovada em todos os casos selecionados mais recentes vinculados. Docker é a exceção: docker-ps tem 3/3 por braço; docker-ps-running é inconclusivo nos dois braços pelo formato exato exigido. **26/38** têm alguma observação econômica positiva; isso coexiste com subcasos negativos e não aprova uma gramática inteira. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json)

Os cinco automáticos contêm ao menos um caso econômico positivo. Os quatro rótulos agregados FAIL_ECONOMICO preservam subcasos com maior total; não apagam a avaliação nem os **14 casos com 3/3 respostas finais corretas por braço**.

## Vínculo com o produto atual

Revisão anterior: oito dos nove arquivos da campanha f176 idênticos à main 82e8; src/raw/index.ts diferente. Comparação não repetida.

put(text) chama publish(...,false); putVerified usa true. Schema/get/find permanecem. DELIVERY documenta put para summaries e putVerified para GraphQL. Diferença de blob não zera prova de mesma apresentação/contrato. [RAW](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/raw/index.ts) [DELIVERY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md)

Read foi restaurado à apresentação publicada/#250, e os três arquivos JSON retornaram à #250 com o guard de colisão. Os quatro experimentos retirados não recebem crédito atual. Snapshot/CDP mantêm seus casos e contratos nominais. [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json)

A mudança condicional na composição default em 25 linhas históricas não invalida as provas diretas filter/filterAutomatic/filterStructured. Ela limita a transferência para outra composição ou host. O presente mapa fornece a ligação documental, sem execução nova.

## Os 40 IDs

| ID atual | Avaliação | Casos #248 | Qualidade mais recente | Economia mais recente por caso | Reuso |
| --- | --- | --- | --- | --- | --- |
| profile/cargo-test | Modelo | profile-cargo-test | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| profile/cargo-build | Modelo | profile-cargo-build | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/cargo-check | Modelo | profile-cargo-check | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/pytest | Modelo | profile-pytest | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| profile/go-test-verbose | Modelo | profile-go-test-verbose | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/jest | Identidade | — | Identidade técnica | Não aplicável | IDENTITY_CONTROL |
| profile/vitest | Identidade | — | Identidade técnica | Não aplicável | IDENTITY_CONTROL |
| profile/git-status | Modelo | profile-git-status | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/rg | Modelo | profile-rg | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| profile/tsc | Modelo | profile-tsc | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| profile/node-test | Modelo | profile-node-test | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/go-test-json | Modelo | profile-go-test-json | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/pnpm-install | Modelo | profile-pnpm-install | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| profile/cargo-clippy | Modelo | profile-cargo-clippy | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| profile/eslint | Modelo | profile-eslint | Correta nos recortes | PASS delimitado | SAME_PRESENTATION_CONTRACT |
| profile/biome | Modelo | profile-biome | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/ruff | Modelo | profile-ruff | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/go-mod | Modelo | profile-go-mod | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/pyright | Modelo | profile-pyright | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/pylint | Modelo | profile-pylint | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| profile/docker-ps | Modelo | profile-docker-ps, profile-docker-ps-running | Correta + inconclusivo | INCONCLUSIVO, NAO_QUALIFICADO_POR_QUALIDADE | SAME_PRESENTATION_CONTRACT |
| profile/turbo | Modelo | profile-turbo, profile-turbo-direct | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| automatic/auto-cli | Modelo | auto-cli-ps, auto-cli-ls, auto-cli-ffmpeg | Correta nos recortes | PASS_DELIMITADO, FAIL | SAME_PRESENTATION_CONTRACT |
| automatic/auto-files | Modelo | auto-files-glob, auto-files-directory, auto-files-grep | Correta nos recortes | FAIL, PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| automatic/auto-snapshot | Modelo | auto-snapshot-playwright-before, auto-snapshot-playwright-modal, auto-snapshot-devtools-before, auto-snapshot-devtools-modal | Correta nos recortes | PASS_DELIMITADO, INCONCLUSIVO, FAIL | SAME_PRESENTATION_CONTRACT |
| automatic/auto-cdp | Modelo | auto-cdp-modal | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| automatic/auto-json | Modelo | auto-json-playwright-dom, auto-json-mcp-json, auto-json-mcp-ndjson | Correta nos recortes | PASS_DELIMITADO, FAIL | SAME_PRESENTATION_CONTRACT |
| structured/json | Modelo | structured-json | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| structured/table | Modelo | structured-table | Correta nos recortes | PASS delimitado | SAME_PRESENTATION_CONTRACT |
| structured/progress | Modelo | structured-progress | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| structured/processes | Modelo | structured-processes | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| structured/files | Modelo | structured-files | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| structured/windows | Modelo | structured-windows | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| structured/events | Modelo | structured-events | Correta nos recortes | PASS delimitado | RETAINED_CORRECTION_250 |
| structured/accessibility | Modelo | structured-accessibility | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| structured/accessibility-properties | Modelo | structured-accessibility-properties | Correta nos recortes | PASS_DELIMITADO | SAME_PRESENTATION_CONTRACT |
| structured/accessibility-scope | Modelo | structured-accessibility-scope | Correta nos recortes | FAIL | SAME_PRESENTATION_CONTRACT |
| summarize/bash | Modelo | summarize-shell-recall | Correta nos recortes | INCONCLUSIVO; novas duplas positivas | REUSE_GENERIC_CASE_KEEP_TAP_SEPARATE |
| summarize/read | Modelo | summarize-read-recall | Correta nos recortes | FAIL econômico | RESTORED_RENDERER_AND_RETAINED_RECALL |
| summarize/webfetch | Modelo | summarize-webfetch-recall | Correta nos recortes | PASS delimitado | STABLE_RENDERER_AND_RETAINED_RECALL |

### Reuso e limites por ID

#### profile/cargo-test

**Fonte:** [src/profiles/cargo-test.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-test.ts). **Linhas históricas:** perfil-cargo-test.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/cargo-build

**Fonte:** [src/profiles/cargo-build.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-build.ts). **Linhas históricas:** perfil-cargo-build.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/cargo-check

**Fonte:** [src/profiles/cargo-build.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-build.ts). **Linhas históricas:** perfil-cargo-check.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/pytest

**Fonte:** [src/profiles/runners.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/runners.ts). **Linhas históricas:** perfil-pytest.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/go-test-verbose

**Fonte:** [src/profiles/go-test-text.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/go-test-text.ts). **Linhas históricas:** perfil-go-test-verbose.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/jest

**Fonte:** [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts). **Linhas históricas:** perfil-jest.

Plaintext é controle de identidade, com corpus/replay instalado. A matriz explicitamente dispensa A/B redundante para reivindicar economia.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/vitest

**Fonte:** [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts). **Linhas históricas:** perfil-vitest.

Plaintext é controle de identidade, com corpus/replay instalado. A matriz explicitamente dispensa A/B redundante para reivindicar economia.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/git-status

**Fonte:** [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts). **Linhas históricas:** perfil-git-status.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/rg

**Fonte:** [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts). **Linhas históricas:** perfil-rg.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/tsc

**Fonte:** [src/profiles/tsc.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/tsc.ts). **Linhas históricas:** perfil-tsc.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/node-test

**Fonte:** [src/profiles/node-test.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/node-test.ts). **Linhas históricas:** perfil-node-test.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/go-test-json

**Fonte:** [src/profiles/go-test-json.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/go-test-json.ts). **Linhas históricas:** perfil-go-test-json.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/pnpm-install

**Fonte:** [src/profiles/pnpm-install.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pnpm-install.ts). **Linhas históricas:** perfil-pnpm-install.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/cargo-clippy

**Fonte:** [src/profiles/cargo-clippy.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-clippy.ts). **Linhas históricas:** perfil-cargo-clippy.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/eslint

**Fonte:** [src/profiles/eslint.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/eslint.ts). **Linhas históricas:** perfil-eslint.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados. #250 também avaliou o perfil explícito; contenção foreground é outra rota.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic. Em #250 a entrada do perfil explícito foi 358 tokens em ambos os braços; diferença de total veio da geração, não de compressão.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json)

#### profile/biome

**Fonte:** [src/profiles/biome.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/biome.ts). **Linhas históricas:** perfil-biome.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/ruff

**Fonte:** [src/profiles/ruff.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/ruff.ts). **Linhas históricas:** perfil-ruff.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/go-mod

**Fonte:** [src/profiles/go-mod.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/go-mod.ts). **Linhas históricas:** perfil-go-mod.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/pyright

**Fonte:** [src/profiles/pyright.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pyright.ts). **Linhas históricas:** perfil-pyright.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/pylint

**Fonte:** [src/profiles/pylint.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pylint.ts). **Linhas históricas:** perfil-pylint.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/docker-ps

**Fonte:** [src/profiles/docker-ps.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/docker-ps.ts). **Linhas históricas:** perfil-docker-ps.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic. docker-ps: 3/3 respostas corretas por braço. docker-ps-running: 0/3 nos dois braços pelo formato exato exigido; inconclusivo, sem inferir regressão assimétrica.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### profile/turbo

**Fonte:** [src/profiles/turbo.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/turbo.ts). **Linhas históricas:** perfil-turbo, turbo-direto.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-P](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts)

#### automatic/auto-cli

**Fonte:** [src/profiles/auto-cli.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-cli.ts). **Linhas históricas:** auto-cli.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-A](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/automatic-registry.ts)

#### automatic/auto-files

**Fonte:** [src/profiles/auto-files.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-files.ts). **Linhas históricas:** auto-files.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-A](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/automatic-registry.ts)

#### automatic/auto-snapshot

**Fonte:** [src/profiles/auto-snapshot.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-snapshot.ts). **Linhas históricas:** auto-snapshot.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-A](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/automatic-registry.ts)

#### automatic/auto-cdp

**Fonte:** [src/profiles/auto-cdp.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-cdp.ts). **Linhas históricas:** auto-cdp.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-A](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/automatic-registry.ts)

#### automatic/auto-json

**Fonte:** [src/profiles/auto-json.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-json.ts). **Linhas históricas:** auto-json.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Composição default mudou condicionalmente; isso limita transferência à composição, mas não invalida a prova direta filter/filterAutomatic.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-A](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/automatic-registry.ts)

#### structured/json

**Fonte:** [src/profiles/structured-json.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-json.ts). **Linhas históricas:** estruturado-json.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/table

**Fonte:** [src/profiles/structured-table.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-table.ts). **Linhas históricas:** estruturado-table.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json)

#### structured/progress

**Fonte:** [src/profiles/structured-progress.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-progress.ts). **Linhas históricas:** estruturado-progress.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/processes

**Fonte:** [src/profiles/structured-processes.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-processes.ts). **Linhas históricas:** estruturado-processes.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/files

**Fonte:** [src/profiles/structured-files.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-files.ts). **Linhas históricas:** estruturado-files.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/windows

**Fonte:** [src/profiles/structured-windows.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-windows.ts). **Linhas históricas:** estruturado-windows.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/events

**Fonte:** [src/profiles/structured-events.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-events.ts). **Linhas históricas:** estruturado-events.

FAIL da 0.8.0 preservado. #250 corrigiu para uma linha completa por ocorrência; 3/3 pares corretos e total menor. A correção permanece em #252/main.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json)

#### structured/accessibility

**Fonte:** [src/profiles/structured-accessibility.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-accessibility.ts). **Linhas históricas:** estruturado-accessibility.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/accessibility-properties

**Fonte:** [src/profiles/structured-accessibility-properties.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-accessibility-properties.ts). **Linhas históricas:** estruturado-accessibility-properties.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### structured/accessibility-scope

**Fonte:** [src/profiles/structured-accessibility-scope.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-accessibility-scope.ts). **Linhas históricas:** estruturado-accessibility-scope.

Prova da API direta e do renderer nominal mantida; preservar resultado histórico, inclusive negativo. Não transferir automaticamente a host ou composição default não exercitados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [REG-S](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts)

#### summarize/bash

**Fonte:** [src/core/summarize.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts). **Linhas históricas:** summarize-bash.

Caso catalog scan #248/#250 é genérico sintético sem TAP/perfil aceito; continua prova desse ramo e busca. TAP/composição possuem provas próprias de preservação/recuperação, não economia transferida desse caso.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Novas duplas #250 positivas; histórico inclusivo shell inconclusivo. Piloto +40,10% censurado não estima trabalho equivalente concluído nem pacote restaurado. Raw integral ou parcial é uso normal, com custo contado. Métricas de read/JSON retirados de #251/#252 não transferidas.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [SUMMARY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json) [RAW](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/raw/index.ts) [DELIVERY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md)

#### summarize/read

**Fonte:** [src/core/summarize.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts). **Linhas históricas:** summarize-read.

summarizeRead restaurado à 0.8.0/#250, SHA256 9d85056ff8cfe31fc018f1789aa9d8e80456fb81c73645508deffb28cd10dc59 no recibo #252. Busca #250 mantida. Não transferir half-cap/navegação retirados.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Raw integral ou parcial é uso normal, com custo contado. Métricas de read/JSON retirados de #251/#252 não transferidas.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [SUMMARY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json) [RAW](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/raw/index.ts) [DELIVERY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md)

#### summarize/webfetch

**Fonte:** [src/core/summarize.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts). **Linhas históricas:** summarize-webfetch.

Renderer preservado, busca literal #250 mantida e avaliada. Ponte RawStore: put/get antigos preservados, putVerified acrescentado para GraphQL.

**Limites:** A/B de observações congeladas, com modelo/configuração e tarefas originais; não previsão universal. Raw integral ou parcial é uso normal, com custo contado. Métricas de read/JSON retirados de #251/#252 não transferidas.

**Trabalho restante para reuso:** ligação fornecida neste mapa; nenhuma nova chamada de modelo. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) [I252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) [SUMMARY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json) [RAW](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/raw/index.ts) [DELIVERY](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md)

## #250: nove casos candidatos e dois diagnósticos preservados

Os dois diagnósticos usam a apresentação publicada antiga. Seus FAILs não são substituídos pelo resultado da correção. Shell conserva a interrupção no estado histórico inclusivo. [F250](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json)

| Caso | Seleção | Corretas nativa/Lean | Resultado | Histórico inclusivo | Mediana total |
| --- | --- | --- | --- | --- | ---: |
| structured-events | candidate | 3/3 / 3/3 | PASS delimitado | PASS delimitado | -2.39% |
| native-curl-json-lexemes | candidate | 3/3 / 3/3 | PASS contenção por identidade | PASS contenção por identidade | -1.31% |
| native-eslint-foreground | candidate | 3/3 / 3/3 | PASS contenção por identidade | PASS contenção por identidade | +0.17% |
| summarize-shell-recall | candidate | 3/3 / 3/3 | PASS delimitado | INCONCLUSIVO | -11.53% |
| summarize-read-recall | candidate | 3/3 / 3/3 | FAIL econômico | FAIL econômico | +1.32% |
| summarize-webfetch-recall | candidate | 3/3 / 3/3 | PASS delimitado | PASS delimitado | -16.00% |
| profile-eslint | candidate | 3/3 / 3/3 | PASS delimitado | PASS delimitado | -20.13% |
| structured-table | candidate | 3/3 / 3/3 | PASS delimitado | PASS delimitado | -19.15% |
| native-curl-json-no-collision | candidate | 3/3 / 3/3 | FAIL econômico | FAIL econômico | +24.77% |
| structured-events-published | published-diagnostic | 3/3 / 0/3 | FAIL de qualidade | FAIL de qualidade | +1459.13% |
| native-curl-json-lexemes-published | published-diagnostic | 3/3 / 3/3 | FAIL econômico | FAIL econômico | +23.47% |

## Experimentos retirados

| Experimento | Disposição | Alcance |
| --- | --- | --- |
| read-half-cap | RETIRADO_DO_CANDIDATO | Restore the prior read prefix budget behavior from #250. |
| read-navigation | RETIRADO_DO_CANDIDATO | Remove the contextual-v2 literal navigation presentation from the candidate; retain all measured historical results. |
| json-compound-factoring | RETIRADO_DO_CANDIDATO | Restore post-#250 changes to complex constant row factoring in the three JSON representation files. |
| json-timestamp-integer-copy-factoring | RETIRADO_DO_CANDIDATO | Withdraw contextual-v2 timestamp prefixes, integer anchors and copied string-column factoring by restoring the three JSON files to #250. |

## Apêndice A: todas as 89 linhas

As linhas de outras rotas/apoio não entram no denominador 40. Isso não significa ausência de prova global. Estados originais preservados. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json)

| Linha | Estado histórico | Qualidade histórica | Casos diretos/transferidos | IDs desta fatia | Situação #252 |
| --- | --- | --- | --- | --- | --- |
| perfil-cargo-test | FAIL_ECONOMICO | PASS_DELIMITADO | profile-cargo-test | profile/cargo-test | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-cargo-build | PASS_DELIMITADO | PASS_DELIMITADO | profile-cargo-build | profile/cargo-build | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-cargo-check | PASS_DELIMITADO | PASS_DELIMITADO | profile-cargo-check | profile/cargo-check | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-pytest | FAIL_ECONOMICO | PASS_DELIMITADO | profile-pytest | profile/pytest | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-go-test-verbose | PASS_DELIMITADO | PASS_DELIMITADO | profile-go-test-verbose | profile/go-test-verbose | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-jest | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | profile/jest | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-vitest | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | profile/vitest | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-git-status | PASS_DELIMITADO | PASS_DELIMITADO | profile-git-status | profile/git-status | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-rg | FAIL_ECONOMICO | PASS_DELIMITADO | profile-rg | profile/rg | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-tsc | FAIL_ECONOMICO | PASS_DELIMITADO | profile-tsc | profile/tsc | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-node-test | PASS_DELIMITADO | PASS_DELIMITADO | profile-node-test | profile/node-test | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-go-test-json | PASS_DELIMITADO | PASS_DELIMITADO | profile-go-test-json | profile/go-test-json | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-pnpm-install | FAIL_ECONOMICO | PASS_DELIMITADO | profile-pnpm-install | profile/pnpm-install | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-cargo-clippy | FAIL_ECONOMICO | PASS_DELIMITADO | profile-cargo-clippy | profile/cargo-clippy | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-eslint | PASS_DELIMITADO | PASS_DELIMITADO | profile-eslint | profile/eslint | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-biome | PASS_DELIMITADO | PASS_DELIMITADO | profile-biome | profile/biome | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-ruff | PASS_DELIMITADO | PASS_DELIMITADO | profile-ruff | profile/ruff | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-go-mod | PASS_DELIMITADO | PASS_DELIMITADO | profile-go-mod | profile/go-mod | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-pyright | PASS_DELIMITADO | PASS_DELIMITADO | profile-pyright | profile/pyright | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-pylint | PASS_DELIMITADO | PASS_DELIMITADO | profile-pylint | profile/pylint | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-docker-ps | INCONCLUSIVO | RESULTADO_POR_SUBCASO | profile-docker-ps, profile-docker-ps-running | profile/docker-ps | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| perfil-turbo | PASS_DELIMITADO | PASS_DELIMITADO | profile-turbo | profile/turbo | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| turbo-direto | PASS_DELIMITADO | PASS_DELIMITADO | profile-turbo-direct | profile/turbo | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| auto-cli | FAIL_ECONOMICO | PASS_DELIMITADO | auto-cli-ps, auto-cli-ls, auto-cli-ffmpeg | automatic/auto-cli | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| auto-files | FAIL_ECONOMICO | PASS_DELIMITADO | auto-files-glob, auto-files-directory, auto-files-grep | automatic/auto-files | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| auto-snapshot | FAIL_ECONOMICO | PASS_DELIMITADO | auto-snapshot-playwright-before, auto-snapshot-playwright-modal, auto-snapshot-devtools-before, auto-snapshot-devtools-modal | automatic/auto-snapshot | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| auto-cdp | PASS_DELIMITADO | PASS_DELIMITADO | auto-cdp-modal | automatic/auto-cdp | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| auto-json | FAIL_ECONOMICO | PASS_DELIMITADO | auto-json-playwright-dom, auto-json-mcp-json, auto-json-mcp-ndjson | automatic/auto-json | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-json | FAIL_ECONOMICO | PASS_DELIMITADO | structured-json | structured/json | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-table | PASS_DELIMITADO | PASS_DELIMITADO | structured-table | structured/table | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-progress | PASS_DELIMITADO | PASS_DELIMITADO | structured-progress | structured/progress | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-processes | FAIL_ECONOMICO | PASS_DELIMITADO | structured-processes | structured/processes | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-files | PASS_DELIMITADO | PASS_DELIMITADO | structured-files | structured/files | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-windows | FAIL_ECONOMICO | PASS_DELIMITADO | structured-windows | structured/windows | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-events | FAIL_QUALIDADE | FAIL | structured-events | structured/events | PRESENTATION_CHANGED |
| estruturado-accessibility | PASS_DELIMITADO | PASS_DELIMITADO | structured-accessibility | structured/accessibility | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-accessibility-properties | PASS_DELIMITADO | PASS_DELIMITADO | structured-accessibility-properties | structured/accessibility-properties | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| estruturado-accessibility-scope | FAIL_ECONOMICO | PASS_DELIMITADO | structured-accessibility-scope | structured/accessibility-scope | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| summarize-bash | FAIL_ECONOMICO | PASS_DELIMITADO | summarize-shell-recall | summarize/bash | PRESENTATION_CHANGED |
| summarize-read | FAIL_ECONOMICO | PASS_DELIMITADO | summarize-read-recall | summarize/read | RENDERER_STABLE_RECOVERY_CAPABILITY_CHANGED |
| summarize-webfetch | FAIL_ECONOMICO | PASS_DELIMITADO | summarize-webfetch-recall | summarize/webfetch | RENDERER_STABLE_RECOVERY_CAPABILITY_CHANGED |
| nativo-bun-terminal | FAIL_ECONOMICO | PASS_DELIMITADO | native-bun-install, native-bun-build, native-bun-test | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-bun-pipes | FAIL_ECONOMICO | PASS_DELIMITADO | native-bun-pipes-test | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-compiladores | PASS_DELIMITADO | PASS_DELIMITADO | native-tsgo-warm | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-npm-run | INCONCLUSIVO | PASS_DELIMITADO | native-npm-run | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-pnpm-run | PASS_DELIMITADO | PASS_DELIMITADO | native-pnpm-run | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-yarn-classic-run | INCONCLUSIVO | PASS_DELIMITADO | native-yarn-run | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-bun-run | PASS_DELIMITADO | PASS_DELIMITADO | native-pnpm-run | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-yarn-modern | FAIL_ECONOMICO | PASS_DELIMITADO | native-bun-build | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-vite | PASS_DELIMITADO | PASS_DELIMITADO | native-vite-build | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-vitest | INCONCLUSIVO | RESULTADO_POR_SUBCASO | native-vitest-run | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-eslint | FAIL_ECONOMICO | PASS_DELIMITADO | native-eslint-foreground | Outra rota/apoio | PRESENTATION_CHANGED |
| nativo-rg | FAIL_ECONOMICO | PASS_DELIMITADO | profile-rg | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| nativo-curl | FAIL_QUALIDADE | FAIL | native-curl-json-lexemes | Outra rota/apoio | PRESENTATION_CHANGED |
| kubectl-pods-json-v2 | PASS_DELIMITADO_REAPROVEITADO | PASS_DELIMITADO_REAPROVEITADO | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| gh-log | FAIL_ECONOMICO | PASS_DELIMITADO | gh-log-named, gh-log-unknown | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| gh-log-failed | PASS_DELIMITADO | PASS_DELIMITADO | gh-log-failed-unknown | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-bun-install | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-bun-test | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-cargo-bench | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-cargo-doc | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-cargo-fetch | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-cargo-fmt | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-cargo-nextest | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-esbuild | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-go-bench | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-go-build | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-golangci-lint | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-markdownlint | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-mypy | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-next | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-npm-install | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-pip-install | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-playwright | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-prettier | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-rollup | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-shellcheck | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-stylelint | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-uv-install | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-vite | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-webpack | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| identidade-yarn-install | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_IDENTIDADE | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| apoio-core | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_APOIO | — | Outra rota/apoio | AGGREGATE_OR_RECOVERY_SURFACE_CHANGED |
| apoio-raw | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_APOIO | — | Outra rota/apoio | AGGREGATE_OR_RECOVERY_SURFACE_CHANGED |
| apoio-doctor-version | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_APOIO | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| apoio-recuperacao-v1 | FORA_DO_CRIVO_DE_ECONOMIA | NAO_APLICAVEL_APOIO | — | Outra rota/apoio | NO_SELECTED_BRANCH_BEHAVIOR_CHANGE_IDENTIFIED |
| entrada-cli-filter | PARCIAL | VINCULADA_AOS_CASOS | — | Outra rota/apoio | AGGREGATE_OR_RECOVERY_SURFACE_CHANGED |
| entrada-opencode | PARCIAL | VINCULADA_AOS_CASOS | — | Outra rota/apoio | AGGREGATE_OR_RECOVERY_SURFACE_CHANGED |
| entrada-ativacao | PARCIAL | VINCULADA_AOS_CASOS | — | Outra rota/apoio | AGGREGATE_OR_RECOVERY_SURFACE_CHANGED |

## Apêndice B: todas as 112 entradas

107 mapeadas e cinco exclusões de pesquisa. São entradas sobrepostas. [M252](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json)

| Inventário | Linhas históricas | IDs desta fatia | Exclusão explícita |
| --- | --- | --- | --- |
| surface/hugr-lean/core | apoio-core | Outra rota/apoio/pesquisa | — |
| surface/summarize() | summarize-bash, summarize-read, summarize-webfetch | summarize/bash, summarize/read, summarize/webfetch | — |
| surface/Root / hugr-lean/server | summarize-bash, summarize-read, summarize-webfetch, entrada-opencode | summarize/bash, summarize/read, summarize/webfetch | — |
| surface/hugr-lean/raw | apoio-raw | Outra rota/apoio/pesquisa | — |
| surface/hugr-lean filter | entrada-cli-filter | Outra rota/apoio/pesquisa | — |
| surface/raw list/get/purge, recall | apoio-raw | Outra rota/apoio/pesquisa | — |
| surface/doctor, version | apoio-doctor-version | Outra rota/apoio/pesquisa | — |
| surface/on/off/status, launch, terminal, hugr-lean-shell | entrada-ativacao | Outra rota/apoio/pesquisa | — |
| surface/recover kubectl-pods-json[-v2] | kubectl-pods-json-v2, apoio-recuperacao-v1 | Outra rota/apoio/pesquisa | — |
| profile/cargo-test | perfil-cargo-test | profile/cargo-test | — |
| profile/cargo-build | perfil-cargo-build | profile/cargo-build | — |
| profile/cargo-check | perfil-cargo-check | profile/cargo-check | — |
| profile/pytest | perfil-pytest | profile/pytest | — |
| profile/go-test-verbose | perfil-go-test-verbose | profile/go-test-verbose | — |
| profile/jest | perfil-jest | profile/jest | — |
| profile/vitest | perfil-vitest | profile/vitest | — |
| profile/git-status | perfil-git-status | profile/git-status | — |
| profile/rg | perfil-rg | profile/rg | — |
| profile/tsc | perfil-tsc | profile/tsc | — |
| profile/node-test | perfil-node-test | profile/node-test | — |
| profile/go-test-json | perfil-go-test-json | profile/go-test-json | — |
| profile/pnpm-install | perfil-pnpm-install | profile/pnpm-install | — |
| profile/cargo-clippy | perfil-cargo-clippy | profile/cargo-clippy | — |
| profile/eslint | perfil-eslint | profile/eslint | — |
| profile/biome | perfil-biome | profile/biome | — |
| profile/ruff | perfil-ruff | profile/ruff | — |
| profile/go-mod | perfil-go-mod | profile/go-mod | — |
| profile/pyright | perfil-pyright | profile/pyright | — |
| profile/pylint | perfil-pylint | profile/pylint | — |
| profile/docker-ps | perfil-docker-ps | profile/docker-ps | — |
| profile/turbo | perfil-turbo, turbo-direto | profile/turbo | — |
| automatic/auto-cli | auto-cli | automatic/auto-cli | — |
| automatic/auto-files | auto-files | automatic/auto-files | — |
| automatic/auto-snapshot | auto-snapshot | automatic/auto-snapshot | — |
| automatic/auto-cdp | auto-cdp | automatic/auto-cdp | — |
| automatic/auto-json | auto-json | automatic/auto-json | — |
| structured/json | estruturado-json | structured/json | — |
| structured/table | estruturado-table | structured/table | — |
| structured/progress | estruturado-progress | structured/progress | — |
| structured/processes | estruturado-processes | structured/processes | — |
| structured/files | estruturado-files | structured/files | — |
| structured/windows | estruturado-windows | structured/windows | — |
| structured/events | estruturado-events | structured/events | — |
| structured/accessibility | estruturado-accessibility | structured/accessibility | — |
| structured/accessibility-properties | estruturado-accessibility-properties | structured/accessibility-properties | — |
| structured/accessibility-scope | estruturado-accessibility-scope | structured/accessibility-scope | — |
| activation/bash | entrada-ativacao | Outra rota/apoio/pesquisa | — |
| activation/sh | entrada-ativacao | Outra rota/apoio/pesquisa | — |
| activation/rg | nativo-rg | Outra rota/apoio/pesquisa | — |
| activation/bun | nativo-bun-terminal, nativo-bun-pipes, nativo-bun-run | Outra rota/apoio/pesquisa | — |
| activation/tsc | nativo-compiladores | Outra rota/apoio/pesquisa | — |
| activation/tsgo | nativo-compiladores | Outra rota/apoio/pesquisa | — |
| activation/npm | nativo-npm-run | Outra rota/apoio/pesquisa | — |
| activation/pnpm | nativo-pnpm-run | Outra rota/apoio/pesquisa | — |
| activation/yarn | nativo-yarn-classic-run, nativo-yarn-modern | Outra rota/apoio/pesquisa | — |
| activation/vite | nativo-vite | Outra rota/apoio/pesquisa | — |
| activation/vitest | nativo-vitest | Outra rota/apoio/pesquisa | — |
| activation/eslint | nativo-eslint | Outra rota/apoio/pesquisa | — |
| activation/docker | perfil-docker-ps | profile/docker-ps | — |
| activation/turbo | perfil-turbo | profile/turbo | — |
| activation/curl | nativo-curl | Outra rota/apoio/pesquisa | — |
| activation/kubectl | kubectl-pods-json-v2 | Outra rota/apoio/pesquisa | — |
| activation/gh | gh-log, gh-log-failed | Outra rota/apoio/pesquisa | — |
| corpus/biome | perfil-biome | profile/biome | — |
| corpus/cargo-build | perfil-cargo-build | profile/cargo-build | — |
| corpus/cargo-clippy | perfil-cargo-clippy | profile/cargo-clippy | — |
| corpus/cargo-test | perfil-cargo-test | profile/cargo-test | — |
| corpus/docker-ps | perfil-docker-ps | profile/docker-ps | — |
| corpus/eslint | perfil-eslint | profile/eslint | — |
| corpus/go-mod | perfil-go-mod | profile/go-mod | — |
| corpus/go-test-json | perfil-go-test-json | profile/go-test-json | — |
| corpus/go-test-text | perfil-go-test-verbose | profile/go-test-verbose | — |
| corpus/jest | perfil-jest | profile/jest | — |
| corpus/pnpm-install | perfil-pnpm-install | profile/pnpm-install | — |
| corpus/pylint | perfil-pylint | profile/pylint | — |
| corpus/pyright | perfil-pyright | profile/pyright | — |
| corpus/pytest | perfil-pytest | profile/pytest | — |
| corpus/ruff | perfil-ruff | profile/ruff | — |
| corpus/tsc | perfil-tsc | profile/tsc | — |
| corpus/turbo | perfil-turbo | profile/turbo | — |
| corpus/vitest | perfil-vitest | profile/vitest | — |
| corpus-identity/bun-install | identidade-bun-install | Outra rota/apoio/pesquisa | — |
| corpus-identity/bun-test | identidade-bun-test | Outra rota/apoio/pesquisa | — |
| corpus-identity/cargo-bench | identidade-cargo-bench | Outra rota/apoio/pesquisa | — |
| corpus-identity/cargo-doc | identidade-cargo-doc | Outra rota/apoio/pesquisa | — |
| corpus-identity/cargo-fetch | identidade-cargo-fetch | Outra rota/apoio/pesquisa | — |
| corpus-identity/cargo-fmt | identidade-cargo-fmt | Outra rota/apoio/pesquisa | — |
| corpus-identity/cargo-nextest | identidade-cargo-nextest | Outra rota/apoio/pesquisa | — |
| corpus-identity/esbuild | identidade-esbuild | Outra rota/apoio/pesquisa | — |
| corpus-identity/go-bench | identidade-go-bench | Outra rota/apoio/pesquisa | — |
| corpus-identity/go-build | identidade-go-build | Outra rota/apoio/pesquisa | — |
| corpus-identity/golangci-lint | identidade-golangci-lint | Outra rota/apoio/pesquisa | — |
| corpus-identity/markdownlint | identidade-markdownlint | Outra rota/apoio/pesquisa | — |
| corpus-identity/mypy | identidade-mypy | Outra rota/apoio/pesquisa | — |
| corpus-identity/next | identidade-next | Outra rota/apoio/pesquisa | — |
| corpus-identity/npm-install | identidade-npm-install | Outra rota/apoio/pesquisa | — |
| corpus-identity/pip-install | identidade-pip-install | Outra rota/apoio/pesquisa | — |
| corpus-identity/playwright | identidade-playwright | Outra rota/apoio/pesquisa | — |
| corpus-identity/prettier | identidade-prettier | Outra rota/apoio/pesquisa | — |
| corpus-identity/rollup | identidade-rollup | Outra rota/apoio/pesquisa | — |
| corpus-identity/shellcheck | identidade-shellcheck | Outra rota/apoio/pesquisa | — |
| corpus-identity/stylelint | identidade-stylelint | Outra rota/apoio/pesquisa | — |
| corpus-identity/uv-install | identidade-uv-install | Outra rota/apoio/pesquisa | — |
| corpus-identity/vite | identidade-vite | Outra rota/apoio/pesquisa | — |
| corpus-identity/webpack | identidade-webpack | Outra rota/apoio/pesquisa | — |
| corpus-identity/yarn-install | identidade-yarn-install | Outra rota/apoio/pesquisa | — |
| research/GitHub Actions matrix logs | gh-log, gh-log-failed | Outra rota/apoio/pesquisa | — |
| research/Kafka search and multi-hop copy | — | Outra rota/apoio/pesquisa | FORA_DO_ESCOPO:kafka-hold |
| research/Named-field and JSON packing | — | Outra rota/apoio/pesquisa | FORA_DO_ESCOPO:request-packing |
| research/Guarded request transport / Git context | — | Outra rota/apoio/pesquisa | FORA_DO_ESCOPO:git-guardado |
| research/CDP continuous events / WebSocket / SSE | — | Outra rota/apoio/pesquisa | FORA_DO_ESCOPO:streams |
| research/Kubernetes describe and v1 JSON | — | Outra rota/apoio/pesquisa | FORA_DO_ESCOPO:k8s-alternativas |

## Apêndice C: todos os 64 casos primários

Resultados originais. As correções aparecem separadamente, sem substituir os estados. [M248](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json)

| Caso | Linha | Qualidade | Economia | Finais corretas nativa/Lean | IDs desta fatia |
| --- | --- | --- | --- | --- | --- |
| structured-json | estruturado-json | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | structured/json |
| structured-table | estruturado-table | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | structured/table |
| structured-progress | estruturado-progress | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | structured/progress |
| structured-processes | estruturado-processes | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | structured/processes |
| structured-files | estruturado-files | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | structured/files |
| structured-windows | estruturado-windows | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | structured/windows |
| structured-events | estruturado-events | FAIL | SEM_PROVA_SUFICIENTE | 1/1 / 0/1 | structured/events |
| structured-accessibility | estruturado-accessibility | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | structured/accessibility |
| structured-accessibility-properties | estruturado-accessibility-properties | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | structured/accessibility-properties |
| structured-accessibility-scope | estruturado-accessibility-scope | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | structured/accessibility-scope |
| auto-cli-ps | auto-cli | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-cli |
| auto-cli-ls | auto-cli | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | automatic/auto-cli |
| auto-cli-ffmpeg | auto-cli | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-cli |
| auto-files-glob | auto-files | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | automatic/auto-files |
| auto-files-directory | auto-files | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | automatic/auto-files |
| auto-files-grep | auto-files | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-files |
| auto-snapshot-playwright-before | auto-snapshot | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-snapshot |
| auto-snapshot-devtools-before | auto-snapshot | PASS_DELIMITADO | INCONCLUSIVO | 3/3 / 3/3 | automatic/auto-snapshot |
| auto-snapshot-playwright-modal | auto-snapshot | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-snapshot |
| auto-snapshot-devtools-modal | auto-snapshot | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | automatic/auto-snapshot |
| auto-cdp-modal | auto-cdp | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-cdp |
| auto-json-playwright-dom | auto-json | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | automatic/auto-json |
| auto-json-mcp-json | auto-json | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | automatic/auto-json |
| auto-json-mcp-ndjson | auto-json | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | automatic/auto-json |
| profile-cargo-test | perfil-cargo-test | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | profile/cargo-test |
| profile-cargo-build | perfil-cargo-build | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/cargo-build |
| profile-cargo-check | perfil-cargo-check | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/cargo-check |
| profile-pytest | perfil-pytest | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | profile/pytest |
| profile-go-test-verbose | perfil-go-test-verbose | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/go-test-verbose |
| profile-git-status | perfil-git-status | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/git-status |
| profile-rg | perfil-rg | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | profile/rg |
| profile-node-test | perfil-node-test | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/node-test |
| profile-biome | perfil-biome | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/biome |
| profile-cargo-clippy | perfil-cargo-clippy | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | profile/cargo-clippy |
| profile-docker-ps | perfil-docker-ps | PASS_DELIMITADO | INCONCLUSIVO | 3/3 / 3/3 | profile/docker-ps |
| profile-eslint | perfil-eslint | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/eslint |
| profile-go-mod | perfil-go-mod | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/go-mod |
| profile-go-test-json | perfil-go-test-json | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/go-test-json |
| profile-pnpm-install | perfil-pnpm-install | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | profile/pnpm-install |
| profile-pylint | perfil-pylint | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/pylint |
| profile-pyright | perfil-pyright | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/pyright |
| profile-ruff | perfil-ruff | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/ruff |
| profile-tsc | perfil-tsc | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | profile/tsc |
| profile-turbo | perfil-turbo | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/turbo |
| profile-docker-ps-running | perfil-docker-ps | INCONCLUSIVO | NAO_QUALIFICADO_POR_QUALIDADE | 0/3 / 0/3 | profile/docker-ps |
| profile-turbo-direct | turbo-direto | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | profile/turbo |
| gh-log-named | gh-log | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | Outra rota nativa |
| gh-log-unknown | gh-log | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | Outra rota nativa |
| gh-log-failed-unknown | gh-log-failed | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | Outra rota nativa |
| summarize-shell-recall | summarize-bash | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | summarize/bash |
| summarize-read-recall | summarize-read | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | summarize/read |
| summarize-webfetch-recall | summarize-webfetch | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | summarize/webfetch |
| native-curl-json-lexemes | nativo-curl | FAIL | SEM_PROVA_SUFICIENTE | 1/1 / 0/1 | Outra rota nativa |
| native-bun-install | nativo-bun-terminal | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | Outra rota nativa |
| native-bun-build | nativo-bun-terminal | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | Outra rota nativa |
| native-bun-test | nativo-bun-terminal | PASS_DELIMITADO | INCONCLUSIVO | 3/3 / 3/3 | Outra rota nativa |
| native-tsgo-warm | nativo-compiladores | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | Outra rota nativa |
| native-vite-build | nativo-vite | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | Outra rota nativa |
| native-vitest-run | nativo-vitest | INCONCLUSIVO | NAO_QUALIFICADO_POR_QUALIDADE | 1/3 / 3/3 | Outra rota nativa |
| native-npm-run | nativo-npm-run | PASS_DELIMITADO | INCONCLUSIVO | 3/3 / 3/3 | Outra rota nativa |
| native-pnpm-run | nativo-pnpm-run | PASS_DELIMITADO | PASS_DELIMITADO | 3/3 / 3/3 | Outra rota nativa |
| native-yarn-run | nativo-yarn-classic-run | PASS_DELIMITADO | INCONCLUSIVO | 3/3 / 3/3 | Outra rota nativa |
| native-bun-pipes-test | nativo-bun-pipes | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | Outra rota nativa |
| native-eslint-foreground | nativo-eslint | PASS_DELIMITADO | FAIL | 3/3 / 3/3 | Outra rota nativa |

## Qualificações metodológicas

- Avaliado inclui resultados positivos, negativos e inconclusivos; não significa aprovação econômica.
- 40 IDs, 64 casos, 89 linhas e 112 entradas sobrepostas são denominadores diferentes.
- O recorte de 40 IDs não inclui outras rotas nativas nem os novos GraphQL/Deployments/ReplicaSets/Nodes, auditados separadamente.
- O protocolo antigo de reconstrução/coordenadas exatas limita a interpretação; suas medições e FAILs permanecem.
- A/B congelado não equivale a sessão nativa completa; modelos e configurações não são agrupados em uma porcentagem econômica.
- Acesso ao raw é uso normal. Seu custo é contado. Redução abaixo de 70% não é falha por si só.
- Resultado econômico negativo delimitado não é um veredito geral de fracasso do produto.
- Mesmo renderer preserva a aplicabilidade da observação existente, sem prever outra geração estocástica.
- Piloto censurado +40,10% e renderers read/JSON retirados não estimam o pacote final restaurado.
- Não há modelo novo automaticamente exigido para reaproveitar estas provas.

## Referências fixadas

| Ref | Fonte |
| --- | --- |
| M248 | [docs/evidence/model-utility-080/final-matrix.json @ fc19ab24](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json) |
| M252 | [docs/evidence/model-utility-campaign/matrix-current.json @ f1769153](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/matrix-current.json) |
| F250 | [docs/evidence/model-utility-fixes/final/cases.json @ 172f2dea](https://github.com/gustavomhss/HuGR-Lean/blob/172f2deac511aae6f9ddcef0c2c01fee7ae735af/docs/evidence/model-utility-fixes/final/cases.json) |
| I252 | [docs/evidence/model-utility-campaign/integration.json @ f1769153](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/evidence/model-utility-campaign/integration.json) |
| PLAN252 | [docs/plans/LEAN-UTILITY-CAMPAIGN.md @ f1769153](https://github.com/gustavomhss/HuGR-Lean/blob/f176915302cee83a133931059e5ea5de0869504e/docs/plans/LEAN-UTILITY-CAMPAIGN.md) |
| REG-P | [src/profiles/index.ts @ fc5f8ef8](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/index.ts) |
| REG-A | [src/core/automatic-registry.ts @ fc5f8ef8](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/automatic-registry.ts) |
| REG-S | [src/core/structured-registry.ts @ fc5f8ef8](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/structured-registry.ts) |
| SUMMARY | [src/core/summarize.ts @ fc5f8ef8](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) |
| RAW | [src/raw/index.ts @ fc5f8ef8](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/raw/index.ts) |
| DELIVERY | [docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md @ fc5f8ef8](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md) |

O JSON conserva os hashes de observações, modelos/configurações, qualidade, contabilidade e vínculos por linha. claimLimits.remainingWorkIs é uma cópia histórica da #252, não o estado atual da publicação. Não houve alteração de runtime, execução de testes, CI ou coleta de modelos.
