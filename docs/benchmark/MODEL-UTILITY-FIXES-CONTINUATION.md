# Continuação da coleta focada com Muse

## Motivo e provas preservadas

O protocolo inicial permanece em
[MODEL-UTILITY-FIXES-PROTOCOL.md](MODEL-UTILITY-FIXES-PROTOCOL.md).
Na [execução 48881161840](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48881161840),
as seis primeiras tarefas terminaram corretas: os dois braços da primeira
repetição de eventos, curl com colisão e ESLint foreground. A sétima geração,
`summarize-shell-recall`, braço Lean, primeira repetição, pediu quatro buscas
literais: `channel`, `retentionHours`, `confirmationCode` e `catalog`.

O executor delegado tinha um limite de duas chamadas de ferramenta por geração.
Ele encerrou a coleta antes de executar qualquer uma das quatro buscas. O
[arquivo bruto original](../evidence/model-utility-fixes/raw/run-48881161840.zip)
é preservado integralmente, com SHA-256
`cfca97c448b3487484ee42bf97d0f315533b3c2e13eb292e69c062a336739b15`.
Seu resultado é parcial: sete gerações, 6.403 tokens de entrada e 7.827 de saída,
total de 14.230; uso desconhecido zero. A geração interrompida consumiu 1.947
tokens. Esses números incluem os subconjuntos de raciocínio e cache uma vez.

## Alteração delimitada do executor

A continuação permite até **oito chamadas de recall por geração**, em ambos os
braços. Cada busca mantém o limite próprio de 8.192 bytes e usa a CLI instalada.
Oito consultas permitem buscas independentes pelos campos da tarefa com uma
resposta de ferramenta limitada; nenhuma chamada pode escolher outro registro
ou executar comandos arbitrários.

A função de execução da tarefa é uma cópia estática identificada do executor
auditado. As alterações dessa função são o limite de duas para oito ferramentas
e a mensagem correspondente. A requisição ao modelo, sistema, ferramenta,
pergunta, gabarito, parâmetros, provider, avaliação e máximo de três gerações
por tarefa permanecem iguais. Os quatro scripts da primeira coleta ficam
intactos. O plano da continuação registra os hashes das duas implementações.

## Retomada e contabilidade

- Reaproveitar as seis tarefas concluídas e executar **somente os 60 slots ainda
  não concluídos**, na ordem original. Não repetir os três pares completos.
- Iniciar uma tarefa nova para o slot shell interrompido, conservando a tentativa
  anterior. Não reconstruir uma conversa parcial nem inventar resultados das
  quatro buscas que o primeiro executor não chegou a realizar.
- Conservar o pacote candidato do commit
  `5364aa31ce0e8c52f0d0954b01f58408fc327458`, as apresentações, perguntas,
  gabaritos e registros brutos. Identificar separadamente o commit do executor
  da continuação. A única diferença de comportamento no executor é o limite
  local de ferramentas, que não é enviado como parâmetro ao provider.
- Carregar as sete requisições, os 14.230 tokens conhecidos, os IDs e os
  35,968431089 segundos ativos anteriores nos limites conjuntos de 198
  requisições, 750.000 tokens conhecidos e 2.700 segundos ativos.
- Preservar os três pares completos do primeiro lote como prova aplicável:
  nenhum deles usou ferramentas; o limite alterado não participou de sua
  execução. Identificar a origem de cada par nos resultados finais.

O novo par de shell compara braços sob o executor da continuação. O relatório
também mostrará o custo do braço Lean **desde a primeira tentativa**, somando
os 1.947 tokens da interrupção ao novo total, e seu veredito econômico inclusivo.
Uma eventual economia no par novo não apaga o custo necessário para concluir
o trabalho nesta sessão. Os totais administrativos incluem todas as gerações
únicas, sem contar outra vez as tarefas reaproveitadas.

Os critérios de qualidade e economia permanecem os do protocolo inicial. O
limite novo e a seleção acima são congelados antes da nova inferência; todas as
respostas, negativas, interrupções e recuperações continuam retidas.

O [plano exato publicado antes da coleta](../evidence/model-utility-fixes/continuation-plan.json)
tem SHA-256 `bc74cca54b68a86a4ce76d066be9ec26aaada6c356c361db0465aaeb8e5b607d`.
O CI deve regenerar esses mesmos bytes antes de disponibilizar a chave ao
executor. Os dez testes focados da continuação passaram offline, incluindo a
resposta real com quatro ferramentas e a contabilidade inclusiva da interrupção.
