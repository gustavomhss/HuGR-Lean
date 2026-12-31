# Encerramento parcial: benchmark de engenharia real #315

**Configuração interrompida intencionalmente. Não é resultado comparativo do Lean.** Planejados 72 experimentos scored em seis bugs reais; executamos um bloco pareado de quatro (4/72) e o piloto separado de quatro (4/4, excluído). Restam **68 scored nunca iniciados**, preservados. O usuário foi informado e a configuração foi interrompida após o primeiro bloco: nenhuma nova inferência, retentativa, troca de modelo ou nova campanha autorizada.

## O que aconteceu

O agente-modelo sob o harness congelado **não tentou editar nenhum arquivo** em oito tentativas. Os testes e a edição funcionaram no controller offline (28 reparos roteirizados, quatro adapters × sete tarefas, e oracles independentes); no entanto, o modelo real escolheu somente navegação/leitura/busca, exceto uma execução de repro + recall no piloto RTK. O primeiro bloco consumiu orçamento lendo repetidamente e nunca executou os testes públicos, nunca acionou um resultado de comando transformável e nunca usou recall. Não houve erro de ferramenta ou de infraestrutura nas oito tentativas. Reexecução independente dos oito candidatos reproduziu o mesmo conjunto de falhas do baseline, sem diferença de grade.

**A falha observada está na combinação de agente, modelo e interface de execução, não pode ser atribuída a um produto de tratamento de contexto.** A prova de funcionamento offline não identifica qual componente levou o modelo a não editar. Demonstrou que os mecanismos de edição/teste/grade estavam acessíveis e funcionavam; não que o modelo os escolheria.

### Resultado scored (um bloco congelado, bug real Orchestra #2047)

O problema original é uma rejeição de hunk inexistente que trava a recuperação da sessão. O baseline tinha 26/29 testes passando e três falhando; o transplante da correção histórica apenas de fonte passa **29/29**, incluindo a continuação após rejeição, preservação de arquivos antes da escrita e o corpus do parser; typecheck passa. Todos os quatro candidatos deixaram o baseline intocado, e o grader externo pós-agente e o regrade independente confirmaram 26/29, três falhas, nenhum novo skip, typecheck verde.

| Braço | Gerações | Tokens conhecidos | Edit calls | Arquivos modificados | Testes públicos acionados | Transformações/recall | Tarefa resolvida |
|---|---:|---:|---:|---:|---:|---:|---:|
| Raw | 18 | 307691 | 0 | 0 | 0 | 0/0 | não |
| RTK | 18 | 301785 | 0 | 0 | 0 | 0/0 | não |
| Lean CLI | 17 | 325521 | 0 | 0 | 0 | 0/0 | não |
| Lean MCP | 16 | 328621 | 0 | 0 | 0 | 0/0 | não |

69 gerações, **1.263.618 tokens** conhecidos, nenhuma chamada com usage ausente, custo reportado $0. Os quatro terminaram no limite acumulado de 300.000 tokens; o limite é conferido **entre** gerações, portanto o último request pode ultrapassá-lo até parar. A sequência congelada foi Raw→RTK→Lean MCP→Lean CLI no mesmo runner, snapshot e instalação. Gate inicial autenticado 171/1000 gratuitos restantes, reserva 80, NVIDIA versão exata 20260807 NVFP4, preço zero, sem fallback. Não houve segundo bloco. A única tarefa scored é uma amostra de um bug e uma repetição; os outros cinco bugs e as demais repetições não foram executados.

### Piloto independente (não pontuado, Lean #294)

Bug real: publicação de PID visível antes de escrever os bytes; controles do oracle com três modos. O baseline falha 3/3, referência passa 3/3. Em todas as tentativas do piloto o candidato foi a árvore intacta, oracle 0/3 e regrade independente idêntico (marker visível durante write). Todos finalizaram naturalmente, sem editar.

| Braço | Gerações | Tokens conhecidos | Edit calls | Testes públicos | Transformações/recall | Tarefa resolvida |
|---|---:|---:|---:|---:|---:|---:|
| Raw | 5 | 76842 | 0 | 0 | 0/0 | não |
| RTK | 13 | 199861 | 0 | 1 (repro falhou) | 1/1 | não |
| Lean CLI | 3 | 23447 | 0 | 0 | 0/0 | não |
| Lean MCP | 6 | 80630 | 0 | 0 | 0/0 | não |

27 gerações, 380.780 tokens conhecidos, $0 reportados. RTK demonstrou recuperação nativa exata de seu resultado compactado, mas não houve edição. O piloto passou a integridade (regrade, ferramentas acessíveis, start/outcome), **não foi usado para trocar o modelo ou escolher vencedor**. A autorização subsequente limitou scoring ao primeiro bloco para verificar se o comportamento persistiria.

Somando piloto e scored, **96 gerações, 1.644.398 tokens conhecidos, $0 reportado, 0/8 correções, 0 tentativas de edição, 0 falhas de ferramenta/transporte**. Não são 8 scores: apenas quatro estão no plano scored; o piloto não é pooled. Os 68 restantes estão intactos.

## Por que não interpretar tokens como eficiência

Os braços não resolveram nenhuma tarefa. Tokens por tarefa resolvida são indefinidos; comparar quantidade de leitura de uma implementação inexistente não mede eficiência de engenharia. As ferramentas de fonte foram comuns em todos os braços. Nenhuma condição no bloco scored chegou ao comando que seria tratado por Lean/RTK — a variável de interesse não teve exposição mensurável. O usuário queria eficiência em trabalho resolvido, não custo de leitura até o limite. Não existe base causal para dizer que Lean é superior ou inferior ao Raw, RTK ou MCP. Nenhuma alteração de produto é recomendada.

Em contraste, a qualificação **sem modelo** [51899502937](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51899502937) provou sete tarefas × quatro adapters, edição real, execução real, oracle em sandbox independente, negação de leitura/escrita oculta, nenhum acesso à rede/credencial, e no-op rejeitado. No TSX de regressão após a correção conhecida, Lean CLI/MCP reduziram saída JSON reference de ~2572 a 123 bytes e TAP admission de ~4744 a 407 bytes com recuperação integral verificada. Isso é capacidade da ferramenta em uma execução controlada, **não** ganho modelado de produtividade. Bun/Python não admitidos permanecem passthrough. Os seis alvos foram qualificados base-falha/referência-passa em [51898983267](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51898983267): 29/29 patch, 61/61 Responses, 9/9 contexto, 17/17 Genesis, 23/24 JSON (um skip histórico preservado), 78/78 TAP, typechecks previstos verdes; piloto 3/3.

## Próximo caminho prático (não iniciado)

1. Não repetir essa mesma configuração. Preservar os resultados e os 68 slots não iniciados; nenhuma troca de modelo dentro do estudo.
2. Em outro estudo, mediante acordo do usuário, escolher um **agente de engenharia que realmente edite e teste** (modelo com capacidade de tool use para código, harness familiar de edição como apply_patch ou integração nativa; modelo/rota/orçamento de custo explicitamente acordados). Isso é mudança material, não um conserto retroativo de #315.
3. Antes de alocar dezenas de scores, congelar uma tarefa piloto **nova, independente e não pontuada**. Exigir pelo menos uma correção genuína com diff não vazio e teste externo passando, public test realmente executado e tratamento de contexto efetivamente exercitado. Validar a mesma competência/integração operacional no harness comum, não selecionar braço vencedor por piloto. Se houver falha, reportar o limite e parar; não consumir a quota em leitura sem trabalho. Somente após esse gate e novo preregistro, usar uma matriz pareada em tarefas distintas, variando apenas a camada de contexto e contabilizando custo de todas as tentativas inclusive fracassos.
4. O pack de bugs reais e os oracles qualificados podem servir de referência para desenho futuro (com casos piloto independentes e novos IDs); não reclassificar, substituir ou repetir os oito resultados existentes. Não afirmar que o atual modelo é inerentemente incapaz: o dado é que **esta combinação** não editou sob as condições do teste.

## Evidência, integridade e preservação

- PR [#315](https://github.com/gustavomhss/HuGR-Lean/pull/315) draft, base `d0518999bdf4c6414a072c5cf52c20af04e8bb92`; controle congelado `037a6db9b7e6fd2725fb88030fdf7562f850560c`; [preregistro](collection.md). Pack SHA256 `ba0609d071798bd119f9cae89d56246f7cf241b47346dd0f89546e19c0ab46b7`; agenda `34c187fe1a534dfbb01fcdeba5c4d08e946981969ee9f6813448a49b9235bc6d`. 
- Fake journal [51900421209](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51900421209) e [51900710111](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51900710111): 8 starts, 7 outcomes, 1 orphan deliberado, cold resume só intocados. Não contam como modelo.
- Piloto [51901008788](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51901008788), report ZIP 17892934566 SHA256 `b974497fdedf4416151f11e1971a2d35a3c031cc4114bd2348e0133108857d91`, checkpoint `b8d8039a7970dbe41db83a72d750bc4fac08beb5c974ddce0615b31fb4355d58`. Auditoria secretless [51902293549](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51902293549), artifact 17894267507 SHA256 `5c337b97af82e84e154c5e6a87bd4f1f86d74b08812b5e55e3ec4557a184bdfe`, regrade de cada candidato idêntico.
- Scored [51902567413](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51902567413), report ZIP 17894599877 SHA256 `7439de985a2fa2468234104085b8a88d3c50aa78c6036456ea2bf7063d50ef10`; checkpoint **`fdb51188b39dcab9426d6086458431d8fb19a8bb14ee6116615eb6a3d40336fe`**, next nunca iniciado `engineering-v1-orch-response-accounting-r1-rtk`. Auditoria secretless independente [51904747519](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51904747519), artifact 17894683116 SHA256 `a962be52067eeffca97bf51d85084235af58928b8ea77169bdaddd2ab1e6f17c`, todos quatro regraded no mesmo oracle, integridade True.
- Árvore de coleta final `fe517db07f36386304fed22bb39d12586ca26753`, árvore Git `04da450c6f1cf40af42d23ccfb9dc3f40801c39f`. Após auditoria independente em commit `be7ff0dc1f89ee3d830055a18f2a6eb9a7b3e1f8`, restore **fast-forward, sem force**, commit `fe4c793e8f7260a6afc595f3113bc39d063a4d61` aponta exatamente à mesma árvore. CI final só verifica dados e esse restore, sem disparar collection; as adições seguintes são documentação/artefatos sanitizados e a rotina de verificação, não mudanças ao controle, protocolo, prompt, schedule, grading ou coleta.
- [Dados de tentativa](results/attempts.csv), [ledger scored 72 slots](results/scored-ledger.csv), [regrade do piloto](results/pilot-audit.json), [regrade do primeiro bloco](results/first-block-audit.json), [manifesto de 85 artifacts](results/artifact-manifest.csv), [checksums](results/SHA256SUMS). `cd docs/benchmark/engineering/results && sha256sum -c SHA256SUMS`. Os JSONs são cópias verificadas dos artifacts de auditoria, sem resposta bruta/argumentos/raciocínio/credenciais. O manifesto preserva também os runs de qualificação bloqueados. Métricas versionadas são duráveis; os ZIPs de journals e inputs/pins de Actions expiram conforme manifesto (até 26/03/2027). Replay independente integral exige acesso aos ZIPs e refs públicos pinados. Revisão independente confirmou o mesmo outcome, não executou modelo.
- #311–314 preservados; sem merge, release, npm, site, Mac ou produto. Nenhuma nova campanha até a decisão do usuário.
