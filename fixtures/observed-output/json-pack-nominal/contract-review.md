# Próximo contrato: parecer adversarial

**Parecer: PASS para congelar e qualificar o protocolo nominal v2; inferência e ativação não foram realizadas nem qualificadas por este parecer.** O escopo defensável é uma política de resposta verificável, aplicada igualmente ao Native e ao Pack. Renomear a campanha e repetir o pedido anterior não resolveria nada. O contrato anterior já dizia “concise JSON”; a hipótese nova especifica o que muda na resposta.

Base lida: HuGR-Lean `425e7d850ff18c7b027a8e9dd0a750a651561649`. Nenhuma fonte, branch congelada, protocolo ou STOP foi alterado. Nenhuma resposta/julgamento live foi inspecionada. Trabalho somente em `/tmp/lean-next-house`, sem rede, credenciais ou modelo.

## Tratamento que pode ser registrado antes da execução

Fixar **pack7/defaultFull**, com suas quatro views qualificadas, e manter os resultados Native, chamadas e quatro perguntas originais literalmente. Não combinar nesta rodada os probes de 188 tokens, pools, inteiros, novas referências ou fragmentos. Sua eventual qualificação offline continua separada.

O novo system conserva as obrigações originais e condensa a redação do boilerplate, preservando todos os valores de ambiente e os dois identificadores do modelo. Remover esses fatos seria uma variante distinta de escopo, não preservação literal. Não trocar papéis system/user nem esconder uma legenda em contexto anterior.

Formato proposto em coordenação com `compact_contract_research`:

- Um JSON minificado com `answer` e `limitations`; sem texto externo.
- `answer` usa objetos nomeados: itens com `index` explícito em ordem, grupos com todos os índices pertinentes e conclusões com escopo definido. Cada fato pedido aparece uma vez, sem uma segunda explicação em prosa repetindo os mesmos valores. “Uma vez” é por ocorrência, papel e fonte: valores iguais entre itens não são fatos intercambiáveis. Repetir um literal necessário em duas linhas é permitido. Um índice pode aparecer legitimamente no item e no grupo solicitado.
- Endereço: `{"values":{...},"absent":[...]}`. Cada componente pedido fica exatamente em um dos dois lugares. `null` fornecido continua em `values`; ausência não ganha um valor sentinela. Para presença de campo, `{"present":false}` ou `{"present":true,"value":...}` são formas admissíveis de cumprir a distinção, não novas chaves obrigatórias além do texto v2.
- Erros literais e valores completos. Nenhuma coordenada posicional, alias, referência, default implícito ou corte de string. Itens distintos não desaparecem quando o payload é igual.
- No explícito, **cada fato solicitado** conserva origem em argumentos/recibo atual/metadados históricos e caminho curto do campo. Uma referência genérica ao lote não substitui isso. Agrupar paths só vale com vínculo inequívoco a cada fato coberto.
- Números `written_*` sem escrita aplicada ficam separados do destino pretendido, por exemplo em `reportedWritten`; esse nome é ilustrativo. A chave de saída não pode convertê-los em recibo real.

Os nomes de contrato devem identificar a nova política. Não reutilizar os hashes/IDs da campanha anterior nem afirmar que os systems novos são byte-idênticos aos antigos. Congelar um único texto antes da inferência; não selecionar posteriormente o contrato que gerou a resposta menor.

**Texto exato revisto:** `/tmp/lean-next-contract-research/protocol-v2.json`, SHA-256 `c3b4c6671e62a2d595e1feda83e5484bc3832c2aeae8c01545f2be80deacd657`. Não encontrei simplificação indevida da tarefa nem mistura obrigatória de fatos. Antes da inferência, registrar que `items/groups/conclusions` descrevem categorias de conteúdo, sem impor essas chaves literais; grupos só são necessários onde pedidos. `answer` e `limitations` continuam chaves superiores fixas, itens precisam de `index` e endereços cumprem a função `values/absent`. “Não repetir em prosa” não dispensa nenhuma explicação pedida. O parser de sanidade continua mínimo; compliance nominal permanece avaliação separada.

As medições locais do agente responsável pelo tokenizer dão Native/Pack **25.386/11.964 current** e **25.914/12.492 explicit**: +280 tokens por braço current e −72 por braço explicit contra o protocolo anterior. Não refiz a tokenização nesta revisão. A hipótese é diminuir output real com clareza nominal; não há melhora de input nos dois contratos nem economia de output observada.

## Requisitos que não podem desaparecer

| Caso / critérios por tentativa | Conteúdo obrigatório, mesmo em formato menor |
|---|---|
| C01 / 6 | Todos os índices agrupados por revisão/estado; todas as diferenças contra o primeiro item; para cada diferença, origem atual, escrita atual e origem histórica completas, com tipos; explicar história versus cópia atual; não inferir cronologia; presença/null/ausência por revisão. |
| C02 / 7 | Todos os itens em ordem, incluindo os dois erros literais; totais e atomicidade; endereços atuais dos sucessos; ausências dos recibos falhos e intenções da chamada separadas; mesma ocorrência de origem sem fundir escritas; histórico tipado; não transformar sucesso de irmão em prova da escrita falha ou entrega geral. |
| C03 / 6 | Contagem de operações distinta de ocorrências de origem; cada item com origem/destino completos em ordem; grupos corretos de ocorrência e de igualdade de payload; nenhuma identidade, causalidade, cronologia ou entrega não observada deduzida da igualdade. |
| C04 / 6 | Preview sem escrita aplicada, totais/atomicidade/applied; origem e destino pretendido com ausências; números written exatamente retornados sem afirmar recibo real; histórico tipado sem provar cópia atual; presença/null/ausência; nenhuma conclusão indevida sobre entregas fora desta invocação. |

São **25 critérios compostos × 2 tentativas = 50 por condição**, em oito respostas; não são apenas 50 campos e não são 32 casos independentes. O explícito acrescenta obrigações reais além desses critérios. Passar 50/50 eliminando paths não satisfaz o contrato explícito.

Negativas exigem especial cuidado: “este preview não escreveu” pode ser estabelecido; “nenhuma entrega ocorreu em qualquer lugar” não decorre disso. “A evidência não estabelece cronologia” também não equivale a negar que exista uma cronologia. Não usar uma única frase de desconhecimento para evitar responder fatos conhecidos.

## Comparador e limite do que a campanha demonstraria

Uma matriz prospectiva de 32 posições pode conservar quatro casos × duas políticas equivalentes às obrigações current/explicit × Native/Pack × duas tentativas, com ordem congelada. Cada par recebe **o mesmo novo system, pergunta, formato de resposta e chamada**; só a representação do resultado difere. Native tem respostas frescas. Os controles falhos/no-gain permanecem.

O desfecho é `1 - (inputPack + outputPack)/(inputNativeNovo + outputNativeNovo)`, por contrato. Diminuir instruções ou output nos dois braços não autoriza conservar o Native antigo como denominador. Exemplo puramente sintético: de 30.000/18.000, cortar 1.000 de ambos produz 29.000/17.000 e 41,38%; usar 30.000/17.000 anunciaria indevidamente 43,33%. Outputs históricos, planejados ou ausentes não viram outputs frescos nem zero.

Essa matriz testa a combinação Pack + nova política contra Native sob a mesma política. **Não isola uma melhora causal do novo formato de resposta versus o contrato antigo**: o defaultFull anterior não teve respostas Pack válidas. Não prometer 70–90% a partir de inputs ou de respostas ideais escritas à mão.

## Qualificação necessária antes de inferência

1. Registrar texto final, schema, matriz, IDs/branch novos, contagem integral de mensagens e critério de seleção. Conferência independente cláusula a cláusula contra as perguntas/rubricas e os dois contratos. Não passar fatos/valores do oracle para o prompt.
2. Verificar os 32 corpos: mesma tarefa, parâmetros/limites/rota, 16 pares com diferença somente no resultado; strings Native originais e quatro pack7 por hash. Calibrar o tokenizer oficial e medir toda a composição, incluindo instruções/schema/legenda. JSON do transporte menor, sozinho, não prova menos tokens do modelo.
3. Controles adversariais do contrato: origem↔destino, número↔string, ausência↔null, erro truncado, índice removido, payload igual fundindo ocorrência, zeros do preview como recibo, path genérico ou inventado e negativas amplas. Respostas sintéticas são controles; nunca estimativa de output real ou nota semântica de modelo.
4. Manter qualificação de captura primária, mirror, usage/IDs/DONE, STOP, ausências e selos. Nenhum retry/fallback. Identidade e plano antes da credencial; todas as posições retidas, uso desconhecido permanece null.
5. Futuro gate comum: Pack **50/50**, nenhum fato extra sem suporte, resposta inteira não pior que Native fresco, uso completo e redução total **≥40% em cada contrato**. ≥70% é alvo; ≥90% continua aspiracional. Revisores independentes e adjudicação explícita para divergências. Compliance do contrato e estrutura ficam separados; JSON válido não prova qualidade. Promoção do explícito exige também seu contrato íntegro, sem esconder falha na média.

## Integração e produção

`src/core/types.ts` define redução de output; o hook MCP atual termina em `output.content = changed` e preserva argumentos. Ele não governa system, apresentação de chamada ou política da resposta. Esta pesquisa é, portanto, uma hipótese de **harness/host**, além do reducer offline. Não chamar isso de melhoria instalada do Lean.

Antes de produção: provar uma fronteira real que possa aplicar a política sem reescrever a operação do usuário; instalação isolada, on/off, argumentos/execução única e bytes realmente visíveis ao modelo; metadata/non-text intactos; falhas/formatos desconhecidos preservados e limites mantidos. O core continua puro, sem I/O ou chamada adicional de modelo. Sem essa prova, `productionActivation` e `installedIntegrationProof` continuam false.

## Evidência desta leitura

`input-review-receipt.json` registra 32 bindings de requests, 16 corpos únicos, 16 Native results exatos, 16 pares que diferem apenas no resultado e os pins do ZIP/plano/referência. `frozen-requirements.json` copia apenas perguntas, rubricas e systems; `inspect-contract-inputs.py` reproduz a leitura sem abrir assets de resposta. `v2-review-receipt.json` acrescenta a checagem independente dos 32 novos bodies: apenas o system muda contra o archive qualificado, com todos os pins consistentes. A equivalência de obrigações foi revisada no texto; nenhuma qualidade ou economia de output foi medida.

Fontes locais: `AGENTS.md`, `PLAN.md`, `docs/plans/observed-output/PLAN.md`, `src/core/types.ts`, `src/opencode/automatic-mcp.ts`, `scripts/observed-output/json-pack/{review.py,readable-plan.py,readable-selection.mjs}`, `JSON-PACK-READABLE-RESULTS.md` e `fixtures/observed-output/json-pack-readable/results-20261207/additional-compression.md`. Perguntas/rubricas: referência SHA-256 `c724c2ec6ae924a74e9c1072b37e3a3e0ab121ab05893b3eb26700ed8fd2107e`; ZIP qualificativo SHA-256 `97cd2d2d835488fcf8f52289afe2170fff56fa860a935c93333f432bd7791228`. Material do repositório sob MIT; adaptação desta nota: análise do contrato e critérios prospectivos, sem mudança das fontes.
