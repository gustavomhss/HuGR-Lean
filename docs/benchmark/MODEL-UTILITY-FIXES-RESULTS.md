# Resultado da validação focada com Muse Ember

## Conclusão

A coleta da [PR #250](https://github.com/gustavomhss/HuGR-Lean/pull/250) foi
concluída no escopo congelado. **As 54 tarefas dos nove casos candidatos
terminaram corretas: 27/27 no braço original e 27/27 no braço Lean.** A economia
é parcial: cinco casos passaram no critério dos pares concluídos, dois passaram
por devolver o original intacto e dois ficaram mais caros. O histórico inclusivo
de shell, que conserva a interrupção anterior, permanece inconclusivo.

A [continuação no CI Linux](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885173954)
terminou com sucesso. A recontagem offline reproduziu os nove arquivos de
resultado, normalizando somente as raízes absolutas dos caminhos de evidência.
Uma auditoria independente, sem importar o harness ou o reconciliador, refez a
contagem a partir das respostas brutas e reconstruiu os 11 gabaritos dos textos
originais. A revisão separada das buscas conferiu 407 condições sem divergência.

O verde confirma a integridade e a execução das verificações. Os resultados
econômicos e semânticos negativos abaixo continuam negativos. Não houve nova
inferência durante esta auditoria ou mudança de pergunta, gabarito, produto ou
critério depois da coleta.

## Nove casos candidatos

Cada linha reúne três pares. As colunas de tokens são as **somas das três
repetições**; a variação é a **mediana das diferenças percentuais por par**,
Lean em relação ao original. Entrada, saída, raciocínio, buscas e novas
tentativas de resposta entram nos totais oficiais uma vez. Um PASS econômico
exige resposta correta nos dois braços e total menor em cada um dos três pares.

| Caso | Qualidade original / Lean | Tokens original | Tokens Lean | Variação mediana | Resultado congelado |
| --- | --- | ---: | ---: | ---: | --- |
| Eventos corrigidos | 3/3 / 3/3 | 3.495 | 3.425 | −2,39% | PASS delimitado |
| JSON com colisão de referência | 3/3 / 3/3 | 8.680 | 8.556 | Não aplicável | PASS por identidade |
| ESLint foreground | 3/3 / 3/3 | 7.150 | 6.671 | Não aplicável | PASS por identidade |
| Shell com busca literal, pares novos | 3/3 / 3/3 | 15.094 | 13.366 | −11,53% | PASS delimitado; histórico inclusivo inconclusivo |
| Read com busca literal | 3/3 / 3/3 | 16.347 | 16.563 | **+1,32%** | **FAIL econômico** |
| Webfetch com busca literal | 3/3 / 3/3 | 17.773 | 14.943 | −16,00% | PASS delimitado |
| Perfil ESLint explícito | 3/3 / 3/3 | 7.211 | 5.814 | −20,13% | PASS delimitado nesta amostra |
| Tabela estruturada | 3/3 / 3/3 | 1.897 | 1.545 | −19,15% | PASS delimitado |
| JSON sem colisão, controle derivado | 3/3 / 3/3 | 8.219 | 10.258 | **+24,77%** | **FAIL econômico** |

Fonte: [pares completos](../evidence/model-utility-fixes/final/pairs.json),
[classificação por caso](../evidence/model-utility-fixes/final/cases.json) e
[recálculo independente](../evidence/model-utility-fixes/independent/audit.json).

**Contenção por identidade:** JSON com colisão e ESLint foreground devolvem os
mesmos bytes do original. Têm redução de entrada zero. A diferença observada
entre gerações sobre prompts idênticos não é contabilizada como economia do
Lean; o critério econômico é inaplicável nesses dois casos.

**Perfil ESLint explícito:** a observação muda de 724 para 722 bytes, mas a
entrada oficial é de 358 tokens nos dois braços em todas as repetições. A
diferença no total vem da geração, inclusive raciocínio. O PASS segue o critério
congelado desta amostra; não demonstra 20,13% de compressão da entrada nem um
ganho geral do perfil.

**Negativos preservados:** read custa 5.449 → 5.521 tokens nas três repetições.
O controle JSON sem colisão também custa mais nos três pares, embora preserve
os lexemas e responda corretamente. Esse controle deriva do mesmo JSON, com
doze literais de itens alterados de `@1` para `@99`; não é um conjunto de dados
independente. Um agregado favorável não substitui esses vereditos por caso.

## Shell: custo da retomada e custo desde a primeira tentativa

A primeira coleta terminou antes de executar as quatro buscas pedidas pelo
modelo. Essa geração consumiu **1.264 tokens de entrada + 683 de saída = 1.947**.
Ela foi conservada integralmente e o slot foi reiniciado sob o executor de
continuação, conforme o plano publicado antes da nova inferência.

| Shell, repetição 1 | Tokens totais |
| --- | ---: |
| Original | 5.019 |
| Lean, nova tarefa concluída | 4.455 |
| Tentativa Lean interrompida anteriormente | 1.947 |
| **Lean desde a primeira tentativa** | **6.402** |

O novo par economiza 11,24%. O percurso inclusivo custa **27,56% a mais** na
primeira repetição. As outras duas repetições economizam; por isso o resultado
inclusivo é **INCONCLUSIVO**, com sinais mistos. Somando as três repetições,
o percurso inclusivo custa 15.313 contra 15.094 tokens, **+1,45%**.

Esse histórico entre dois limites locais de ferramentas não é outro A/B. Ele
mostra todo o custo necessário para concluir o trabalho nesta campanha, sem
apagar a interrupção. Fontes: [custos inclusivos](../evidence/model-utility-fixes/final/inclusive-pairs.json)
e [histórico da tarefa](../evidence/model-utility-fixes/final/task-history.json).

## Diagnósticos da versão publicada

Estes dois casos não pertencem ao candidato. Usam a apresentação publicada
congelada, com o mesmo Muse, e permanecem separados dos nove casos acima.

| Diagnóstico publicado | Qualidade original / Lean | Tokens original | Tokens Lean | Resultado |
| --- | --- | ---: | ---: | --- |
| Eventos | 3/3 / **0/3** | 3.501 | 54.792 | **FAIL de qualidade** |
| JSON com colisão de referência | 3/3 / 3/3 | 8.535 | 10.588 | **FAIL econômico**, mediana +23,47% |

Nos eventos publicados, o modelo respondeu três ocorrências onde o original
contém quatro. As três tarefas Lean esgotaram três gerações cada; as nove
respostas incorretas, incluindo seis novas tentativas, estão preservadas. Com
a apresentação candidata, as três respostas Lean foram corretas.

O diagnóstico JSON foi correto com Muse nesta rodada, mas mais caro. Isso não
apaga o resultado histórico observado com Nemotron na auditoria anterior.
O [parecer da versão 0.8.0 na PR #248](https://github.com/gustavomhss/HuGR-Lean/pull/248)
continua inalterado. Os 63/66 acertos da campanha completa incluem esses
diagnósticos; a qualidade candidata é 54/54, não 63/66.

## Contabilidade completa

| Medida | Valor auditado |
| --- | ---: |
| Tarefas primárias / pares válidos | 66 / 33 |
| Tarefas reaproveitadas / novas | 6 / 60 |
| Pares v1 reaproveitados / pares v2 novos | 3 / 30 |
| Gerações anteriores / novas | 7 / 75 |
| Gerações totais / IDs únicos | 82 / 82 |
| Tokens de entrada | 148.282 |
| Tokens de saída | 98.088 |
| **Tokens totais da campanha** | **246.370** |
| Tarefas primárias + interrupção histórica | 244.423 + 1.947 |
| Raciocínio, já incluído na saída | 88.605 |
| Cache, já incluído na entrada | 83.692 |
| Tentativas com uso desconhecido / IDs duplicados | 0 / 0 |
| Custo monetário informado pelo provider | 0 em todas as chamadas |
| Buscas executadas / pedidos históricos não executados | 18 / 4 |

Todas as respostas identificam `meta/muse-ember-1.1:free`, provider Meta. A
configuração é única e corresponde ao protocolo: temperatura zero,
`max_tokens=4096`, sem `seed`, sem parâmetro `reasoning` e sem fallback. Cache e
raciocínio são subcontagens; somá-los novamente inflaria o total.

A recontagem encontrou zero erro novo de chamada, zero erro de tarefa, zero
slot não executado e nenhum erro inesperado de integridade. O único erro de
chamada conservado é a interrupção histórica por limite de ferramentas. Um
pedido de ferramenta sem resposta final não foi reclassificado como erro
factual. [Contadores completos](../evidence/model-utility-fixes/final/summary.json).

## Preservação e alcance das buscas

Os 21 arquivos herdados de fixtures e pacotes são idênticos entre os lotes.
Os dois tarballs retidos, os manifests e seus 266 arquivos de distribuição
publicados e 268 arquivos candidatos foram conferidos por hash. O pacote
candidato usado nas duas coletas é o mesmo.

As 18 buscas reais tiveram 12 resultados completos e seis sem correspondência.
As faixas retornam as linhas físicas do original com texto intacto; os bytes de
stdout, do resultado retido e da mensagem enviada na geração seguinte são
iguais. O maior resultado tem 817 bytes, abaixo do limite de 8.192.

Nenhuma dessas 18 buscas produziu truncamento. A indicação de resultado
incompleto é coberta pelos testes separados do produto e suas mutações, não
por essa inferência. Em read, a linha de código 177 aparece literalmente na
linha física 180 da observação, que contém três linhas de cabeçalho; essa
distinção foi preservada. [Auditoria das buscas](../evidence/model-utility-fixes/independent/recall-audit.json).

## Identidade e verificações

| Papel | Commit ou prova |
| --- | --- |
| Versão publicada 0.8.0 | `624da70d48e601b9e602790db987ecf7e57284d3` |
| Auditoria congelada da PR #248 | `fc19ab2459ccaf0d40ac6f663a9174f25298563b` |
| Produto candidato medido | `5364aa31ce0e8c52f0d0954b01f58408fc327458` |
| Executor da continuação | `35cc0c276355fad4d55de43b87a8cb8bb48e5a8f` |
| Primeira coleta e preservação Linux | [48881161840](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48881161840) |
| Continuação e recontagem | [48885173954](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885173954) |

A primeira execução aprovou **176 testes de produto, sem falhas ou skips**, os
14 testes do harness, typecheck, estrutura, build, API dos pacotes instalados e
ESLint em terminais Linux reais. O run terminou vermelho pela interrupção
posterior da inferência; não é apresentado como um run integralmente aprovado.
A continuação aprovou dez testes focados, verificou a identidade do produto,
executou somente os 60 slots pendentes e concluiu a recontagem com sucesso.

Os dois ZIPs e os logs originais estão retidos no repositório. Os nove arquivos
em `final/` são cópias exatas dos resultados do artifact, inclusive os negativos.
Os hashes, os comandos de reprodução e os recibos independentes estão no
[índice de evidências](../evidence/model-utility-fixes/README.md).

O alcance é replay semântico sobre observações instaladas congeladas, incluindo
fixtures controladas, com três pares por caso. Qualidade significa concordância
com o oráculo JSON congelado. A amostra não estabelece economia geral de sessões
nativas ou ganho de velocidade do produto; os tempos incluem API e o
escalonamento do executor.

**Fechamento:** preservação e qualidade candidata aprovadas neste escopo;
economia com dois negativos e uma ressalva inclusiva de shell. A PR permanece
draft para revisão do lead, conforme `AGENTS.md`. Nenhuma release, tag ou merge
faz parte deste fechamento.
