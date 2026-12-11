# Continuação declarada após interrupção do provedor

Este adendo é publicado **antes das novas chamadas**. O protocolo, plano,
executor `run.py`, casos, perguntas, respostas esperadas e recibos da primeira
execução permanecem intactos. Não muda o critério de aprovação.

## Resultado já observado e preservado

[Run 48846859804](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804),
[artifact 16555378173](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173),
SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67`:

- 20 tarefas completas, correspondentes à primeira repetição dos dez casos
  estruturados, e uma tentativa de `auto-cli-ps/r1-native` interrompida por HTTP
  502 da Nvidia. Foram 23 requisições, 22 respostas com uso conhecido.
- Subtotal conhecido: input 7.686 + output 1.147 = **8.833 tokens**. O uso da
  tentativa HTTP 502 não foi informado; não equivale a zero.
- `structured-events/r1`: original correto em uma chamada, total 546; Lean
  incorreto após três chamadas, total 1.497. A entrada inicial caiu 459 → 306;
  a entrada acumulada subiu 459 → 1.281. Este negativo continua no julgamento.
- O executor parou na primeira falha conforme o protocolo original. Não houve
  retry HTTP, troca de modelo ou substituição de resposta.

## Escopo da continuação

[`continuation-plan.json`](../evidence/model-utility-080/continuation-plan.json)
lista **346 slots ainda não tentados**, na ordem original. Exclui os 20 slots
completos e os seis slots de `auto-cli-ps`, incluindo o único já tentado.
A falha de `ps` permanece bloqueada, com cinco slots não executados. Os pares
de eventos restantes já pertenciam ao desenho original e não apagam o primeiro.

O executor separado `continue.py` importa as funções do `run.py` congelado.
Mantém a mesma tarefa, modelo, provider, prompt, seed por repetição, AB/BA,
ferramentas, limite de três chamadas por tarefa e juiz. O plano fixa os hashes
dos dois executores, dos casos e do ledger anterior; também retém os 22 IDs de
geração anteriores para detectar reutilização.

## Mudança operacional declarada

Uma nova resposta HTTP **502, 503 ou 504** bloqueia o caso e preserva sua
tentativa, inclusive todo uso conhecido e a marca de uso ausente. Os demais
casos continuam; nenhum slot do caso bloqueado é retomado. Três casos seguidos
interrompidos dessa forma param a campanha. Slots pulados não reiniciam essa
contagem. O contador consecutivo começa nesta continuação; a falha anterior de
`ps` permanece no lote original e nas contas acumuladas. Resposta de qualidade
errada segue o mesmo limite original.

Qualquer outra falha, consumo/identidade incompleta, 429, custo não confirmado
como zero ou limite global continua interrompendo tudo. A exceção de
infraestrutura não permite ultrapassar um orçamento já consumido. Não há retry
HTTP nem fallback de modelo ou provider.

Os tetos originais de **600 requisições, 4 milhões de tokens conhecidos e
6.200 segundos de execução** são cumulativos: carregam as 23 requisições,
8.833 tokens conhecidos e 72,737296484 segundos anteriores. O token desconhecido
do HTTP 502 permanece fora desse subtotal e impede contabilidade completa da
campanha. O teto de preço continua zero. O tempo parado entre runs não é latência
de uma tarefa e não é tratado como tal.

O novo workflow só infere no push marcado `[lean080-utility-continue]` e na
primeira tentativa desse run. Recibos de ambas as execuções serão reconciliados
por `(caso, repetição, braço)` sem duplicatas, com resultados por caso e não por
uma média que esconda falhas. `completed_with_case_blocks` significa fim dos
slots possíveis, não validação completa de todos os casos.
