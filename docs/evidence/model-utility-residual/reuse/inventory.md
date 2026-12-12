# Censo das capacidades atuais — reuso de evidências

## Pin e unidade

Main alvo: `fc5f8ef87497d207f5458a29c9f3e93afc1b9744`. Runtime inspecionado: `82e8ebe9b763cfa26883ec0556d19e00593c1dd2`; os arquivos de runtime permanecem iguais entre esses pins. A mudança posterior é documental e inclui um teste de documentação.

A unidade é um **contrato de transformação declarado**: perfil registrado, família automática, formato estruturado explícito, modo de resumo ou apresentação nativa com gramática/renderer próprio. Não é uma contagem de algoritmos únicos, comandos, plataformas, flags ou famílias do corpus. Preservamos as 40 linhas do núcleo histórico para comparação e acrescentamos apresentações próprias identificadas no despacho atual. A seleção veio do código antes de ligar resultados dos modelos. Nenhum resultado PASS/FAIL ou alvo de 90% mudou o denominador.

## Denominadores fixados

| Conjunto | Quantidade | Tratamento |
|---|---:|---|
| Perfis registrados | 22 | Inclui Jest e Vitest plaintext identidade |
| Famílias automáticas | 5 | Variantes ficam dentro da família declarada |
| Formatos estruturados explícitos | 10 | Contratos opt-in |
| Resumidores genéricos | 3 | bash, read, webfetch |
| Núcleo histórico | **40** | **38 transformadores + 2 identidades** |
| Apresentações nativas adicionais | **16** | Fora dos registros anteriores, com renderer próprio |
| Resumidor especializado failed-flat-TAP | **1** | Gramática/renderização própria; separado do bash genérico |
| Censo amplo declarado | **57** | **55 contratos transformadores + 2 identidades do núcleo** |
| Linhas extras excluídas no JSON | 5 | 1 controle de identidade nativo e 4 candidatos inativos |

Há 62 registros no arquivo JSON porque cinco controles/candidatos ficam explicitamente fora do denominador. O total 57 não é uma enumeração de toda identidade possível do produto: preserva as duas identidades que já fazem parte da matriz histórica de 40. A contagem de capacidades transformadoras ativas é 55.

**Aliases não são somados.** Docker nativo e capturado usam o perfil Docker; Turbo capturado usa o mesmo renderer Turbo; rg nativo usa o mesmo perfil rg. npm/pnpm/yarn/bun-run preservam sua moldura e despacham a apresentação do filho. Versões, shells, sistemas operacionais, tsc/tsgo, métodos GET/POST GraphQL e o mesmo GH renderer em foreground/captura não geram novas linhas. Os 17 programas de ativação global também não são 17 transformações.

**Bun mantém a mesma família de produtor, com apresentação independente.** install/build/test em streams separados são três contratos; install/build/test em terminal/PTY são outros três. O renderer de terminal faz alterações específicas de sequências/fonte e é distinto do renderer de streams. O caso terminal de install/build não prova automaticamente a apresentação pipes correspondente.

**Failed flat TAP é separado por implementação.** O despacho novo chama `summarizeFailedTap` antes do resumo genérico para captura completa, `exit=1`, gramática admitida. Sua renderização por spans preserva blocos literais de falha e remove sucessos admitidos. No denominador ampliado, `summarize/bash` cobre o ramo genérico não-TAP; a nova linha cobre apenas o ramo especializado. Isso impede usar um estudo do resumo genérico como prova automática do renderer novo.

**Contratos sobrepostos não são algoritmos únicos.** JSON automático e JSON estruturado são APIs declaradas separadas e usam implementações próprias. Processos explícitos e auto-cli também têm domínios que podem se sobrepor. Conserva-se a unidade da matriz de 40; uma mesma testemunha histórica pode sustentar mais de um contrato quando o vínculo for explicitado, sem criar novas chamadas ou casos.

## Ligação mínima com casos já existentes

Os IDs abaixo foram copiados apenas quando já estavam inequívocos no mapping existente de #248/#252. IDs vazios não significam ausência de avaliação histórica: GraphQL/Pods, por exemplo, têm campanhas próprias que serão ligadas separadamente. A tabela não decide transferência para o runtime atual, aprovação econômica, abrangência de variantes nem ativação nativa. Não houve teste, produtor, modelo ou CI novo.

As 38 linhas transformadoras do núcleo já têm IDs no mapping existente; Jest e Vitest plaintext são controles de identidade. É correto dizer que 38/40 (95%) das linhas do núcleo têm avaliação com modelo identificada. Esse número não é automaticamente a porcentagem de toda a main nem a taxa de benefícios positivos.

| ID canônico | Tipo | Estado | Fonte principal | Case IDs já identificados |
|---|---|---|---|---|
| `profile/cargo-test` | profile | default condicional | [src/profiles/cargo-test.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-test.ts) | `profile-cargo-test` |
| `profile/cargo-build` | profile | default condicional | [src/profiles/cargo-build.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-build.ts) | `profile-cargo-build` |
| `profile/cargo-check` | profile | default condicional | [src/profiles/cargo-build.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-build.ts) | `profile-cargo-check` |
| `profile/pytest` | profile | default condicional | [src/profiles/pytest.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pytest.ts) | `profile-pytest` |
| `profile/go-test-verbose` | profile | default condicional | [src/profiles/go-test-text.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/go-test-text.ts) | `profile-go-test-verbose` |
| `profile/jest` | profile | identidade | [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts) | — |
| `profile/vitest` | profile | identidade | [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts) | — |
| `profile/git-status` | profile | default condicional | [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts) | `profile-git-status` |
| `profile/rg` | profile | default condicional | [src/profiles/formats.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/formats.ts) | `profile-rg` |
| `profile/tsc` | profile | default condicional | [src/profiles/tsc.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/tsc.ts) | `profile-tsc` |
| `profile/node-test` | profile | default condicional | [src/profiles/node-test.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/node-test.ts) | `profile-node-test` |
| `profile/go-test-json` | profile | default condicional | [src/profiles/go-test-json.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/go-test-json.ts) | `profile-go-test-json` |
| `profile/pnpm-install` | profile | default condicional | [src/profiles/pnpm-install.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pnpm-install.ts) | `profile-pnpm-install` |
| `profile/cargo-clippy` | profile | default condicional | [src/profiles/cargo-clippy.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/cargo-clippy.ts) | `profile-cargo-clippy` |
| `profile/eslint` | profile | default condicional | [src/profiles/eslint.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/eslint.ts) | `profile-eslint` |
| `profile/biome` | profile | default condicional | [src/profiles/biome.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/biome.ts) | `profile-biome` |
| `profile/ruff` | profile | default condicional | [src/profiles/ruff.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/ruff.ts) | `profile-ruff` |
| `profile/go-mod` | profile | default condicional | [src/profiles/go-mod.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/go-mod.ts) | `profile-go-mod` |
| `profile/pyright` | profile | default condicional | [src/profiles/pyright.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pyright.ts) | `profile-pyright` |
| `profile/pylint` | profile | default condicional | [src/profiles/pylint.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/pylint.ts) | `profile-pylint` |
| `profile/docker-ps` | profile | default condicional | [src/profiles/docker-ps.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/docker-ps.ts) | `profile-docker-ps`, `profile-docker-ps-running` |
| `profile/turbo` | profile | default condicional | [src/profiles/turbo.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/turbo.ts) | `profile-turbo`, `profile-turbo-direct` |
| `automatic/auto-cli` | automatic | default condicional | [src/profiles/auto-cli.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-cli.ts) | `auto-cli-ps`, `auto-cli-ls`, `auto-cli-ffmpeg` |
| `automatic/auto-files` | automatic | default condicional | [src/profiles/auto-files.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-files.ts) | `auto-files-glob`, `auto-files-directory`, `auto-files-grep` |
| `automatic/auto-snapshot` | automatic | default condicional | [src/profiles/auto-snapshot.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-snapshot.ts) | `auto-snapshot-playwright-before`, `auto-snapshot-playwright-modal`, `auto-snapshot-devtools-before`, `auto-snapshot-devtools-modal` |
| `automatic/auto-cdp` | automatic | default condicional | [src/profiles/auto-cdp.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-cdp.ts) | `auto-cdp-modal` |
| `automatic/auto-json` | automatic | default condicional | [src/profiles/auto-json.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/auto-json.ts) | `auto-json-playwright-dom`, `auto-json-mcp-json`, `auto-json-mcp-ndjson` |
| `structured/json` | structured | opt-in | [src/profiles/structured-json.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-json.ts) | `structured-json` |
| `structured/table` | structured | opt-in | [src/profiles/structured-table.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-table.ts) | `structured-table` |
| `structured/progress` | structured | opt-in | [src/profiles/structured-progress.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-progress.ts) | `structured-progress` |
| `structured/processes` | structured | opt-in | [src/profiles/structured-processes.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-processes.ts) | `structured-processes` |
| `structured/files` | structured | opt-in | [src/profiles/structured-files.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-files.ts) | `structured-files` |
| `structured/windows` | structured | opt-in | [src/profiles/structured-windows.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-windows.ts) | `structured-windows` |
| `structured/events` | structured | opt-in | [src/profiles/structured-events.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-events.ts) | `structured-events` |
| `structured/accessibility` | structured | opt-in | [src/profiles/structured-accessibility.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-accessibility.ts) | `structured-accessibility` |
| `structured/accessibility-properties` | structured | opt-in | [src/profiles/structured-accessibility-properties.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-accessibility-properties.ts) | `structured-accessibility-properties` |
| `structured/accessibility-scope` | structured | opt-in | [src/profiles/structured-accessibility-scope.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/structured-accessibility-scope.ts) | `structured-accessibility-scope` |
| `summarize/bash` | summary | default condicional | [src/core/summarize.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) | `summarize-shell-recall` |
| `summarize/read` | summary | default condicional | [src/core/summarize.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) | `summarize-read-recall` |
| `summarize/webfetch` | summary | default condicional | [src/core/summarize.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/summarize.ts) | `summarize-webfetch-recall` |
| `native/bun-pipes-install` | native | default condicional | [src/profiles/bun-session.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-session.ts) | — |
| `native/bun-pipes-build` | native | default condicional | [src/profiles/bun-session.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-session.ts) | — |
| `native/bun-pipes-test` | native | default condicional | [src/profiles/bun-session.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-session.ts) | `native-bun-pipes-test` |
| `native/bun-terminal-install` | native | default condicional | [src/profiles/bun-terminal.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-terminal.ts) | `native-bun-install` |
| `native/bun-terminal-build` | native | default condicional | [src/profiles/bun-terminal.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-terminal.ts) | `native-bun-build` |
| `native/bun-terminal-test` | native | default condicional | [src/profiles/bun-terminal.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-terminal.ts) | `native-bun-test` |
| `native/typescript-terminal` | native | default condicional | [src/profiles/tsc.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/tsc.ts) | — |
| `native/vite-terminal` | native | default condicional | [src/profiles/vite-terminal.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/vite-terminal.ts) | `native-vite-build` |
| `native/vitest-terminal` | native | default condicional | [src/profiles/vitest-terminal.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/vitest-terminal.ts) | `native-vitest-run` |
| `native/curl-json-references` | native | default condicional | [src/profiles/json-references.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/json-references.ts) | `native-curl-json-lexemes` |
| `native/graphql-introspection` | native | default condicional | [src/profiles/graphql/numeric-projection.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/graphql/numeric-projection.ts) | — |
| `native/kubectl-pods-json-v2` | native | default condicional | [src/profiles/kubectl-pods-json-v2.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/kubectl-pods-json-v2.ts) | — |
| `native/gh-actions-matrix` | native | default condicional | [src/profiles/gh-actions.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/gh-actions.ts) | `gh-log-named`, `gh-log-unknown`, `gh-log-failed-unknown` |
| `native/kubectl-deployments` | native | default condicional | [src/profiles/kubectl-deployments.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/kubectl-deployments.ts) | — |
| `native/kubectl-replicasets` | native | default condicional | [src/profiles/kubectl-replicasets.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/kubectl-replicasets.ts) | — |
| `native/kubectl-nodes` | native | default condicional | [src/profiles/kubectl-nodes.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/kubectl-nodes.ts) | — |
| `summarize/bash-failed-flat-tap` | specialized-summary | default condicional | [src/core/tap-summary.ts](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/core/tap-summary.ts) | — |

“Default condicional” significa que o contrato é selecionado quando sua integração/superfície está habilitada e os guardas de comando, metadados e formato admitem a entrada. Não significa que a instalação global já esteja ativa em todo host. Structured exige binding explícito. O JSON registra escopo, variantes, aliases e arquivos de evidência técnica por linha.

## Exclusões explícitas

| Registro/controle | Motivo |
|---|---|
| `control/eslint-foreground-identity` | Terminal report reduce returns undefined. Control only; explicit core ESLint remains counted. |
| `inactive/auto-kafka-search` | Source/research presence is not an active current compression capability. |
| `inactive/auto-kafka-copy` | Source/research presence is not an active current compression capability. |
| `inactive/kubectl-describe-prototype` | Source/research presence is not an active current compression capability. |
| `inactive/kubectl-pods-json-v1` | Source/research presence is not an active current compression capability. |

As 25 famílias `exactFamilies` entre 43 famílias do corpus são controles de byte-identity, não 25 transformadores adicionais: `bun-install`, `bun-test`, `cargo-bench`, `cargo-doc`, `cargo-fetch`, `cargo-fmt`, `cargo-nextest`, `esbuild`, `go-bench`, `go-build`, `golangci-lint`, `markdownlint`, `mypy`, `next`, `npm-install`, `pip-install`, `playwright`, `prettier`, `rollup`, `shellcheck`, `stylelint`, `uv-install`, `vite`, `webpack`, `yarn-install`. O corpus do núcleo pode manter Bun/Vite exatos enquanto a apresentação nativa específica tem outro renderer.

Normalização SGR compartilhada, armazenamento raw, recall integral/por faixa/busca e decodificadores de compatibilidade são infraestrutura. Não acrescentam linhas de redução de primeira apresentação. Recall é um caminho normal de uso; não deve ser tratado sozinho como falha de utilidade.

## Como usar este censo

Juntar cada linha ao caso histórico e ao seu pin, preservando separadamente: avaliação já realizada, compatibilidade da implementação, correção da resposta, custo total observado e qualificação de ativação nativa. Um resultado negativo ou inconclusivo continua sendo avaliação realizada. Economia no texto de entrada, qualidade e economia total da sessão são eixos distintos. Não impor um piso universal de 70%.

A matriz técnica/corpus/CI qualifica preservação e integração no recorte testado; ela não é, sozinha, demonstração de utilidade com modelo. O inventário não substitui o mapping de resultados e não propõe nova campanha. Os case IDs são apenas chaves de reuso.

## Verificação do artefato

O JSON foi validado quanto a leitura, unicidade dos 62 IDs, contagens (40 núcleo, 16 native, 1 TAP, 55 transformadores) e existência de todos os arquivos de source/technicalEvidencePaths no worktree. Foi somente inspeção de metadados; nenhum teste do projeto foi executado.
