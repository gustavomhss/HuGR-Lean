# Validação do HuGR-Lean 0.8.0 publicado

> Parecer fechado em 11 de dezembro de 2026, para revisão no PR draft #248. Os resultados abaixo preservam as falhas, as tentativas interrompidas e os limites da prova.

## Resultado

A validação foi restrita à fonte `624da70d48e601b9e602790db987ecf7e57284d3`, à tag `v0.8.0` e ao pacote publicado `hugr-lean@0.8.0`, SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`. Os 266 arquivos compilados do instalado conferem com essa base. Nenhuma implementação de PR em desenvolvimento foi medida. A evidência do #236 é um benchmark do tarball publicado, não a promoção de uma nova implementação. [Identidade da release](https://github.com/gustavomhss/HuGR-Lean/pull/235) · [Verificação publicada](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48164875898).

**Nos 64 casos novos selecionados, 30 passaram, 27 falharam e 7 ficaram inconclusivos**, conforme os critérios congelados. São **25 falhas econômicas com Muse** e **duas falhas de qualidade já fechadas com Nemotron**. O PASS Kubernetes reaproveitado é separado dessa contagem. Esses números contam tarefas ou recortes de representação; o catálogo contém entradas sobrepostas. Não são uma porcentagem universal de funcionalidades ou de economia do produto.

- **Passou:** o recorte Kubernetes v2/R2 já tinha prova suficiente. Recalculamos dez pares com qualidade preservada e 68,7195% menos tokens totais. A identidade das views e sua entrega na rota publicada foram verificadas separadamente. Os 30 PASSs novos usam Muse, com três pares corretos e total Lean menor em cada par. As medianas de redução por caso vão de 1,10% a 47,10%; o recorte `profile-node-test` tem a maior mediana e `native-tsgo-warm`, a menor.
- **Falhou:** `structured-events` e `native-curl-json-lexemes` já demonstraram regressão válida de qualidade no Nemotron. Esses recortes foram encerrados antes da troca de modelo e permanecem FAIL. Em eventos, a primeira entrada caiu 33,33%, mas o total consumido subiu 174,18%. No Muse, 25 casos mantiveram a resposta final correta, mas aumentaram o total em todas as três repetições; suas medianas de aumento vão de 0,20% a 344,93%. Não houve novo par terminal com original correto e Lean errado nessa coorte.
- **Sem prova suficiente:** Cinco casos Muse alternaram ganho e perda econômica; outros dois não atingiram três pares com ambos os braços corretos no formato exato do oráculo. Todos os 372 slots Muse foram executados, sem consumo desconhecido nesse lote. A economia de uma sessão nativa inteira de OpenCode, OpenHands ou outros hosts não é inferida do replay semântico. As apresentações e os pontos de entrada sem equivalência demonstrada mantêm seus limites na matriz.

Este parecer sustenta afirmações sobre os recortes registrados. Uma promessa de economia com qualidade preservada em toda rota publicada **não está demonstrada** enquanto houver falhas e lacunas na matriz. As falhas de eventos e de seleção do literal em curl estão vinculadas às apresentações instaladas e aos recibos primários; correções de produto ficam para outro PR.

## O que foi recuperado antes de executar modelos

O levantamento cobriu registries e manifesto do pacote, tags, commits e refs, PRs e comentários, logs e artifacts de Actions, recibos brutos e pesquisas downstream no Orchestra. O índice registra os identificadores e os hashes dos arquivos abertos. Referências documentais, artifacts expirados e recibos derivados permanecem distintos das respostas primárias disponíveis. [Auditoria de superfície](../evidence/model-utility-080/reused/surface/surface-audit.md) · [Auditoria histórica de modelos](../evidence/model-utility-080/reused/historical/HISTORICAL-FINDINGS.md) · [Kubernetes e GitHub Actions](../evidence/model-utility-080/reused/k8s-capture/FINDINGS.md).

| Prova recuperada | Recalculo e decisão | O que a prova não fecha |
| --- | --- | --- |
| Kubernetes Pod JSON v2 — R2 | **PASS delimitado.** Cart e dispatch: 10/10 acertos nos dois braços; entrada 468.910→143.860, saída 4.100→4.100, total 473.010→147.960. Dez pares, uma chamada por tarefa, sem recall ou retry. | Sessão nativa inteira, outros modelos/perguntas ou tarefa que precise de recuperação. K3 de velocidade permanece não aprovado. |
| Docker — OpenCode real, off/on/off | **PARCIAL; economia inconclusiva.** Três respostas corretas para IDs/cabeçalhos; totais 16.370 / 16.346 / 16.272, duas chamadas por sessão. O publicado reproduz o payload ativo; 18/18 replays por alias conferem. | A comparação não tinha repetições balanceadas e as idades dos containers variavam. Startup/relay mudaram. Não fecha interpretação operacional nem economia geral da rota atual. |
| OpenCode 0.4.0 — PR #163 | **PARCIAL para 0.8.0.** Recalculados 12 pares agregados; subtotal conhecido 2.233.052→1.774.982, com 137→150 chamadas e 24→32 leituras adicionais. | Respostas e recibos por chamada não foram retidos; falhas anteriores com uso desconhecido não entram nesse subtotal. A qualidade registrada 11/12 vs 11/12 não pôde ser reavaliada. Implementação e opções mudaram. |
| GitHub Actions — OpenHands | **PARCIAL.** Onze observações históricas distintas; três sucessos compactos conhecidos, o último com 41.652 de entrada + 526 de saída = 42.178. Falhas de conteúdo/recibo e suas limitações foram mantidas. | Falta o braço off correspondente e o uso completo das tentativas falhas. O recall foi verificado fora do modelo; o agente não o chamou naquela tarefa. |
| GitHub Actions — captura genérica publicada | **PASS de entrega e recuperação.** Tarball exato, 49 controles, duas capturas de fonte real e recall byte a byte. Tokenizer local: 2.034.193→3.293/3.289. | O artifact tem zero chamadas externas de modelo. Esses números não representam tokens totais de tarefa. |
| Corpus publicado — PR #236 | **PASS de preservação.** Reproduzidos os 856 originais: todos os hashes, bytes, status e goldens conferem. Há 123 reduções em 20 perfis. | Não há inferência nesse artifact; `modelAccuracy` é nulo. O microbenchmark não fecha qualidade nem economia de agente. |

Provas primárias: [R2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783/artifacts/16071390979), [R1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823492860/artifacts/16061551931), [entrega Kubernetes publicada](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48141524155/artifacts/16205524946), [Docker](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47470151847/artifacts/15911845218), [OpenCode histórico](https://github.com/gustavomhss/HuGR-Lean/blob/6929a7fec5420a7424ab3a31f4a65a84831ef89a/bench/results/ab-0.4.0.json), [OpenHands](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47952779343/artifacts/16119027703), [GH publicado](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48141524155/artifacts/16207832892), [corpus](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48184016695/artifacts/16228098853).

Os dez controles de abstenção de R2 não foram misturados aos dez pares de diagnóstico. R2 utiliza cache de provedor registrado, incluído em `prompt_tokens`; não se trata de garantia de cache frio. O custo monetário reportado é zero para aquelas chamadas, o que não transforma seus tokens em zero.

## Como as lacunas foram medidas

O plano original congelou 62 casos e três pares por caso. Um suplemento separado cobre duas apresentações que não eram equivalentes: Bun com pipes separados e ESLint foreground. Os originais, views produzidas pelo instalado, perguntas, oráculos independentes, fontes e receitas ficam preservados. O conjunto original não foi alterado depois da primeira inferência. Após a troca de modelo solicitada pelo usuário, os dois FAILs já conclusivos ficaram encerrados no Nemotron; os outros 60 originais e os dois suplementares formaram a coorte Muse de 62 casos. O seletor foi congelado antes de qualquer resultado Muse. [Protocolo](LEAN-080-MODEL-UTILITY-PROTOCOL.md) · [Casos](../evidence/model-utility-080/cases.json) · [Suplemento](../evidence/model-utility-080/supplemental-cases.json) · [Seleção primária](../evidence/model-utility-080/muse-selection.json).

Nos pares, os dois braços recebem a mesma pergunta, ferramentas, modelo, configuração e limite, com sessões novas. A única diferença é a observação original ou formatada pelo Lean instalado. O harness é `frozen-observation-080-v1`, com temperatura 0, ordem de braços alternada e até três gerações por tarefa. Respostas incorretas, recuperação e verificações adicionais permanecem no custo até o limite.

O Nemotron usou `nvidia/nemotron-3-ultra-550b-a55b:free`/Nvidia, raciocínio desativado e seed por repetição. A coorte válida Muse usa `meta/muse-ember-1.1:free`/Meta, raciocínio padrão obrigatório e seed omitido, porque o endpoint não o suporta. Essas configurações são separadas. Nenhum par, repetição, mediana ou percentual combina modelos ou configurações.

Este é um **replay semântico com inferência real**. O original pode vir de uma captura nativa retida ou de um cenário controlado, identificado em cada caso. A campanha não executa novamente os produtores nem fabrica integração nativa. Quando duas portas entregam bytes idênticos, compartilham apenas a conclusão sobre aquela apresentação e pergunta. A admissão, o transporte e o custo completo do host continuam sendo eixos separados.

Os cenários novos de GH, `summarize` e parte das apresentações identificadas como `native-*` usam observações sintéticas controladas ou uma captura retida com enquadramento controlado. O nome do caso indica o renderizador ou a rota de referência; não afirma uma nova execução daquele produtor. O campo `source` de cada caso preserva a origem. Os produtores nativos, a entrega e os controles do histórico têm seus próprios recibos e limites na matriz.

Para `summarize` e GH, o modelo dispõe do recall previsto no caso, executado pela CLI instalada contra o registro congelado. Todo conteúdo recuperado entra na próxima chamada e é contabilizado. O codec de `curl` não possui um receipt RawStore equivalente; nenhum recall fictício foi acrescentado.

### Interrupção e continuidade

A primeira execução parou conforme o protocolo após um HTTP 502 da Nvidia em `auto-cli-ps/r1-native`. Foram preservadas 22 respostas conhecidas e a tentativa rejeitada, sem uso informado. O subtotal conhecido é entrada 7.686 + saída 1.147 = 8.833 tokens, **mais uma tentativa de custo desconhecido**. Vinte tarefas completaram o primeiro par dos dez formatos estruturados; a falha de eventos faz parte desses resultados. [Execução original](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804) · [Artifact original](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804/artifacts/16555378173).

Antes da troca de modelo, Nemotron acumulou **241 tentativas, 75 pares válidos, 276.655 tokens conhecidos e três tentativas sem uso informado**. Todos os recibos, resultados parciais e negativos permanecem no apêndice dessa coorte. Os dois FAILs encerrados não foram repetidos no Muse. A continuação cancelada conservou um overview com `status: running`; os recibos completos anteriores permanecem utilizáveis e a última solicitação sem resposta fica desconhecida. Os outros casos foram repetidos com o novo modelo como pares novos, conforme o seletor congelado, sem usar resultados antigos para completar as três repetições Muse.

A primeira configuração Muse foi rejeitada por HTTP400 porque tentava desabilitar raciocínio obrigatório. Foi uma tentativa, sem geração nem usage, mantida em coorte separada. O adendo seguinte omitiu esse campo e preservou a mesma configuração nos dois braços. Os custos desconhecidos dessa configuração rejeitada não são apagados nem atribuídos como zero ao efeito pareado da configuração válida. [Rejeição Muse](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48853519332/artifacts/16557534177) · [Execução Muse válida](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226).

A continuação e seus recibos estão no [archive Nemotron](../evidence/model-utility-080/raw/attempt2.zip) e na [recontagem](../evidence/model-utility-080/results-nemotron/summary.json). O Muse corrigido fechou 372 tarefas e 186 pares em 414 chamadas, todas com uso informado: [artifact original](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), [ZIP preservado](../evidence/model-utility-080/raw/muse.zip), [recontagem](../evidence/model-utility-080/results-muse/summary.json). A campanha inteira conserva exatamente quatro tentativas com uso desconhecido; seu custo integral não pode ser declarado conhecido. A economia calculada para os pares válidos tem o alcance daquela coorte e configuração.

### Contabilidade

O relatório soma cada chamada uma vez. Nos novos recibos OpenRouter, `total_tokens = prompt_tokens + completion_tokens`; cache já integra a entrada e raciocínio já integra a saída. Essas subcontagens são mostradas, sem soma duplicada. O histórico OpenCode possui outra semântica de exportação, conferida no código fixado antes do recálculo. Contadores duplicados de `step-finish` não são contados como gerações adicionais.

Essa interpretação acompanha as [definições de tokens do OpenRouter](https://openrouter.ai/assets/State-of-AI.pdf#page=4), o [exemplo oficial de uso com raciocínio e cache](https://openrouter.ai/blog/announcements/smarter-charts-inline-svgs-and-live-usage-accounting/) e a [descrição de cache no objeto `usage`](https://openrouter.ai/blog/tutorials/prompt-caching-sticky-routing/), consultados em 11 de dezembro de 2026. As contas desta campanha usam os campos de cada resposta preservada. Um campo ausente continua desconhecido, independentemente do comportamento anunciado pelo endpoint.

O reconciliador independente confere hashes, geração única, modelo/provedor, parâmetros, mensagens, resposta, nota, ferramenta e uso. Uma [segunda auditoria direta das 414 respostas Muse](../evidence/model-utility-080/MUSE-R2-FINAL-AUDIT.md) confirmou essas contas e os retornos de ferramenta. Tentativa sem uso permanece desconhecida. Um subtotal de chamadas verificáveis não é apresentado como custo total de uma campanha incompleta. Um caso que falha no limite de três chamadas é descrito como falha nesse limite; não há um custo fictício de conclusão bem-sucedida. Pedido de recall não é resposta errada: os relatórios distinguem a primeira chamada, a primeira resposta textual e a resposta final. Tempos incluem espera e limitação de taxa do harness, portanto não representam aceleração nativa do produto.

### Resultado do lote novo

| Seleção primária | PASS delimitado | FAIL de qualidade | FAIL econômico | Inconclusivo | Pares válidos |
| --- | ---: | ---: | ---: | ---: | ---: |
| Muse — 62 casos | 30 | 0 | 25 | 7 | 186 |
| Nemotron — dois casos já encerrados | 0 | 2 | 0 | 0 | 2 |
| Casos únicos da seleção | **30** | **2** | **25** | **7** | **188** |

Os 75 pares Nemotron observados continuam no [apêndice integral por coorte](../evidence/model-utility-080/cohort-results.md). A seleção primária reaproveita dois deles para fechar as falhas demonstradas; os outros resultados não são apagados nem usados para completar repetições Muse. Os oito slots nominais restantes dos dois casos negativos não foram repetidos porque o critério de FAIL já estava atendido.

A pontuação final estrita do Muse foi **181/186 no original e 183/186 com Lean**. Isso inclui as exigências de formato do oráculo. Os oito encerramentos incorretos são seis de Docker running, com fatos corretos e forma JSON diferente, e dois de Vitest original. Não se atribui ao Lean uma regressão de qualidade nesses dois recortes.

| Contabilidade por coorte, somando todos os braços e tentativas | Entrada conhecida | Saída conhecida | Total conhecido | Tentativas sem uso |
| --- | ---: | ---: | ---: | ---: |
| Nemotron preservado — 241 tentativas | 254.681 | 21.974 | 276.655 | 3 |
| Muse rejeitado — uma tentativa | 0 de subtotal conhecido | 0 de subtotal conhecido | 0 de subtotal conhecido | 1 |
| Muse corrigido — 414 chamadas | 573.549 | 388.447 | 961.996 | 0 |
| Subtotal administrativo da campanha — 656 tentativas | **828.230** | **410.421** | **1.238.651 + consumo desconhecido** | **4** |

No Muse, **346.877 tokens de raciocínio** já estão nos 388.447 de saída; **270.456 tokens de cache** já estão nos 573.549 de entrada. As 652 gerações com uso conhecido informam custo monetário zero. As quatro tentativas sem resposta de uso também não permitem declarar um preço integral observado para a campanha. Não se calcula um percentual de economia combinando modelos.

Foram registrados 21 pedidos de recuperação no Muse: **18 chamadas bem-sucedidas à CLI instalada**, feitas pelo braço Lean, e **três pedidos com ID inválido rejeitados**, feitos pelo original de `gh-log-failed-unknown`. Também houve 21 novas tentativas de resposta, todas contabilizadas. Seis respostas terminaram por limite de geração; o provedor reportou 4.207–4.223 tokens de saída nelas, embora a requisição pedisse `max_tokens=4096`. O cálculo usa o consumo efetivamente informado, sem limitá-lo artificialmente a 4.096. Esses efeitos permanecem nos resultados de ESLint e Vitest.

Como contexto descritivo dentro do Muse, a soma dos 186 pares é 482.871→479.125 (−0,78%), incluindo tarefas que não concluíram o oráculo. Nos 181 pares em que ambos concluíram corretamente, a soma é 425.454→452.879 (+6,45%). Esta separação por resultado é uma análise posterior, sem mudar a seleção, o protocolo ou os vereditos. A diferença de sinal reforça a necessidade de avaliar qualidade e custo por caso, mantendo também todas as tentativas falhas. Não é uma comparação entre modelos.

A [tabela dos 64 casos](../evidence/model-utility-080/model-results.md) contém entrada, saída, total, acertos, chamadas, recuperação, retries e mediana/dispersão; o [JSON](../evidence/model-utility-080/model-results.json) liga cada chamada ao membro exato do archive. O [ledger de todas as coortes](../evidence/model-utility-080/cohort-cost-ledger.md) preserva o uso fora da seleção primária.

### Recortes que passaram com Muse


| Grupo | Casos com três pares corretos e economia total em todos |
| --- | --- |
| Formatos estruturados | [structured-table](../evidence/model-utility-080/model-results.md#structured-table), [structured-progress](../evidence/model-utility-080/model-results.md#structured-progress), [structured-files](../evidence/model-utility-080/model-results.md#structured-files), [structured-accessibility](../evidence/model-utility-080/model-results.md#structured-accessibility), [structured-accessibility-properties](../evidence/model-utility-080/model-results.md#structured-accessibility-properties) |
| Automáticos | [auto-cli-ps](../evidence/model-utility-080/model-results.md#auto-cli-ps), [auto-cli-ffmpeg](../evidence/model-utility-080/model-results.md#auto-cli-ffmpeg), [auto-files-grep](../evidence/model-utility-080/model-results.md#auto-files-grep), [auto-snapshot-playwright-before](../evidence/model-utility-080/model-results.md#auto-snapshot-playwright-before), [auto-snapshot-playwright-modal](../evidence/model-utility-080/model-results.md#auto-snapshot-playwright-modal), [auto-cdp-modal](../evidence/model-utility-080/model-results.md#auto-cdp-modal), [auto-json-playwright-dom](../evidence/model-utility-080/model-results.md#auto-json-playwright-dom) |
| Perfis | [profile-cargo-build](../evidence/model-utility-080/model-results.md#profile-cargo-build), [profile-cargo-check](../evidence/model-utility-080/model-results.md#profile-cargo-check), [profile-go-test-verbose](../evidence/model-utility-080/model-results.md#profile-go-test-verbose), [profile-git-status](../evidence/model-utility-080/model-results.md#profile-git-status), [profile-node-test](../evidence/model-utility-080/model-results.md#profile-node-test), [profile-biome](../evidence/model-utility-080/model-results.md#profile-biome), [profile-eslint](../evidence/model-utility-080/model-results.md#profile-eslint), [profile-go-mod](../evidence/model-utility-080/model-results.md#profile-go-mod), [profile-go-test-json](../evidence/model-utility-080/model-results.md#profile-go-test-json), [profile-pylint](../evidence/model-utility-080/model-results.md#profile-pylint), [profile-pyright](../evidence/model-utility-080/model-results.md#profile-pyright), [profile-ruff](../evidence/model-utility-080/model-results.md#profile-ruff), [profile-turbo](../evidence/model-utility-080/model-results.md#profile-turbo), [profile-turbo-direct](../evidence/model-utility-080/model-results.md#profile-turbo-direct) |
| GitHub Actions | [gh-log-failed-unknown](../evidence/model-utility-080/model-results.md#gh-log-failed-unknown) |
| Apresentações nativas | [native-tsgo-warm](../evidence/model-utility-080/model-results.md#native-tsgo-warm), [native-vite-build](../evidence/model-utility-080/model-results.md#native-vite-build), [native-pnpm-run](../evidence/model-utility-080/model-results.md#native-pnpm-run) |

### Sete resultados inconclusivos

| Caso Muse | Acertos original / Lean | Δ total nas três repetições | Motivo |
| --- | --- | --- | --- |
| `auto-snapshot-devtools-before` | 3/3; 3/3 | +0,11%; −3,88%; −5,47% | Sinais econômicos mistos. |
| `profile-docker-ps` | 3/3; 3/3 | +1,60%; +1,43%; −0,08% | Dois aumentos e uma redução de um token. |
| `profile-docker-ps-running` | 0/3; 0/3 no oráculo exato | −5,36%; −5,13%; −6,05% | Nas 18 respostas, fatos corretos; `published` veio como lista de um objeto, enquanto o oráculo exige objeto. Não demonstra perda de portas ou de estado. |
| `native-bun-test` | 3/3; 3/3 | −0,57%; +0,58%; +0,51% | Sinais econômicos mistos. |
| `native-vitest-run` | 1/3; 3/3 | −77,40%; −78,89%; −78,00% | Divergências de formato no original: detalhamento de `elapsed`, prefixo em `version` e três respostas limitadas. Faltam três pares com ambos corretos. |
| `native-npm-run` | 3/3; 3/3 | −5,96%; −2,91%; +0,14% | Duas reduções e um aumento de um token. |
| `native-yarn-run` | 3/3; 3/3 | +4,77%; −0,37%; +0,25% | Sinais econômicos mistos. |

O oráculo e as notas foram preservados depois da observação. A queda próxima de 78% no Vitest não é apresentada como PASS, porque o original não concluiu todas as tarefas no contrato de resposta exigido. [Revisão independente das classificações](../evidence/model-utility-080/MUSE-TAXONOMY-REVIEW.md).


## Regressões e resultados negativos

| Caso e natureza da evidência | Entrada inicial | Entrada acumulada | Saída acumulada | Total | Qualidade / interpretação |
| --- | ---: | ---: | ---: | ---: | --- |
| `structured-events`, r1, Nemotron | 459→306 (−33,33%) | 459→1.281 | 87→216 | 546→1.497 (**+174,18%**) | Original correto em uma chamada; Lean errado nas três. O modelo respondeu três ocorrências para quatro eventos e perdeu a repetição de `node-7`/data. |
| `native-curl-json-lexemes`, r1, Nemotron | 2.083→617 (−70,38%) | 2.083→2.361 | 115→363 | 2.198→2.724 (**+23,93%**) | Original correto em uma chamada; Lean errou nas três. Os lexemas numéricos ficaram corretos; o erro foi trocar o literal do item (`@1`) pelo literal do proprietário (`@1 is data, not a reference`). |
| `summarize-shell-recall`, r1, Nemotron | 5.508→1.175 (−78,67%) | 5.508→7.476 | 43→96 | 5.551→7.572 (**+36,41%**) | Ambos corretos. Lean fez duas chamadas e um recall real, sem retry de resposta errada. |
| `summarize-read-recall`, r1, Nemotron | 5.689→2.213 (−61,10%) | 5.689→7.106 | 56→123 | 5.745→7.229 (**+25,83%**) | Ambos corretos. Lean fez duas chamadas e um recall real, sem retry de resposta errada. |
| `summarize-webfetch-recall`, r1, Nemotron | 6.117→2.024 (−66,91%) | 6.117→9.788 | 51→100 | 6.168→9.888 (**+60,31%**) | Ambos corretos. Lean fez duas chamadas e um recall real, sem retry de resposta errada. |
| `structured-json`, r1, Muse | 186→175 (−5,91%) | 186→175 | 328→465 | 514→640 (**+24,51%**) | Ambos corretos em uma chamada. A entrada acumulada também caiu. |
| `structured-processes`, r3, Muse | 201→168 (−16,42%) | 201→168 | 425→732 | 626→900 (**+43,77%**) | Ambos corretos em uma chamada. Raciocínio informado: 395→677, já incluído na saída. |
| `profile-cargo-clippy`, r1, Muse | 902→853 (−5,43%) | 902→853 | 836→1.432 | 1.738→2.285 (**+31,47%**) | Ambos corretos em uma chamada. Raciocínio informado: 703→1.250. |
| `summarize-read-recall`, r1, Muse | 5.053→2.202 (−56,42%) | 5.053→9.094 | 197→377 | 5.250→9.471 (**+80,40%**) | Ambos corretos; um recall real e duas chamadas com Lean. |
| `native-eslint-foreground`, r1, Muse | Igual: 358→358 | 358→4.856 | 2.028→5.760 | 2.386→10.616 (**+344,93%**) | Ambos corretos ao final. Lean precisou de uma segunda chamada depois do limite de geração. Não é exemplo de queda da entrada inicial. |
| Docker histórico, on contra o último off | Não caiu: 16.144→16.162 | Idem | Geração inclui raciocínio: 128→184 | 16.272→16.346 (+0,45%) | Ambos corretos; bytes da ferramenta caíram 668→474. Comparação descritiva, sem amostra suficiente. |
| OpenCode #163, CI r2, agregado histórico | Sem alegação de queda da entrada acumulada | Uso agregado antigo | Uso agregado antigo | 75.316→162.541 (+115,81%) | Ambos registrados corretos; 7→13 chamadas, 0→2 leituras extras. Não transferido como prova completa da 0.8.0. |
| OpenCode #163, arquivo grande r1 | Sem alegação de queda da entrada acumulada | Uso agregado antigo | Uso agregado antigo | 72.350→198.142 (+173,87%) | Original registrado correto e Lean falhou; 7→16 chamadas. |
| OpenCode #163, arquivo grande r3 | Sem alegação de queda da entrada acumulada | Uso agregado antigo | Uso agregado antigo | 114.343→193.037 (+68,82%) | Ambos registrados corretos; 10→16 chamadas. |

No Muse, **74 pares em 27 casos** tiveram primeira entrada menor e total maior; **59 pares em 22 casos** também tiveram entrada acumulada menor. Todos esses pares terminaram corretos nos dois braços. Há ainda 83 pares com bytes da observação menores e total maior, condição distinta de tokens de entrada menores. A [tabela completa de contraexemplos](../evidence/model-utility-080/model-results.md#entrada-menor-e-total-maior) preserva cada repetição. As cinco ocorrências Nemotron da primeira condição continuam no apêndice; não houve queda de entrada acumulada com total maior naquela coorte.

Nos três cenários Muse de `summarize`, as medianas de aumento foram **48,46% em shell, 80,40% em read e 66,65% em webfetch**, após recuperação correta. O ESLint foreground teve a maior mediana econômica negativa, **+344,93%**, e máximo de **+472,12%**; sua entrada inicial era igual. Entrada inicial, entrada acumulada e bytes permanecem métricas separadas.

Há outros negativos locais úteis. Seis capturas de `ls` diminuíram bytes e aumentaram tokens `o200k_base`, entre 2,73% e 6,90%; isso não é, por si só, regressão do total de tarefa de um provedor. R1 Kubernetes manteve baixa correção nos dois braços; a saída de inventory aumentou 2.655→3.030, embora o total caísse. Esses resultados não viram PASS por uma soma agregada favorável ou por sucessos posteriores.

## Como ler a matriz final

O catálogo possui 22 perfis, cinco famílias automáticas, dez formatos estruturados e 17 programas de ativação, com sobreposição. A matriz preserva o destino dos 112 itens do inventário em 89 linhas de família/modo/entrada e detalha os casos dentro de cada linha. Uma família com resultados mistos mantém cada recorte com seu próprio veredito e limite de transferência. [Matriz completa](../evidence/model-utility-080/final-matrix.json).

| Eixo | Pergunta respondida | Limite de transferência |
| --- | --- | --- |
| Identidade e preservação | É o pacote publicado? A transformação preserva o contrato e o original quando deve? | Um golden ou decoder aprovado não mede qualidade de modelo. |
| Entrega | Essa rota e esse host entregaram o resultado esperado ao próximo pedido do modelo? | Um modelo local determinístico pode provar transporte, sem provar utilidade semântica. |
| Qualidade e custo no replay | Na pergunta congelada, o modelo manteve a resposta correta e gastou menos no total? | Somente aquele payload, modelo, configuração, ferramentas e pergunta. |
| Economia do host | Quanto a sessão nativa inteira consumiu até concluir, incluindo todas as chamadas e ferramentas? | Exige recibos completos do host; não resulta da soma de comprovantes de outros eixos. |

Plaintext Jest/Vitest e as 25 famílias de corpus de identidade são controles; outras rotas nativas de Bun/Vite/Vitest continuam explicitamente separadas. `on/off/status`, `launch`, terminal, `doctor`, `version`, `raw` e os decoders são entradas ou apoio, não compressores adicionais. A recuperação é contada na tarefa que a chamou.

As igualdades verificadas de `tsc`/`tsgo` no cenário warm, Bun run plain/pnpm, Yarn moderno/Bun build e `rg` após admissão permitem reaproveitar a semântica daqueles textos. Não qualificam outros envelopes, versões, configurações, shells ou topologias de stream. Bun pipes e ESLint foreground têm os dois casos suplementares exatamente porque seus payloads eram diferentes.

## Limites remanescentes e decisão de revisão

Os 62 casos Muse têm todas as repetições e toda a contabilidade. O que permanece inconclusivo nesses casos está discriminado acima: variação econômica em cinco e limitações do contrato de resposta em dois. Os recortes com FAIL já estão fechados pelo resultado negativo, sem novas tentativas para procurar uma aprovação.

A economia da sessão nativa inteira ainda depende de recibos completos dos hosts e de sua equivalência à rota publicada. O OpenCode histórico não recuperou respostas e consumo de todas as tentativas; o OpenHands não tinha um braço off correspondente. O replay atual fecha a pergunta semântica delimitada, preservando essas lacunas de host. A amostra de três pares não estima a taxa de sucesso em todas as cargas, versões ou perguntas. Uma falha válida de qualidade permanece FAIL mesmo que outras repetições ou modelos acertem, conforme o critério predeclarado.

**Decisão para revisão:** há casos comprovados de economia e de preservação, mas uma afirmação geral de que o Lean 0.8.0 mantém a qualidade e reduz os tokens totais em toda rota publicada não é sustentada por esta matriz. O draft registra exatamente quais recortes passaram, quais falharam e quais exigem outra prova. Nenhum resultado de desenvolvimento é promovido para a release.

Este PR contém provas, matrizes e executores de validação. Nenhuma mudança de comportamento do runtime, merge, tag ou publicação é requerida para revisar o parecer. O revisor consegue rastrear cada conclusão aos originais, respostas e contas que a sustentam. A [CI de evidência](../../.github/workflows/model-utility-080.yml) reconta os archives e regenera a matriz offline; um resultado verde nessa conferência comprova a reprodução do parecer, incluindo seus FAILs. O [índice](../evidence/model-utility-080/README.md) contém os comandos de reprodução.
