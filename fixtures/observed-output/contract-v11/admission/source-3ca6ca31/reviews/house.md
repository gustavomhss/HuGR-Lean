# Protocolo 11 — revisão final independente de admissão, lente House

## Decisão

**APROVADO para admissão do pacote concreto abaixo**, exclusivamente para a única matriz prospectiva de 32 submissões finais nativas, no diretório de saída fixo `/tmp/louis100-p11-execution-20261206`. Não identifiquei bloqueador metodológico ou de infraestrutura restante nesse pacote antes da inferência. A aprovação corresponde ao papel de revisor AI independente com lente adversarial de diagnóstico e correção; não representa uma pessoa real.

Este é um recibo de admissão, sem respostas, notas semânticas ou conclusão de desempenho. O resultado do estudo permanece aberto, inclusive HOLD. O encerramento HOLD do P10 e suas evidências continuam imutáveis. A integração posterior deve manter o build histórico desta pesquisa e provar separadamente a exclusão dos reducers Kafka experimentais da ativação padrão, conforme o protocolo publicado.

## Identidade examinada

| Vínculo | Valor |
|---|---|
| Source commit | `3ca6ca31fd295cd8d313da84e31062392cf8b7be` |
| Candidate source tree | `78ee9ba04ac329c27ca20937eb1373f949d84be1` |
| Manifest SHA-256 | `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5` |
| Pins SHA-256 | `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9` |
| Qualification SHA-256 | `343826f43f4b11fe08b83baa3cada2862cb66b30658840df1e8c5f1905ee6d5e` |
| CI ZIP SHA-256 | `35ce1672392fb76dbac0248ec8dfff2e06433aa99c18280e191f6c83982e9300` |
| Task revision SHA-256 | `156bfdd4360adc2afd8d869912a89e20587360d66469cebd72493f5a959e8173` |
| Original corpus manifest SHA-256 | `1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2` |
| Fixed contract SHA-256 | `4c2a6f8a1b0ca42f212d63d1d86d4ef252696e71f706fb2ac6acd6b52832a86d` |
| CI | `47709155193`, attempt `1`, Linux, push, completed/success |
| Fixed output | `/tmp/louis100-p11-execution-20261206` |

Pacote lido em `/workspace/scratch/0bf89586e39f/p11-study/fixtures/observed-output/contract-v11/admission/source-3ca6ca31`, com bundle `prepared/` e identidade oficial em `review-input.json`.

## Trabalho independente e evidência material

Li `AGENTS.md`, `PLAN.md`, os tipos e a regra de spans, o protocolo P11, os dois sistemas e seu contrato fixo, a revisão prospectiva comum, as limitações, a proveniência do corpus, os pedidos e resultados nativos dos quatro casos, o oráculo independente e os módulos de planejamento, preparação, execução, admissão, observação, lifecycle, contabilidade e grading relevantes. Não li a outra revisão final. Não modifiquei fonte nem chamei modelo, provedor, produtor Kafka ou cliente OpenCode nesta revisão.

Uma leitura independente por Python do ZIP comprovou os 386 arquivos, 4.531.820 bytes descompactados, correspondência integral com o índice e os arquivos locais extraídos, sem entradas adicionais ou divergentes. As cópias externas de manifesto, pins e qualificação são idênticas às de `prepared/`; `qualification.json` é idêntico ao `native/report.json` do arquivo CI. Comparei os 70 arquivos selecionados nos pins diretamente com `git show HEAD:<path>`. O commit e a árvore `HEAD:src` conferem.

Executei apenas validações locais sem inferência: `validateBundle`, `verifyCIRecords` e `verifyQualificationMembers` sobre os bytes finais. Passaram a inventariação de 248 assets, a reconstrução dos 32 prompts, as condições, as configurações, os sistemas, a revisão de tarefa, o build candidato e a reanálise dos quatro controles nativos. A verificação recompôs as vistas pelo candidato fixo e usou o oráculo separado para reproduzir integralmente os três textos alterados. O singleton manteve os bytes originais.

A qualificação retida contém 54 testes de fonte aprovados e cinco testes de grading aprovados. A mutação do gate que bloqueia submissões após observação inválida teve saída 1; após restauração byte-exata, o mesmo teste teve saída 0. Os logs e seus hashes estão no ZIP verificado. Os controles nativos `normal-current`, `normal-explicit`, `malformed-explicit` e `forced-current` tiveram uma requisição sintética cada, com 42 tokens de entrada e sete de saída declarados pelo fixture. Esses números qualificam contabilidade, sem representar custo ou desempenho de inferência real. Reconciliam-se o pedido HTTP sintético, SDK, SSE, export, sessão e recibos de processos.

Também revalidei em leitura a árvore local completa das dependências nativas: 3.649 arquivos, hash `dcfee6d3907ff6ca8737997b0b11fddbe4fec498b86bdafe86f74eed668882db`; o runtime npm confere com seu hash `de5b2ac2203960d9aec33385c5b10a8589128b0685709713a9067c9f9fb0e596`. Usei o Node oficial cujo hash é `a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01`, em `/tmp/l99-node24-official-runtime-20261206-uy3cxdo6/node-v24.22.3-linux-x64/bin/node`. A tentativa inicial de verificação pelo Node padrão do workspace, embora também v24.22.3, foi corretamente recusada por hash diferente antes de qualquer processo nativo ou inferência. Isso confirma que a igualdade de versão não substitui o pin de executável.

## Diagnóstico dos requisitos comuns e do corpus

Os contratos foram fixados antes da captura, e a revisão de tarefa é prospectiva, explícita e aplicada igualmente aos quatro braços. O caso 2 passou a pedir preservação dos tipos observados de endereço; o caso 4 passou a pedir atomicidade. No caso 1, a distinção sustentada entre proveniência histórica e recibo atual permanece crítica, sem tornar uma citação textual do warning ou um field path requisito crítico retroativo. O bundle final contém essas alterações e seus vínculos; chamadas, resultados, fatos esperados e sistemas permanecem os previstos.

As quatro tarefas têm requisitos visíveis e fatos disponíveis nos limites do respectivo pedido e resultado. O caso de versões conserva três revisões e separa endereço atual, destino escrito e cabeçalhos antigos; fanout conserva erros nos índices 0 e 3 e duas cópias bem-sucedidas da mesma ocorrência, sem inventar recibo para os erros; os cinco valores iguais representam três ocorrências de origem distintas; o preview conserva `applied: false`, os zeros numéricos e a nota explícita de que nada foi escrito. Nenhuma pergunta exige inferir cluster de origem ausente no pedido a partir do setup. Null presente e campo ausente permanecem distinguíveis. Esses são controles de especificação e preservação, sem nota de resposta de modelo.

A pista semântica no payload está mantida e sua repetição foi conferida no bundle final:

| Caso | Native | Lean |
|---|---:|---:|
| Versions | 8 | 3 |
| Partial fanout | 2 | 1 |
| Equal occurrences | 5 | 1 |
| Singleton preview | 1 | 1 |

A diferença de repetição e saliência limita a interpretação do contraste Native/Lean. Os dados são capturas nativas controladas com pistas, não uma amostra natural de produção. Os prompts current/explicit dentro de cada representação são byte-idênticos por caso, exceto pelo sistema definido para a condição. Nenhum mecanismo isolado do contrato explícito pode ser atribuído apenas a essa comparação. A limitação está declarada antes de resultados; retirar a pista ou substituir casos agora descaracterizaria o corpus fixo autorizado.

## Gates que sustentam a admissão

A matriz é exatamente quatro casos por quatro condições por dois trials. A ordem latina e sua inversão, o cap de 4.096 tokens de saída, 300.000 ms por workflow com reserva de 10.000 ms para cleanup e espaçamento mínimo estão fixos. Cada slot usa uma sessão nova, sem histórico e sem ferramentas. O runner não oferece reparo, troca de casos, retomada ou retry pelo operador. Um stop conserva os slots restantes como não tentados; 32 é orçamento de submissões, não evidência de 32 requisições HTTP subjacentes.

A configuração fixa Nemotron 3 Ultra free via OpenRouter, provider Nvidia, `only: [nvidia]`, `allow_fallbacks: false` e preço máximo zero para prompt, completion e request. Metadados públicos e nativos estão vinculados. O setup real exige metadados idênticos, configuração e agente efetivos idênticos, nenhum tool e entrega do sistema correto. Os controles verificaram o corpo HTTP sintético com esses parâmetros; a observação real verifica a identidade respondente e custo SDK quando informado. Nenhuma indisponibilidade autoriza rota substituta ou probe adicional.

A admissão e cada preflight verificam os bytes congelados, runtime, cliente e dependências. A observação exige sessão vazia, inventário SDK reconciliado com SSE/export, identidade dos spans, entrada e saída inclusivas, modelo/provedor previstos e encerramento comprovado dos processos possuídos. O cleanup fecha primeiro os eventos, mantém o receptor até o backend fechar e impõe limites de drain. SIGKILL, filho remanescente, pipe herdado não comprovado, falha de rota, contabilidade desconhecida, interrupção ou alteração de congelados bloqueiam os slots seguintes. O controle forçado demonstrou essa parada com preservação dos 49 tokens sintéticos conhecidos e total completo desconhecido.

Resposta malformada, quando a observação é qualificada, continua como custo e texto para grading; não dispara reparo. Totais desconhecidos não viram zero, e duplicação de spans é tratada pela identidade real. O campo de contagem HTTP continua desconhecido, e custo SDK zero não é afirmado como auditoria independente de cobrança.

O grading futuro conserva os 32 slots, o texto bruto, o original, a representação entregue e o contrato público; separa correção comum, whole-answer, alegações extras, unknowns honestos, qualificação de observação, crédito e compliance adicional. A ocultação administrativa e seu limite estão documentados. Cada revisor sela os próprios bytes antes de comparação; divergências exigem resolução explícita preservando os originais. Schema e pointers não substituem semântica.

## Limites do aceite

A aprovação liga-se somente aos hashes e ao output fixo acima. A segunda revisão final independente e a validação conjunta continuam sendo gates do runner, já definidos pelo protocolo. Não há alteração de orçamento, nova campanha ou dispensa de stop. A aprovação não conclui utilidade: qualquer aplicação de Lean continua sujeita à preservação, todos os critérios críticos nos dois trials, comparação de correção/follow-up e economia mínima prospectiva de 20% dos tokens completos no mesmo contrato. Falha de Native não resgata falha de Lean. Sucesso condicionado ao contrato explícito permanece limitado a esse contrato e a estas tarefas controladas; os erros históricos permanecem relevantes à decisão do produto.

**Bloqueadores de admissão remanescentes identificados nesta revisão: nenhum.** No encerramento da revisão, o diretório de execução fixo ainda não existia. Esta revisão realizou zero chamadas de modelo e zero chamadas de provedor.
