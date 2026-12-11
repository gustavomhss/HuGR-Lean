# Conferência final: seleção e taxonomia Muse

**A seleção e a taxonomia concordam integralmente com os recibos reconciliados.** São 64 casos primários: 30 PASS delimitados, 25 FAILs econômicos e 7 inconclusivos no Muse; os 2 FAILs de qualidade Nemotron permanecem primários conforme o seletor congelado. Nenhuma repetição foi combinada entre modelos.

Os cinco arquivos Muse (`summary`, `cases`, `pairs`, `tasks`, `calls`) são idênticos byte a byte entre a reconciliação do worktree e a independente. Os estados dos 62 casos foram recalculados a partir dos pares. O gerador d39f12d04528a8abf202a2abb22c063c3b219038afd63c2b00eeac66e66b1a35 foi executado com saída somente em `audit-final-matrix/final-reviewed`.

## Sete inconclusivos

As variações abaixo são de tokens totais, por repetição, dentro do Muse. Valores negativos são reduções. Não representam uma média entre modelos.

| Caso | Acertos finais original / Lean | Δ r1; r2; r3 | Motivo |
| --- | --- | --- | --- |
| `auto-snapshot-devtools-before` | 3/3; 3/3 | +0,11%; -3,88%; -5,47% | Qualidade final 3/3 nos dois braços; sinais de custo mistos: um aumento e duas reduções. |
| `profile-docker-ps` | 3/3; 3/3 | +1,60%; +1,43%; -0,08% | Qualidade final 3/3 nos dois braços; sinais de custo mistos: dois aumentos e uma redução de um token. |
| `profile-docker-ps-running` | 0/3; 0/3 | -5,36%; -5,13%; -6,05% | O oráculo exige published como objeto; todas as 18 respostas dos dois braços usam lista de um objeto. Os fatos correspondem ao esperado após normalização de forma, mas a nota exata congelada continua 0/3 em cada braço. Sem base correta para qualificar economia. |
| `native-bun-test` | 3/3; 3/3 | -0,57%; +0,58%; +0,51% | Qualidade final 3/3 nos dois braços; sinais de custo mistos: uma redução e dois aumentos. |
| `native-vitest-run` | 1/3; 3/3 | -77,40%; -78,89%; -78,00% | Lean satisfaz o oráculo em 3/3; original satisfaz em 1/3, depois de duas novas tentativas. As divergências incluem elapsed com detalhamento adicional, prefixo v em version e chamadas cortadas por limite de geração. Sem três pares com ambos corretos. |
| `native-npm-run` | 3/3; 3/3 | -5,96%; -2,91%; +0,14% | Qualidade final 3/3 nos dois braços; sinais de custo mistos: duas reduções e um aumento de um token. |
| `native-yarn-run` | 3/3; 3/3 | +4,77%; -0,37%; +0,25% | Qualidade final 3/3 nos dois braços; sinais de custo mistos: dois aumentos e uma redução. |

Cinco casos preservam a qualidade e apresentam sinais econômicos mistos. Os outros dois não satisfazem o requisito de três pares com ambos corretos segundo o formato exato congelado. Isso não constitui regressão de qualidade atribuível ao Lean. No Docker, a divergência é exclusivamente de forma (objeto versus lista) nas 18 respostas; o oráculo não foi relaxado depois da execução.

## Faixas das conclusões Muse

| Conclusão | Casos | Faixa das medianas por caso | Faixa de todos os pares desses casos |
| --- | ---: | --- | --- |
| PASS delimitado | 30 | -47,10% (`profile-node-test`) a -1,10% (`native-tsgo-warm`) | -47,60% a -0,60% |
| FAIL econômico | 25 | +0,20% (`auto-files-directory`) a +344,93% (`native-eslint-foreground`) | +0,18% a +472,12% |

O ganho de cerca de 78% de `native-vitest-run` não entra na faixa de PASS: falta um original correto em duas repetições. `native-eslint-foreground` é FAIL econômico com qualidade final preservada: Lean esgota a primeira geração sem um JSON válido e conclui na segunda; isso ocorre em 3/3. A entrada inicial é igual nos braços (358 tokens), portanto esse caso não exemplifica redução de tokens de entrada.

## Entrada menor, total maior

- Muse: 74 pares em 27 casos têm primeira entrada menor e total maior. Em 59 pares de 22 casos, a entrada acumulada da tarefa também é menor. Todos esses pares concluem corretamente nos dois braços.
- Exemplo simples: JSON estruturado r1, entrada 186→175, saída 328→465 e total 514→640 (+24,51%). Nenhuma recuperação ou nova tentativa.
- Exemplo de recuperação: summarize/read tem entrada inicial 5.053→2.202, entrada acumulada 5.053→9.094 e total 5.250→9.471 (+80,40%) nas três repetições; Lean faz um recall e responde corretamente, sem nova tentativa por resposta errada.
- Os cinco contraexemplos Nemotron continuam no apêndice de sua própria coorte. Seus percentuais não são combinados com Muse.

## Contabilidade e alcance

Muse válido: 414 chamadas, 186 pares, 573.549 tokens de entrada + 388.447 tokens de saída = 961.996 tokens totais; 346.877 tokens de raciocínio são subconjunto da saída. Zero erros de reconciliação e zero tentativas com uso desconhecido nesta coorte.

O arquivo final contém 188 pares primários: 186 Muse e 2 Nemotron. O apêndice retém todos os 75 pares Nemotron. A campanha observou 261 pares contando as coortes separadas; essa contagem não autoriza um percentual agregado de economia. O subtotal administrativo de todo o uso conhecido é 1.238.651 tokens, com quatro tentativas antigas de uso desconhecido.

As 89 linhas da matriz têm 25 PASSs delimitados, 23 FAILs econômicos, 2 FAILs de qualidade, 4 inconclusivos, 1 PASS histórico reaproveitado, 31 controles/apoios fora do crivo de economia e 3 entradas de entrega parciais. Famílias que agrupam casos distintos preservam os estados individuais. Essas contagens não são contagens de compressores.

Os resultados novos qualificam os recortes de replay semântico da apresentação publicada. As entradas de host continuam parciais; não há promoção automática para economia de sessão nativa. `elapsedSeconds` inclui esperas e agendamento do harness/API.

[Artifact bruto Muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), SHA-256 `78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`.
