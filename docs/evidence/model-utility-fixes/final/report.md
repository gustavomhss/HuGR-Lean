# Continuação da validação focada

São 11 casos: nove candidatos e dois diagnósticos da publicação. Os pares são inteiros: três pares v1 sem ferramentas reaproveitados e até 30 pares v2. Nenhum par mistura revisões.

Campanha completa: 82 chamadas, uso conhecido {'input': 148282, 'output': 98088, 'total': 246370}, tentativas sem uso completo: 0.
Raciocínio e cache são subconjuntos dos totais oficiais e não são somados novamente. A interrupção v1 de shell Lean r1 custa 1.947 tokens (1.264 entrada + 683 saída), permanece no ledger e é incorporada ao custo inclusivo desse percurso.

A classificação principal usa os pares concluídos. O custo inclusivo mostra também o reinício entre limites de ferramentas distintos; não é outro A/B nem prova de economia em uma sessão nativa completa. Contenção por identidade não tem meta de economia.

Qualidade significa aderência ao oráculo JSON congelado. Uma primeira resposta que solicita ferramentas não equivale a uma resposta factual errada: o JSON registra initialCorrect, firstAnswerCorrect e correct separadamente. Tempos incluem o escalonamento do harness e não medem aceleração nativa.

| Caso | Seleção | Resultado dos pares | Correto nativo/Lean | Pares válidos | Mediana do total | Resultado com custo inclusivo |
| --- | --- | --- | --- | ---: | ---: | --- |
| structured-events | candidate | PASS delimitado | 3/3; 3/3 | 3/3 | -2.39% | PASS delimitado |
| native-curl-json-lexemes | candidate | PASS contenção por identidade | 3/3; 3/3 | 3/3 | -1.31% | PASS contenção por identidade |
| native-eslint-foreground | candidate | PASS contenção por identidade | 3/3; 3/3 | 3/3 | +0.17% | PASS contenção por identidade |
| summarize-shell-recall | candidate | PASS delimitado | 3/3; 3/3 | 3/3 | -11.53% | INCONCLUSIVO |
| summarize-read-recall | candidate | FAIL econômico | 3/3; 3/3 | 3/3 | +1.32% | FAIL econômico |
| summarize-webfetch-recall | candidate | PASS delimitado | 3/3; 3/3 | 3/3 | -16.00% | PASS delimitado |
| profile-eslint | candidate | PASS delimitado | 3/3; 3/3 | 3/3 | -20.13% | PASS delimitado |
| structured-table | candidate | PASS delimitado | 3/3; 3/3 | 3/3 | -19.15% | PASS delimitado |
| native-curl-json-no-collision | candidate | FAIL econômico | 3/3; 3/3 | 3/3 | +24.77% | FAIL econômico |
| structured-events-published | published-diagnostic | FAIL de qualidade | 3/3; 0/3 | 3/3 | +1459.13% | FAIL de qualidade |
| native-curl-json-lexemes-published | published-diagnostic | FAIL econômico | 3/3; 3/3 | 3/3 | +23.47% | FAIL econômico |

## Shell Lean r1: todos os custos até o desfecho

Custo nativo: 5019; Lean inclusivo: 6402 (inclui 1.947 tokens interrompidos; +? indica subtotal sem desfecho válido). Estado: custo maior. Par final válido: True; ambos corretos: True.

[Todas as chamadas e erros preservados](calls.json) · [Pares por revisão](pairs.json) · [Custos inclusivos por par](inclusive-pairs.json) · [Interrupção original](task-history.json) · [Contadores completos](summary.json).
