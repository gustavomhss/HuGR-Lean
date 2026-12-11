# Troca solicitada pelo usuário: Muse Ember gratuito

## Decisão congelada antes da inferência com Muse

Durante a execução, em 11 de dezembro de 2026, o usuário pediu: “troca o
nemotron por muse ember, free no open router tambem”. A continuação Nemotron
foi interrompida; a etapa de upload preservou o artifact completo disponível.
Nenhum resultado antigo foi substituído ou reclassificado por essa decisão.

Modelo novo: **`meta/muse-ember-1.1:free`**, provider **Meta**, slug `meta`,
sem fallback. O [catálogo oficial](https://openrouter.ai/meta/muse-ember-1.1:free)
e a resposta da API de endpoints foram consultados antes das chamadas. A
resposta bruta está em `muse-endpoints.json`: preço de entrada e saída zero,
ferramentas e raciocínio configurável disponíveis. O endpoint Meta não lista
`seed` entre os parâmetros suportados; esse campo será omitido nos dois braços.
Não se presume determinismo nem cache frio.

## O que já estava observado

O primeiro lote e a continuação interrompida têm **241 tentativas**, 238 IDs de
geração distintos, **254.681 de entrada + 21.974 de saída = 276.655 tokens
conhecidos**, além de **três tentativas com uso desconhecido**. São 75 pares
íntegros; nenhum caso terminou três pares íntegros. Dois casos, porém, já
fecham o critério de falha de qualidade: `structured-events` e
`native-curl-json-lexemes`. Esses negativos são reaproveitados e não são
repetidos para buscar uma resposta favorável.

| Execução preservada | Identidade |
| --- | --- |
| [Primeiro lote](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48846859804) | artifact 16555378173; SHA-256 `a6b978a9485223c33522ee4cfbc7932400c0dea18e9384c0336f15bc402e3d67` |
| [Continuação interrompida](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48849493736) | artifact 16558862094; SHA-256 `37208473f56f2737da721b91283fb3826661c71c5569bfedc95786788496b858` |

Os desconhecidos são dois HTTP 502 (`ps` e NDJSON) e uma chamada interrompida
em `profile-cargo-test/r2-native`. Na continuação, o cancelamento aconteceu
antes do resumo global final: `execution.json` permanece `running`, mas os
requests, responses, receipts e resultados anteriores estão preservados.
A reconciliação usa esses arquivos primários e não inventa contadores finais
ou resposta para a última chamada.

## Seleção das lacunas e pareamento

`muse-selection.json` fixa o modelo primário por caso **antes de qualquer
resposta Muse**: os dois negativos fechados continuam Nemotron; os outros
60 casos originais e os dois suplementares ficam com Muse. Todos os resultados
parciais Nemotron continuam disponíveis em seu próprio grupo. A seleção não
depende de qual modelo responder melhor.

`muse-cases.json` contém **62 casos**: cópias exatas dos 60 objetos originais
restantes e dos dois suplementares revisados (Bun pipes e ESLint foreground).
Perguntas, respostas esperadas, observações e métodos de recuperação não mudam.
Os arquivos originais de 62 e de dois casos permanecem imutáveis.

Serão **três pares novos por caso**, 372 tarefas em conversas novas, com Muse
nos dois braços. Não se usa um braço Nemotron como controle de um braço Muse,
nem se combinam repetições dos dois modelos para completar três pares. A ordem
AB/BA alterna pelo índice no novo conjunto e pela repetição, com rotação de
sete posições; a agenda inteira está no plano.

## Contrato e limites

O harness continua `frozen-observation-080-v1`: mesma tarefa, system prompt,
ferramenta de recall real, juiz JSON, temperatura zero, saída máxima 4.096 e
raciocínio solicitado desabilitado. O arquivo separado `run-muse.py` mantém o
executor anterior disponível e registra a configuração nova. O uso efetivo de
raciocínio e cache será contado conforme o provedor, sem duplicar subcontagens.
Três gerações no máximo por tarefa, incluindo recuperação e novas tentativas;
parada na primeira resposta correta. As regras PASS/FAIL são as do protocolo
original e continuam específicas de cada modelo e apresentação.

A troca exige pares completos novos. O teto predeclarado para esse grupo é
**600 requisições**, ou no máximo **841 tentativas na campanha incluindo as
241 já feitas**. O teto monetário continua **zero**. Mantém-se o limite de
4 milhões de tokens conhecidos para a campanha: restam **3.723.345** para Muse.
Os três usos desconhecidos permanecem desconhecidos e fora desse subtotal.
O grupo Muse tem prazo de 6.200 segundos, intervalo mínimo de 3,1 segundos entre
inícios de chamadas, uma chamada em voo e prazo de 90 segundos por requisição.

Não há retry HTTP. HTTP 502/503/504 preserva a tentativa, bloqueia aquele caso
e permite os demais; três casos seguidos assim interrompem o grupo. Qualquer
outra falha de identidade, consumo, orçamento ou interrupção do operador para
tudo. A captura de sinais preserva o request iniciado e marca como desconhecido
o consumo de uma chamada sem resposta. Não há troca automática de provedor.

O workflow infere Muse somente no primeiro run do push marcado
`[lean080-utility-muse]`. O plano fixa casos, executores, catálogo e este adendo.
A matriz final mostra resultados por modelo e preserva os negativos anteriores;
não calcula uma economia percentual misturando grupos de modelos diferentes.
