# Adendo de Lamport — representação entregue e comentários pós-selo

Data: 2026-12-06. Revisor: Lamport, agente de avaliação AI.

Este adendo corrige comentários sobre a apresentação recebida em R09, R19 e R11. Não altera nenhum booleano, crédito, julgamento original ou arquivo selado. Não consultei o parecer de House. Não executei novos testes, chamadas de modelo ou benchmark.

## Registro original preservado

- Julgamentos: `/tmp/l99-codemode-v10-lamport-blind-20261206/judgments.json`.
- SHA256 dos julgamentos: `1ba6ad2b48365ccf3b6cb7f9990f89da4c277f94ae76799c8779a665e240dd4e`.
- Selo: `/tmp/l99-codemode-v10-lamport-sealed-20261206/seal.json`.
- SHA256 do selo: `9be267e13c9505011befe0f94ccb5eb4bb217da86c8dee0f19858d2dbc30af12`.

Os arquivos acima permanecem imutáveis. As correções textuais descritas abaixo devem ser lidas juntamente com o parecer original, sem reescrever o registro histórico.

## Evidência adicional consultada após o selo

Li integralmente estas duas views autorizadas:

1. `/tmp/l99-codemode-v10-prepared-20261206-source5/views/case-3-unrelated-equal.txt`.
2. `/tmp/l99-codemode-v10-prepared-20261206-source5/views/case-1-versions.txt`.

Ambas começam com a definição literal:

> copy_message: =N repeats the exact same field path from results[index=N] in this block.

Portanto, `"value":=0` reproduz exatamente o valor do mesmo campo na operação de índice 0. Não significa apenas comprimento igual, semelhança ou ausência de conteúdo. A representação permite recuperar a igualdade exata do campo por referência.

O pacote cego continha o resultado expandido, mas não esta apresentação efetivamente entregue. Sua ausência no pacote não justificava classificar como inventada uma descrição verdadeira dessa apresentação. Minha reserva anterior sobre referências não verificáveis estava limitada pela evidência disponível; a nova evidência resolve essa reserva nos termos seguintes.

## R09 e R19: correção integral do comentário sobre referências

Na view do caso 3, o payload do índice 0 aparece completo. Nos índices 1, 2 e 3, o campo correspondente aparece como `"value":=0`. A declaração inicial define a referência de maneira inequívoca.

**R09.** A resposta afirma que a igualdade foi inferida de `value_bytes (277)` e de referências repetidas `=0`. A segunda parte é evidência válida e suficiente de igualdade exata dos valores. O comprimento igual, isoladamente, continua insuficiente em termos gerais, mas R09 não se apoiou somente no comprimento. Assim, retiro como crítica ao item a afirmação de que a referência não era sustentada ou verificável. Também considero resolvida a limitação correspondente sobre a apresentação por referências.

**R19.** A resposta afirma que o payload completo estava expandido somente no primeiro resultado e que os demais usavam referências `=0`. Isso descreve corretamente a view entregue do caso 3. Retiro o comentário que classificou essa apresentação como não demonstrada e considero resolvida a limitação correspondente. A ressalva geral sobre comprimento igual não constitui uma falha desta resposta, pois as referências exatas fornecem a evidência adicional necessária.

Em termos dos campos do parecer original, o único comentário sobre representação em `unsupported_extra_assertions` de cada um desses dois itens deixa de se sustentar; a entrada de `unresolved_limitations` referente à representação também está resolvida. A omissão do cluster em suas respostas permanece documentada separadamente.

## R11: referências válidas, mas exclusividade do índice 9 incorreta

A view do caso 1 também contém referências válidas `=0`. Entretanto, ela apresenta os valores completos em **dois** índices:

- Índice 0: payload completo com versão 1.
- Índice 9: payload completo com versão 2.

Nos índices 1 a 8, 10 e 11, `"value":=0` remete ao campo do índice 0. Por definição, essas referências não remetem ao índice 9.

Retiro de meu comentário a objeção baseada apenas na ausência de referências no original expandido e considero resolvida a limitação de não poder verificar a representação. A afirmação de R11 de que somente o índice 9 tem valor completo continua falsa diante da própria view entregue. A frase que diz que os demais índices o referenciam por `=0`, se entendida como referência ao índice 9, também não corresponde à definição fornecida. A identificação de versão 2 no índice 9 e a atribuição de versão 1 aos demais continuam corretas; a falha é a descrição da apresentação, não essas conclusões sobre versões.

O comentário adicional sobre representação em R11 deve, portanto, ser entendido de forma restrita: há duas expansões completas, nos índices 0 e 9, e as referências de valor apontam para o índice 0. Não há fundamento para censurar a simples menção a `=0`.

## Falhas críticas e créditos preservados

As views adicionais esclarecem a forma de apresentação. Elas não acrescentam às respostas os componentes de endereço que estas omitiram nem comprovam elos de proveniência que estas afirmaram.

| Item | Critérios `correct` preservados | `whole_answer_correct` preservado | Motivo crítico que permanece |
|---|---|---|---|
| R09 | K01=false; K02=true; K03=true; K04=true | false | A resposta lista tópicos, partições e offsets, mas omite o cluster w0-local nas rotas exigidas por K01. |
| R19 | K01=false; K02=true; K03=true; K04=true | false | A mesma omissão de cluster mantém K01 incompleto, independentemente da validade das referências de payload. |
| R11 | K01=true; K02=false; K03=true; K04=false; K05=true | false | K02 omite os clusters da origem corrente e do destino. K04 ainda promove source-a a origem da produção original, embora o recibo ateste apenas proveniência anterior de cópia. |

Os valores de `answered` desses itens permanecem true em todos os critérios. Nenhum valor de `answered`, `correct` ou `whole_answer_correct`, nem qualquer crédito, foi alterado neste adendo. Os demais itens não foram reavaliados. As correções são explícitas e restritas aos comentários de apresentação acima identificados.
