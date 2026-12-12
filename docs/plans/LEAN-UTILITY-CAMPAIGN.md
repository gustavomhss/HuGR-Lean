# Fechamento da campanha de utilidade do HuGR-Lean

**12 de dezembro de 2026 — America/Sao_Paulo. Candidato em draft para revisão.**

Esta é a continuação da campanha iniciada na [PR #248](https://github.com/gustavomhss/HuGR-Lean/pull/248), com correções e experimentos nas PRs #250, #251 e #252. O objetivo permanece: avaliar a utilidade da superfície entregue do Lean, reaproveitar as provas que realmente se aplicam e corrigir defeitos observados. O piloto de reparo e o exemplo TAP são partes dessa campanha; nenhum deles substitui sua matriz.

**O candidato de correções está delimitado.** A investigação foi reconciliada em todas as **89 linhas e 112 entradas de inventário**, preservando os resultados originais. O fechamento técnico usa a validação Linux da PR; a próxima decisão é a revisão desse candidato. Não há outra coleta de modelos programada.

## O resultado que o produto deve entregar

Consolidar sucessos e progresso repetitivo; manter erros e detalhes de diagnóstico como saíram; tornar clara a informação necessária ao próximo passo. Consultar o original, inclusive inteiro e desde o começo, é funcionamento normal. O custo dessa consulta continua na conta. A [direção do produto](LEAN-NOISE-EDITOR.md) não exige economia de 70% em cada caso e não transforma resultados pequenos, nulos ou negativos em novas rodadas obrigatórias.

A disponibilidade do original segue o contrato real de cada rota. As novas apresentações com perda precisam armazená-lo antes da substituição. A existência de RawStore em uma API não estabelece retenção em toda rota nativa.

## O que entra no candidato

Fonte de integração: [`cf8b675d7537a1420b3560463bd4381052ecc404`](https://github.com/gustavomhss/HuGR-Lean/commit/cf8b675d7537a1420b3560463bd4381052ecc404). Os hashes, vínculos de continuidade e verificações estão no [recibo de integração](../evidence/model-utility-campaign/integration.json).

| Correção mantida | Comportamento e prova aplicável |
| --- | --- |
| Eventos estruturados | Cada ocorrência permanece uma linha completa, inclusive duplicatas consecutivas; provas delimitadas de #250. |
| Colisões no JSON nativo | Preserva o original quando um literal colide com um identificador de referência; mantém a gramática estabelecida em #250. |
| ESLint em foreground | Preserva a transcrição completa, incluindo a quebra de linha final; contenção por identidade é um resultado válido. |
| Busca no original | Mantém busca literal limitada, leitura completa e por linhas nas entradas de recall que a oferecem. |
| Composição da apresentação | A API explícita não corta novamente uma apresentação especializada já aceita; conserva armazenamento, recibo e fallback onde necessários. |
| Falhas TAP | Preserva TAP incerto ou não suportado; no formato flat Node TAP admitido, omite apenas sucessos silenciosos e mantém blocos de falha e contagens literais, com recuperação verificada. |

As correções de composição e TAP pertencem à API explícita de resumo e à fábrica pública existente. Não acrescentam interceptação nativa, novo host ou alteração de argv, permissões, sinais ou descritores.

## O que foi retirado

Quatro experimentos posteriores a #250 estavam descritos como não promovidos, mas continuavam ativos no código da pilha. Foram retirados do candidato:

| Experimento | Disposição atual |
| --- | --- |
| Usar metade do orçamento na leitura parcial | Restaurada a função publicada: prefixo de linhas consecutivas usando o cap configurado inteiro. |
| Mapa de navegação para leituras JS/TS | Removido o helper e seu uso na apresentação; permanecem leitura normal e recall. |
| Constantes compostas nas linhas JSON | Restaurados os três arquivos da representação de #250, com o guard de colisão. |
| Prefixos de timestamps, âncoras inteiras e cópias de strings no JSON | Mesma restauração; não há ampliação posterior da gramática neste candidato. |

A retirada é uma decisão de escopo e direção do produto, não um novo diagnóstico de corrupção desses formatos. Implementações, respostas e resultados anteriores continuam nos respectivos commits e recibos. Os testes exclusivos dos recursos retirados foram removidos; controles de colisão, lexemas, limites, linhas completas, armazenamento, composição e TAP permanecem.

## Matriz completa e resultados que continuam valendo

A [matriz legível](../evidence/model-utility-campaign/MATRIX.md) mantém todas as 89 linhas. O [registro estruturado](../evidence/model-utility-campaign/matrix-current.json) também conserva o vínculo das 112 entradas: 107 mapeadas para linhas e cinco exclusões de pesquisa. São contagens sobrepostas, não 112 funcionalidades independentes. A auditoria original selecionou 64 casos principais e 15 entradas de execução; casos, linhas e entradas não são denominadores intercambiáveis.

Os estados históricos por linha permanecem: 25 PASS delimitados, um PASS reaproveitado, 23 falhas econômicas, duas falhas de qualidade, quatro inconclusivos, três parciais e 31 fora do crivo de economia. Os estados por **caso** são outros: 30 PASS, 25 falhas econômicas, duas falhas de qualidade e sete inconclusivos. Nada foi convertido em PASS pela retirada de um experimento ou por CI verde.

Cada linha recebe uma disposição atual separada. Para `summarize-read`, o renderer volta ao publicado, conservando a recuperação ampliada; para `nativo-curl`, volta a #250 com a correção de colisão. As demais 87 linhas mantêm a lógica dos vínculos anteriores, com fonte final identificada. Há ainda efeitos condicionais de composição em 25 linhas e de seleção de filho ESLint em cinco gerenciadores. Um arquivo de perfil inalterado não prova sozinho a igualdade de todas as suas formas de entrega.

## Evidência concreta de apresentação

O [antes/depois TAP já concluído](../evidence/noise-editor-tap/README.md) usa saídas reais retidas, sem preencher artificialmente o log para aumentar uma porcentagem:

| Captura | Original → apresentação | O que demonstra |
| --- | --- | --- |
| Suíte com 173 testes aprovados, 1.052 linhas | 38.561 → 7.623 bytes, redução de 80,23% | Comportamento já existente em saída ruidosa; não é ganho novo atribuído à correção TAP. |
| Suíte com três falhas e dois sucessos, 243 linhas | 10.895 → 10.615 bytes, redução de 2,57%, incluindo recibo | A correção retira somente os sucessos silenciosos. Falhas dominam esse log e permanecem literais; o original é recuperável. |

O manifesto antigo identifica o pacote e a árvore de `ec87ed8`; ele permanece histórico. O recibo atual vincula a continuidade de TAP/composição e a validação do novo candidato, sem trocar o hash daquele pacote. Um replay independente de um erro real fora de TAP também preservou seus dois trechos de erro integralmente; essa observação não motivou nova correção genérica nem prova todas as gramáticas.

## Limites explícitos da conclusão

- As medições #248, #250, #251 e #252 pertencem às tarefas, fontes, modelos e limites originais. Nenhuma é uma previsão econômica do pacote final restaurado.
- No piloto de reparo, as seis tentativas atingiram limites: houve um reparo de código verificado e nenhuma resposta final completa. O aumento observado de 40,10% mede consumo até esses limites; não é custo de trabalho equivalente concluído nem estimativa isolada do filtro de logs ruidosos.
- A prova de uma API instalada não qualifica uma implantação nativa nova. As rotas nativas mantêm seus próprios limites de host, produtor, configuração e recuperação. O JSON nativo de curl não é um arquivo byte-exato dos espaços do original e não ganhou RawStore por esta campanha.
- Os 317 registros de geração e 3.136.731 tokens conhecidos do acompanhamento #250–#252 não são o total da campanha original. #248 tem contabilização própria, incluindo quatro tentativas sem uso conhecido. Não se somam porcentagens de coortes diferentes nem se converte ausência de uso em zero.
- Nenhuma chamada nova de modelo foi feita neste fechamento. Os coletores concluídos estão desativados na cópia de workflows deste candidato; isso não modifica retroativamente workflows nos commits ou branches históricos.

## Critério de encerramento

O [índice de evidências](../evidence/model-utility-campaign/README.md) reúne a matriz, três revisões independentes preservadas, fonte final, restaurações e verificações. A conclusão do gate deve ser conferida nos checks Linux do head final na [PR #252](https://github.com/gustavomhss/HuGR-Lean/pull/252). Eles devem cobrir o produto integrado, o pacote instalado, recuperação e os executores offline, com inferência desativada. Este documento não antecipa o resultado desses checks.

Com esses registros, o trabalho fica pronto para revisão do candidato delimitado. Resultados negativos ou inconclusivos não exigem repetição para mudar de sinal; limites sem uma nova alegação de produto não viram automaticamente backlog. Merge, publicação e eventual ampliação futura de comportamento são decisões posteriores. Não fazem parte deste fechamento.
