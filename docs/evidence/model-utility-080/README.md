# Provas da validação do HuGR-Lean 0.8.0

O ponto de entrada é o [parecer final](../../benchmark/LEAN-080-MODEL-UTILITY-FINAL.md). Esta pasta permite conferir cada conclusão sem depender de um resumo do autor.

## Leitura e escopo

| Documento | O que contém |
| --- | --- |
| [Matriz final](final-matrix.md) · [JSON](final-matrix.json) | 89 linhas por família, modo e entrada; destino dos 112 itens sobrepostos do inventário; prova reaproveitada, conclusão nova e lacuna remanescente. |
| [Resultados primários](model-results.md) · [JSON](model-results.json) | 64 casos únicos, com qualidade, entrada, saída, total, chamadas, recall, tentativas e variação dos pares. |
| [Resultados de todas as coortes](cohort-results.md) · [JSON](cohort-results.json) | Inclui os resultados parciais e negativos do Nemotron, a configuração Muse rejeitada e a execução Muse corrigida. |
| [Contabilidade da campanha](cohort-cost-ledger.md) · [JSON](cohort-cost-ledger.json) | Uso conhecido e desconhecido, por modelo e configuração. Não calcula uma economia misturando modelos. |
| [Resumo verificável](final-summary.json) | Contagens de resultados, chamadas e tentativas sem uso informado. |
| [Seletor congelado](muse-selection.json) | Dois FAILs de qualidade já demonstrados com Nemotron e 62 casos restantes para Muse, definidos antes da inferência Muse. |

A base é `624da70d48e601b9e602790db987ecf7e57284d3`, igual à tag `v0.8.0`. O tarball npm tem SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`. Os [266 arquivos compilados](published-dist-manifest.json) e as [apresentações instaladas](preflight-installed.json) foram conferidos. A execução atual retém novamente o recibo de instalação e o replay em seu ZIP.

Os casos novos são inferência real sobre observações congeladas no harness `frozen-observation-080-v1`. Eles medem a resolução da pergunta e o consumo de todas as chamadas dessa tarefa. A matriz mantém separado o que foi demonstrado sobre ativação, entrega e economia da sessão nativa inteira de cada host.

O campo `source` informa se a observação é captura retida, fixture, cenário sintético ou composição controlada. Casos GH, `summarize` e parte dos `native-*` incluem controles sintéticos; o prefixo do caso não afirma nova execução nativa do produtor.

## Provas antigas reaproveitadas

- [Histórico de modelos, Docker e OpenCode](reused/historical/HISTORICAL-FINDINGS.md), com [recontagem Docker](reused/historical/docker-recomputed.json), [equivalência da apresentação](reused/historical/docker-replay-result.json) e [recontagem OpenCode](reused/historical/ab-163-recomputed.json).
- [Kubernetes e GitHub Actions](reused/k8s-capture/FINDINGS.md), com [uso e qualidade recalculados](reused/k8s-capture/k8s-recomputed.json), [replay do publicado](reused/k8s-capture/k8s-published-replay.json), [recebimento e recuperação GH](reused/k8s-capture/gh-existing-reconciled.json) e [digests dos artifacts abertos](reused/k8s-capture/artifact-verification.json).
- [Superfície publicada e busca histórica](reused/surface/surface-audit.md), [fontes consultadas](reused/surface/searched-sources.json) e [replay independente de 856 observações](reused/surface/corpus-replay-reconciliation.json).

As auditorias explicam por que uma prova se transfere ou permanece parcial. Artifacts antigos continuam vinculados às suas origens e digests. A existência de uma medição em uma branch de evidência não incorpora uma implementação de PR em desenvolvimento: somente os bytes do produto publicado entram nesta validação.

## Recibos novos e sua contabilidade

O [índice de archives](raw/index.json) identifica cada ZIP original, seu SHA-256, run, tentativa, commit, artifact e grupo de configuração. Os ZIPs estão preservados sem reempacotamento. Cada manifesto lista o hash de todos os membros. Os logs de CI têm o sufixo `-ci.log` e preservam a versão textual decodificada, com finais de linha normalizados.

A [segunda auditoria direta das 414 respostas Muse](MUSE-R2-FINAL-AUDIT.md), seu [JSON](muse-r2-final-audit.json) e o [script independente](../../../scripts/model-utility-080/audit-muse-r2-raw.py) conferem novamente uso, hashes, configuração, respostas e retornos de ferramenta.

Cada execução guarda `plan.json`, `execution.json` e `tasks/<case>/r<repetition>-<arm>/`. Por chamada, `request.json` e `response.json` preservam o payload enviado e a resposta do provedor; recibos, respostas graduadas e eventuais resultados da CLI de recall completam o rastro. Credenciais não integram esses arquivos.

| Grupo | Resultados recontados | Identidade e limites |
| --- | --- | --- |
| Nemotron | [Resumo](results-nemotron/summary.json), [casos](results-nemotron/cases.json), [pares](results-nemotron/pairs.json), [tarefas](results-nemotron/tasks.json), [chamadas](results-nemotron/calls.json) | Nvidia; raciocínio solicitado como desativado; seed por repetição. Duas execuções com slots disjuntos. A continuação foi interrompida pela troca de modelo pedida pelo usuário. |
| Muse rejeitado | [Resumo](results-muse-rejected/summary.json), [chamadas](results-muse-rejected/calls.json) | Meta; a tentativa de desabilitar raciocínio recebeu HTTP 400. Uso desconhecido, sem par válido. |
| Muse corrigido | [Resumo](results-muse/summary.json), [casos](results-muse/cases.json), [pares](results-muse/pairs.json), [tarefas](results-muse/tasks.json), [chamadas](results-muse/calls.json) | Meta; raciocínio padrão obrigatório, sem seed. Nenhum par é misturado com outro modelo ou configuração. |

Nos recibos OpenRouter, `prompt_tokens + completion_tokens = total_tokens`. Raciocínio já integra a saída; cache já integra a entrada. As subcontagens são mostradas sem soma dupla. Tentativa sem uso informado permanece desconhecida. Uma soma de uso conhecido não é o custo integral de uma campanha que contém tentativas desconhecidas. Tarefas que falharam no limite de chamadas continuam registradas como falhas nesse limite.

## Reproduzir sem novas chamadas de modelo

Na raiz deste repositório:

```bash
python3 scripts/model-utility-080/verify-final.py \
  --evidence docs/evidence/model-utility-080 \
  --scripts scripts/model-utility-080

python3 scripts/model-utility-080/finalize-matrix.py \
  --config docs/evidence/model-utility-080/finalize-config.json \
  --output /tmp/lean080-final-review
```

O primeiro comando verifica a cobertura integral dos ZIPs pelo índice, SHA-256, CRC, extração segura, modelo/configuração, hashes dos executores e todos os cinco relatórios de cada coorte. Lê o uso diretamente das respostas e recalcula a qualidade com o gabarito congelado. Um `PASS` do verificador significa que os recibos e os resultados coincidem; não transforma uma falha de qualidade em aprovação do produto.

O segundo regenera a matriz, as tabelas por caso, o apêndice de coortes e a contabilidade a partir dos resultados reconciliados. Nenhum comando chama o modelo, executa o harness ou repete a recuperação. A CI final executa essa mesma verificação offline. [Detalhes do reconciliador](RECONCILE-PROVIDER-README.md) · [Detalhes do verificador](VERIFIER-README.md) · [Detalhes do gerador](FINALIZER-README.md).

O preflight do pacote e o recall instalado foram executados antes da inferência e permanecem dentro dos archives. O commit de encerramento não repete esses passos: os registros RawStore têm a validade original preservada, e sua reprodução offline continua verificável depois dessa validade. As etapas de instalação/replay para inferência exigem o marcador explícito do plano e a primeira tentativa de CI.

## Protocolos preservados

[Briefing](../../benchmark/LEAN-080-MODEL-UTILITY-BRIEF.md) · [Plano original](../../benchmark/LEAN-080-MODEL-UTILITY-PROTOCOL.md) · [Continuação](../../benchmark/LEAN-080-MODEL-UTILITY-CONTINUATION.md) · [Troca para Muse](../../benchmark/LEAN-080-MODEL-UTILITY-MUSE.md) · [Raciocínio obrigatório](../../benchmark/LEAN-080-MODEL-UTILITY-MUSE-CORRECTION.md).

Os [62 casos originais](cases.json) e os [dois complementares](supplemental-cases.json) mantêm perguntas, gabaritos, originais e views congelados. Os [62 casos Muse](muse-cases.json) são cópias exatas dos objetos selecionados. A equivalência foi verificada antes da inferência; a escolha do resultado primário não depende de qual modelo obteve a melhor resposta.
