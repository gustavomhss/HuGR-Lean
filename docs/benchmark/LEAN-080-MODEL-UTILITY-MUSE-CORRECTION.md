# Muse: configuração de raciocínio exigida pelo endpoint

Adendo publicado antes das chamadas da configuração corrigida.

A [primeira execução Muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48853519332)
foi rejeitada na primeira requisição, HTTP 400, com a mensagem do OpenRouter:
“Reasoning is mandatory for this endpoint and cannot be disabled.”
Nenhuma geração, resposta de tarefa ou campo de uso foi devolvido. A tentativa
permanece com consumo **desconhecido**, não zero. O artifact
[16557534177](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48853519332/artifacts/16557534177)
tem SHA-256 `53fa97f24c90c4662be2b034f76453808d266c128b0acd7330fc74c0fea1a141`.

O catálogo declara suporte a configuração de raciocínio, mas não informa que
desabilitá-lo é vedado nessa rota. O erro primário esclareceu a restrição.
`run-muse-r2.py` omite o campo `reasoning`, usando o padrão obrigatório do
endpoint **Meta / `meta/muse-ember-1.1:free`** em ambos os braços. `seed` continua
omitido. Não há mudança de provider, pergunta, observação, oráculo, ferramenta,
temperatura, saída máxima ou regra de qualidade/economia.

O código e o plano anteriores permanecem intactos. O novo
`muse-r2-plan.json` fixa a configuração e os hashes antes da execução. A
tentativa de configuração rejeitada fica em grupo próprio; não é combinada
com o primeiro braço da nova série nem apagada das contas de tentativas.
Os 62 casos continuam os mesmos, com três pares completos por caso na
configuração suportada. A seleção primária dos dois negativos Nemotron e dos
62 casos Muse permanece exatamente como congelada em `muse-selection.json`.

O teto Muse restante passa a **599 requisições**, preservando o teto de 600
incluindo a rejeição. A campanha toda permanece limitada a **841 tentativas**
incluindo as 241 Nemotron. O preço máximo continua zero e os tokens conhecidos
restantes continuam 3.723.345; o uso desconhecido da rejeição é registrado
separadamente, assim como os três desconhecidos anteriores.

Os tokens de raciocínio que o endpoint efetivamente informar serão
apresentados e já integram `completion_tokens`; não serão somados novamente.
O teto de 4.096 tokens por geração inclui o que o provedor contabilizar dentro
da geração. Qualquer término por limite permanece visível e não recebe nota
de resposta concluída. A configuração padrão do modelo é parte do recorte,
sem alegação de equivalência com o Nemotron sem raciocínio.

O workflow executa este lote somente no primeiro run do push marcado
`[lean080-utility-muse-r2]`. A comparação econômica usa pares completos dessa
configuração. As contas da campanha mostram também a rejeição e seus tokens
desconhecidos, impedindo declarar um custo integral conhecido da campanha.
