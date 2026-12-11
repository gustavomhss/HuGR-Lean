# Auditoria independente final dos recibos Muse — HuGR-Lean 0.8.0

## Parecer

A execução Muse corrigida terminou e a contabilidade está completa para este lote: **414 gerações distintas, 372 tarefas, 186 pares válidos e três pares em cada um dos 62 casos**. Não há tentativa sem `usage` neste lote. A reconciliação independente encontrou **30 PASSs delimitados, 25 FAILs econômicos e sete inconclusivos**. Não houve novo par terminal com original correto e Lean errado.

A auditoria não promove esses resultados a uma afirmação geral sobre hosts nativos ou todas as cargas. São tarefas de replay semântico com inferência real, observações e perguntas congeladas, mesmo modelo/configuração nos dois braços e até três gerações por tarefa. Os casos de eventos e curl já encerrados negativamente com Nemotron não pertencem a esta coorte. O conjunto primário completo do parecer contém 64 casos únicos: os 62 Muse e esses dois FAILs anteriores.

## Origem e integridade

- [Run 48854415226](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226), job `150228178858`, commit `b67eac1bae31723b8cc25cf08e47b6851a9e8256`, tentativa 1: concluído com sucesso.
- [Artifact 16561554189](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48854415226/artifacts/16561554189), nome `lean080-model-utility-b67eac1bae31723b8cc25cf08e47b6851a9e8256-48854415226-1`.
- ZIP original: **5.550.980 bytes**, SHA-256 **`78d069064068dcbd9a1f005d16bc7e8b11750192b91b494022a01574367c42fe`**. O digest oficial e o calculado coincidem; todos os CRCs conferem. Extração segura de **2.448 arquivos**, sem caminhos absolutos, travessia, symlinks, entradas duplicadas ou arquivos especiais.
- Log do job preservado: 117.875 bytes, SHA-256 `568f68928af4bed792999ed4c163e2e884a6abe652dd62db3c19dd03c832321c`.
- Base de produto: `624da70d48e601b9e602790db987ecf7e57284d3`, pacote `hugr-lean@0.8.0` com SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.

| Entrada congelada | SHA-256 |
| --- | --- |
| `muse-cases.json` | `2ae6f40982a87c58993ed999551569885afd0cc76c7a3581a37a0ad1c444ca76` |
| `muse-r2-plan.json` / `execution/plan.json` | `dbaedfb9782341215126f95a93ba1b6d3e4b40e4219d0f6f928d1161f860dd7a` |
| `run-muse-r2.py` | `c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5` |
| `reconcile-provider.py` | `0c7a095584add3cb93923749519497f2ee79141dc3b8f5aab2b2c9b962ddbd06` |

O modelo efetivamente informado em todas as respostas é `meta/muse-ember-1.1:free`, provedor `Meta`. Todos os pedidos fixam a rota `meta`, sem fallback, preço máximo zero, temperatura 0 e `max_tokens=4096`. Nenhum contém `seed` ou `reasoning`: correspondem ao perfil declarado `muse-meta-mandatory-reasoning-default-v1`. O perfil Muse anterior, rejeitado por tentar desabilitar raciocínio, permanece separado.

## Recontagem direta do raw

A ferramenta principal reconcilia hashes, modelo/provedor, configuração, pergunta e observação, encadeamento de mensagens, respostas/notas e ferramentas. Seus 16 testes offline passaram. Uma segunda passagem, `audit-muse-r2-raw.py`, voltou a ler as 414 respostas, sem importar o reconciliador, e confirmou a aritmética, os subcontadores, hashes e configuração, a unicidade dos IDs, as notas textuais e todos os retornos de ferramenta. Ambas terminaram sem erros. `execution.json` registra `completed` e seus contadores finais coincidem com o ledger bruto; não há tarefas não executadas nem bloqueios de caso.

| Braço | Gerações | Entrada | Saída, incluindo raciocínio | Total | Raciocínio, subconjunto | Cache, subconjunto da entrada |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 201 | 283.845 | 199.026 | 482.871 | 178.854 | 128.340 |
| Lean | 213 | 289.704 | 189.421 | 479.125 | 168.023 | 142.116 |
| **Lote** | **414** | **573.549** | **388.447** | **961.996** | **346.877** | **270.456** |

Cada geração entra uma vez: **573.549 + 388.447 = 961.996**. Raciocínio e cache não são somados novamente. Raciocínio representa 89,30% da saída informada; o restante da saída é 41.570 tokens. Todos os subcontadores estão presentes e dentro de seus respectivos totais. As 414 respostas informam custo monetário zero, sem converter tokens em zero. O tempo total de 2.105,93 segundos inclui esperas do harness e não mede aceleração nativa.

Os 186 pares juntos somam 482.871→479.125 tokens (−0,78%). Essa soma contém tarefas que não terminaram corretamente. Como diagnóstico descritivo pós-observação, os 181 pares com ambos os braços corretos somam 425.454→452.879 (+6,45%). Nenhuma dessas somas substitui os critérios por caso ou estima economia universal; a segunda é explicitamente uma seleção posterior por resultado.

## Qualidade, recuperação e tentativas extras

A primeira geração já terminou correta em **339/372 tarefas**. A primeira resposta textual, desconsiderando pedidos de ferramenta como se fossem respostas, foi correta em **360/372**. Ao final do limite, **364/372** tarefas estavam corretas: **181/186 original** e **183/186 Lean**. Houve oito encerramentos estritamente incorretos, detalhados abaixo.

As 414 chamadas correspondem às 372 chamadas iniciais, **21 continuações após pedidos de recall** e **21 novas tentativas de resposta**. Os motivos finais das gerações são 387 `stop`, 21 `tool_calls` e seis `length`. Todas as chamadas, incluindo respostas incorretas, continuaram na soma. As respostas com nota incorreta consumiram 99.056 tokens conhecidos; esse valor já está no total do lote.

Dos 21 pedidos de recall, **18 executaram a CLI instalada com sucesso**, todos com Lean. Três pedidos do original de `gh-log-failed-unknown` tentaram usar `{"id":"violet-274"}` e receberam `invalid_or_unavailable_recall`. Foram pedidos rejeitados, sem executar a CLI; o modelo acertou na chamada seguinte. Todos os 21 retornos, inclusive o erro fixo de 81 bytes, aparecem exatamente na requisição seguinte.

Amostra de recuperação real: `execution/tasks/summarize-read-recall/r1-lean/call-1/tool-0/tool-receipt.json` registra `node .../hugr-lean/dist/cli/index.js recall 151c9b727204f87793ba3c932acdfd7a --directory docs/evidence/model-utility-080/recovery/summarize-read-recall`, exit 0. O retorno tem 22.080 bytes e SHA-256 `605da49742ad4aeba750b2114d6098378a2c7dcfa7ecc63683226750b461f2a6`; o hash e a continuação foram verificados byte a byte. Esta prova cobre a recuperação desse registro congelado pela CLI instalada.

### Limitações de formato dos oito encerramentos incorretos

**Docker running:** em todas as 18 respostas das seis tarefas, IDs, estados, porta, endereço e protocolo conferem. A única diferença é `published` como lista de um objeto, enquanto o oráculo exige objeto. A pergunta enumera os campos sem especificar explicitamente a forma de `published`; há uma limitação do contrato do teste. Essa diferença explica todos os seis encerramentos incorretos. A nota congelada e o resultado **INCONCLUSIVO** foram preservados. Não se afirma perda de informação operacional, nem se reclassificam as respostas posteriormente.

**Vitest original:** as primeiras respostas preservam os fatos, mas incluem detalhamento de tempo em `elapsed`; algumas respostas finais mantêm também o prefixo `v` em `version`. Três segundas chamadas terminaram por limite de geração. Duas tarefas originais não atingiram o JSON normalizado exigido, e uma atingiu na terceira chamada; Lean acertou na primeira chamada nas três repetições. O resultado continua **INCONCLUSIVO** por faltar qualidade em ambos os braços em todos os pares, não como um PASS de redução próxima de 78%.

### Seis gerações limitadas

Todas as seis registram 4.094 tokens de raciocínio como parte da saída. O provedor reporta **4.207–4.223 tokens de saída apesar de `max_tokens=4096` na requisição**. A auditoria preserva os números recebidos, sem truncá-los artificialmente. Os IDs e hashes completos constam no JSON independente.

| Caminho dentro de `execution/tasks/` | Entrada | Saída | Raciocínio já incluído | Total |
| --- | ---: | ---: | ---: | ---: |
| `native-eslint-foreground/r1-lean/call-1` | 358 | 4.223 | 4.094 | 4.581 |
| `native-eslint-foreground/r2-lean/call-1` | 358 | 4.207 | 4.094 | 4.565 |
| `native-eslint-foreground/r3-lean/call-1` | 358 | 4.223 | 4.094 | 4.581 |
| `native-vitest-run/r1-native/call-2` | 2.930 | 4.223 | 4.094 | 7.153 |
| `native-vitest-run/r2-native/call-2` | 2.930 | 4.217 | 4.094 | 7.147 |
| `native-vitest-run/r3-native/call-2` | 2.930 | 4.212 | 4.094 | 7.142 |

## Entrada menor com total maior

| Condição observada | Pares | Casos distintos | Ambos corretos ao final em todos |
| --- | ---: | ---: | --- |
| Primeira entrada menor e total maior | 74 | 27 | Sim |
| Entrada acumulada menor e total maior | 59 | 22 | Sim |
| Menos bytes na observação e total maior | 83 | 30 | Sim |

As três condições não são intercambiáveis. Recuperação pode reduzir a primeira entrada e aumentar a entrada acumulada; menos bytes pode nem reduzir os tokens da primeira requisição.

| Caso | Primeira entrada original→Lean | Entrada acumulada | Saída acumulada | Total acumulado | Δ total |
| --- | ---: | ---: | ---: | ---: | ---: |
| `structured-json`, r1 | 186 → 175 | 186 → 175 | 328 → 465 | 514 → 640 | +24,51% |
| `structured-processes`, r3 | 201 → 168 | 201 → 168 | 425 → 732 | 626 → 900 | +43,77% |
| `profile-cargo-clippy`, r1 | 902 → 853 | 902 → 853 | 836 → 1.432 | 1.738 → 2.285 | +31,47% |
| `summarize-read-recall`, r1 | 5.053 → 2.202 | 5.053 → 9.094 | 197 → 377 | 5.250 → 9.471 | +80,40% |
| `native-eslint-foreground`, r1 | 358 → 358 | 358 → 4.856 | 2.028 → 5.760 | 2.386 → 10.616 | +344,93% |

Os três primeiros exemplos acima terminam em uma chamada por braço. Em `summarize-read-recall`, Lean precisa de uma recuperação e duas gerações: a primeira entrada cai 56,42%, mas a acumulada aumenta e o total sobe 80,40%. Em ESLint foreground, a entrada inicial é idêntica; a pequena diferença de apresentação não sustenta inferência causal geral sobre newlines. Observa-se, neste caso e modelo, uma primeira geração Lean limitada e uma segunda correta, ambas contadas.

## Classificação por caso

Os 30 PASSs delimitados têm três pares corretos e total Lean menor em todos eles. As medianas de redução vão de 1,10% (`native-tsgo-warm`) a 47,10% (`profile-node-test`). Os 25 FAILs econômicos têm respostas finais corretas nos dois braços e aumento do total nas três repetições. Os sete restantes são cinco com sinais econômicos mistos e os dois com limitações de formato descritos acima. A lista completa com rotas, valores por par e dispersão está nos cinco JSONs reconciliados; abaixo estão todos os casos sem PASS desta coorte.

| Caso | Estado congelado | Mediana Δ total |
| --- | --- | ---: |
| `structured-json` | FAIL econômico | +24,71% |
| `structured-processes` | FAIL econômico | +41,14% |
| `structured-windows` | FAIL econômico | +27,66% |
| `structured-accessibility-scope` | FAIL econômico | +1,49% |
| `auto-cli-ls` | FAIL econômico | +52,84% |
| `auto-files-glob` | FAIL econômico | +22,82% |
| `auto-files-directory` | FAIL econômico | +0,20% |
| `auto-snapshot-devtools-before` | INCONCLUSIVO | -3,88% |
| `auto-snapshot-devtools-modal` | FAIL econômico | +4,67% |
| `auto-json-mcp-json` | FAIL econômico | +24,28% |
| `auto-json-mcp-ndjson` | FAIL econômico | +3,41% |
| `profile-cargo-test` | FAIL econômico | +8,94% |
| `profile-pytest` | FAIL econômico | +2,94% |
| `profile-rg` | FAIL econômico | +25,62% |
| `profile-cargo-clippy` | FAIL econômico | +31,19% |
| `profile-docker-ps` | INCONCLUSIVO | +1,43% |
| `profile-pnpm-install` | FAIL econômico | +9,38% |
| `profile-tsc` | FAIL econômico | +2,54% |
| `profile-docker-ps-running` | INCONCLUSIVO | -5,36% |
| `gh-log-named` | FAIL econômico | +52,46% |
| `gh-log-unknown` | FAIL econômico | +40,10% |
| `summarize-shell-recall` | FAIL econômico | +48,46% |
| `summarize-read-recall` | FAIL econômico | +80,40% |
| `summarize-webfetch-recall` | FAIL econômico | +66,65% |
| `native-bun-install` | FAIL econômico | +28,45% |
| `native-bun-build` | FAIL econômico | +27,18% |
| `native-bun-test` | INCONCLUSIVO | +0,51% |
| `native-vitest-run` | INCONCLUSIVO | -78,00% |
| `native-npm-run` | INCONCLUSIVO | -2,91% |
| `native-yarn-run` | INCONCLUSIVO | +0,25% |
| `native-bun-pipes-test` | FAIL econômico | +0,81% |
| `native-eslint-foreground` | FAIL econômico | +344,93% |

## Amostras brutas rastreáveis

A primeira geração bem-sucedida é `gen-1797015954-hqSvcuuShWcYwXo9XcE5`, em `execution/tasks/structured-json/r1-native/call-1/response.json`, SHA-256 `d7e7f809624bca922fd3647580bbdf5d44afca421ea357741af81746e275e949`. Seus campos informam 186 de entrada, 328 de saída e 514 total; 294 de raciocínio já estão dentro dos 328. O JSON conserva exatamente `900719925474099312345`, `-0` e `1e+03` como strings.

Uma geração com o máximo de raciocínio observado é `gen-1797016611-D4eJ6IebY9jzmATXkkyB`, em `execution/tasks/native-eslint-foreground/r1-lean/call-1/response.json`, SHA-256 `92ca9fb2065c96d2979543bfc39eab53794648cac10d60d871b57faba227d4d6`. Informa 358 + 4.223 = 4.581, com 4.094 de raciocínio e 129 restantes da saída. Seu `finish_reason` é `length` e não contém uma resposta JSON válida; a geração seguinte está contabilizada.

## Campanha anterior, preservada separadamente

O subtotal conhecido Nemotron anterior é 276.655 tokens, com três tentativas sem uso informado. A primeira configuração Muse rejeitada acrescenta uma tentativa com uso desconhecido. Assim, o ledger administrativo conserva **656 tentativas, 1.238.651 tokens conhecidos e quatro tentativas com consumo desconhecido**. Não há percentual de economia combinado entre esses modelos/configurações, nem atribuição de zero às quatro tentativas desconhecidas.

## Arquivos e reprodução

`muse-r2-final-audit.json` contém esta segunda auditoria: contagem direta do raw, hashes das amostras, os seis limites, os 21 retornos de ferramenta e a comparação de forma das 18 respostas Docker. `results-muse/{calls,tasks,pairs,cases,summary}.json` contém a reconciliação completa. [raw/muse-manifest.json](raw/muse-manifest.json) guarda o digest conferido contra o oficial e o manifesto por arquivo, com CRC e SHA-256; a origem está em [raw/index.json](raw/index.json) e o log em [raw/muse-ci.log](raw/muse-ci.log). Os caminhos de recibos neste documento são membros do ZIP original.

A revisão material de `LEAN-080-MODEL-UTILITY-FINAL.md` conferiu os totais, classificações, contraexemplos, subcontagens, limites e ressalvas com os recibos; não identificou bloqueador factual. O relatório principal separa replay, entrega e economia de host, e preserva os resultados negativos. Esta auditoria não altera oráculos, notas, executores nem arquivos de evidência primária.

Com os executores/entradas preservados, rode `reconcile-provider.py --cases <muse-cases.json> --execution <execution> --runner <run-muse-r2.py> --output <diretório-reconciliado>` e depois `audit-muse-r2-raw.py --cases <muse-cases.json> --execution <execution> --reconciled <diretório-reconciliado> --runner <run-muse-r2.py> --output <audit.json>`. Ambos são offline e não executam modelos ou recalls.

O [script de auditoria direta](../../../scripts/model-utility-080/audit-muse-r2-raw.py) está preservado com a lógica usada nesta segunda conferência. O argumento opcional `--intake` acrescenta os metadados do download original; a contagem direta não depende dele.
