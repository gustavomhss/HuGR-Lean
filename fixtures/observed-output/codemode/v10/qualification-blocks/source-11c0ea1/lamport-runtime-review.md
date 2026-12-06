# Protocolo 10 — adendo técnico sobre runtime e retenção

Revisor independente: `/root/leslie_lamport_continuation_review` (Leslie Lamport). Data: 2026-12-06.

**Decisão: GO para publicar a fonte prospectiva e executar a segunda CI canônica. Nenhum bloqueador material de fonte permanece nesta revisão. A admissão de inferência continua dependente da nova qualificação canônica, dos pins e do bundle publicado.**

Fonte integrada inspecionada: `ec75337594eada8f466397291ce494af21f81bc0`, no worktree `/workspace/scratch/774e6fc7127d/lean-l99-codemode-followup`. O escopo é o delta após o candidato `11c0ea1b0ae95c85c70470f83211d543a7d99164`. Esta revisão foi somente leitura; não executei novos probes, testes nativos, requisições de modelo ou alterações nos arquivos dos autores.

Os pareceres anteriores permanecem intactos: revisão de fonte SHA-256 `7295188e72baf819d4c24ffc6022f8ede4e9f50e239c1686136f16609bc209ab` e adendo da primeira CI falha SHA-256 `fd8deedcff95adde525c0e812af18020aa8d4fe3690c1ef4d00f0ec2bdab6115`.

## Último achado e fechamento

A primeira versão do novo guard verificava `q.node` e os pins, mas ignorava o novo objeto `q.nodeRuntime` do relatório nativo. Assim, o relatório podia declarar a versão correta junto de um hash de executável divergente, ou omitir o objeto. Esse vínculo era material porque a diferença entre runtimes motivou esta correção.

O commit integrado `ec753375` acrescenta a igualdade integral entre `q.nodeRuntime` e `pins.nodeRuntime`. Li o delta e os três negativos para ausência, versão divergente e hash divergente. Li também `/tmp/l99-codemode-v10-native-node-binding-20261206/binding-mutation.json` e os logs: remover somente essa assertiva reproduziu `Missing expected exception` (exit 1); a restauração exata passou. Os 12 testes focados finais passaram, sem skips. O manifesto da mutação tem SHA-256 `9c6eebd6c655d96573b99d1faab20cfbd0c70c98420c7bf8e39dfe8aba42e5c7`. O achado está fechado.

## Runtime e encerramento

A fonte exige Node `v24.22.3`, executável SHA-256 `acbe4b8d9153b841ed0697cbfc4f93e767386620edb745ab9358306c0a6f31aa`. A CI registra a identidade efetiva antes de rejeitar divergências. O planner vincula identidade, head, workflow, run, relatório oficial e relatório nativo. Preparação, validação do bundle, setup nativo, submissões planejadas e replay verificam o executável efetivo. Os filhos Node usam o `process.execPath` verificado.

Li o programa corrigido `fetch-abort-probe-v2.mjs` e os quatro recibos v2. O booleano e o estado são capturados antes de o fallback fechar os sockets:

| Runtime | Condição | Encerramentos antes do fallback de 800 ms |
|---|---|---:|
| Node 22.17.1 / Undici 6.21.2 | Sem GC explícito | 6/6 |
| Node 22.17.1 / Undici 6.21.2 | Com GC explícito | 0/6 |
| Node 24.22.3 / Undici 7.30.2 | Sem GC explícito | 6/6 |
| Node 24.22.3 / Undici 7.30.2 | Com GC explícito | 6/6 |

Nos 18 encerramentos, o estado anterior ao fallback registra `ended: true`, término esperado e ausência de erros. Os seis casos Node 22 com GC ainda estavam abertos ao atingir o limite. Conferi os hashes contra `/tmp/l99-native-ci-investigation-20261206/investigation-index.json`, SHA-256 `7809a17c6e07ce8c1cc4507a8ed0d380e4eb9e475736e897fbfc282422313307`.

A distinção é compatível com a retenção do objeto Request no fetch de Undici incorporado ao Node 24, examinada nas fontes primárias da revisão anterior. O teste controlado não demonstra GC durante a primeira CI, nem explica o estado interno de shutdown do backend ou a falha histórica do Protocolo 9. O controle da janela de sinais permaneceu inconclusivo; seus 447 registros e `matched: null` não autorizam uma conclusão causal sobre Arborist.

O novo `eventsClosedAt` só recebe timestamp quando `stream.status().ended` comprova encerramento. Timeout conserva `null` e registra separadamente `eventsWaitFinishedAt`. A mutação que restaurava o timestamp falso falhou, e a restauração passou 8/8. O teste permanente de GC usa o subscriber histórico efetivo e observa o estado antes de fechar o servidor. Os limites de encerramento e a rejeição de cleanup forçado permanecem ativos.

## Evidência de worker falho e custos conhecidos

O agregador agora lê `report.json` e `descendants.json` antes de julgar o exit do worker. O exit 1 continua sendo falha; a evidência salva permanece disponível. O teste usa o ZIP real da primeira CI, SHA-256 `ecc344b45596536bbc566315cac1f0b631c32957d6ed6351c099a34969d2c493`: uma requisição sintética e 49 tokens conhecidos são conservados, enquanto observação e total primário continuam não qualificados. Na ausência de relatório, o contador completo fica `null`; os subtotais conhecidos são separados. Todos os controles restantes ficam explicitamente não tentados.

Li o teste, a implementação e os logs de `/tmp/l99-codemode-v10-retention-validation-20261206`: descartar o relatório salvo no worker falho produziu RED; a restauração byte-exata produziu GREEN. O ZIP antigo e seu agregador incorreto permanecem como evidência histórica. Li também o log integrado anterior ao último guard: 52/52 testes, zero falhas/skips; typecheck e structure passaram. O último guard foi verificado nos 12 testes focados mencionados acima.

## Hashes da fonte revisada

| Arquivo | SHA-256 |
|---|---|
| `scripts/observed-output/utility-codemode-v10-plan.mjs` | `c2e46ec6fbb1d5ec60163fdeeffaafec8517fffe35b5529629e358a1e0012e26` |
| `scripts/observed-output/utility-codemode-v10.mjs` | `1a860a36fd186c2807233035d6b9e6168b5e7ffe8be18d622796ebd15d140b70` |
| `scripts/observed-output/utility-client-lifecycle.mjs` | `c36f817d1c04c23910529f79743aed1ac98ef41da004f0cc918f75d6e42b2087` |
| `scripts/observed-output/codemode-followup-qualification.mjs` | `465cfab46655370c2d243d7bc697d82cc5073c33be00553caf67f94d902c9e36` |
| `tests/observed-output-codemode-v10-study.test.ts` | `a3f02f2ab22603f77b09f7bfb5adeb3a11940ff1603994ff360d93e8891c5e35` |
| `.github/workflows/codemode-followup.yml` | `5c41e0b6f1fc4b0e0d4b58409db884a0ea4ab635e0e1a0b125988f22d0b02ae1` |
| `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md` | `99b703d27100327b614ffc22964faf8ade143bba92944c2fa43a470bd87dbf86` |

O contrato de prompts, subscriber SSE, helpers de processo/receiver, cliente histórico, analisador e executor oficial permanecem byte-exatos em relação a `11c0ea1`. A árvore de produção continua `78ee9ba04ac329c27ca20937eb1373f949d84be1`; nenhum arquivo histórico do Protocolo 9 foi modificado.

## Próximo gate

Antes de inferência, a nova CI deverá qualificar o head publicado exato e o executável Node pinado, passar as 19 provas oficiais e os quatro controles nativos (dois normais, malformed e forced), preservando os recibos completos. Será necessário verificar o artefato bruto e ligar esses resultados aos novos pins e ao bundle efetivamente publicado. A primeira CI permanece falha. Os hard stops, a retenção de custos conhecidos e a proibição de retomar a campanha histórica continuam exigíveis.
