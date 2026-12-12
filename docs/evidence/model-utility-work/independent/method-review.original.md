# Revisão do método — piloto 48925411826

## Conclusão

Os seis términos foram limitados pelo protocolo: três respostas esgotaram a saída enquanto o modelo produzia raciocínio, sem texto final nem ferramenta; três tentativas atingiram o orçamento acumulado de 400.000 tokens. Há um defeito comprovado de **rotulagem** no recontador e uma configuração de raciocínio que precisa de calibração. A rotulagem não causou as paradas. O encaminhamento de `reasoning_details` segue a orientação oficial, e as buscas literais executaram o contrato anunciado, embora quatro consultas tenham formato de alternação por regex.

Este parecer examina o executor congelado `ef9ce87b873aaaa90c654058a7d6acea681fd675`, as 82 respostas e os pedidos/ferramentas retidos. Não houve nova inferência, execução dos patches do modelo ou alteração de produto. As revisões cegas já estavam seladas. Um único caso conhecido com três repetições por braço não permite atribuir desempenho geral ao modelo ou ao Lean.

## 1. O que efetivamente encerrou cada tentativa

| Tentativa | Pedidos | Término registrado | Total conhecido da tentativa | Estado do reparo |
|---|---:|---|---:|---|
| r1-lean | 15 | `length` / `max_output_tokens` | 393.744 | Sem patch; três falhas de colisão |
| r1-native | 15 | `task_token_budget` | 436.818 | Sem patch; três falhas de colisão |
| r2-lean | 17 | `task_token_budget` | 439.076 | Reparo aprovado na verificação e revisão cega |
| r2-native | 12 | `length` / `max_output_tokens` | 300.128 | Sem patch; três falhas de colisão |
| r3-lean | 15 | `task_token_budget` | 410.746 | Patch incompleto; três falhas de colisão |
| r3-native | 8 | `length` / `max_output_tokens` | 150.665 | Sem patch; três falhas de colisão |

Os totais acima são entrada + saída retornadas pelo provedor, sem somar raciocínio novamente. São medidas sob os limites congelados, não custos de seis reparos concluídos. O estado do código é conhecido pela verificação; a interrupção da conversa não apaga nem prova sua correção.

### Saída por resposta

Os pedidos usaram `max_tokens=8192` e não especificaram `reasoning.effort`. O metadado preservado **antes da coleta** anuncia raciocínio obrigatório, esforço padrão `max` e opções `max`, `xhigh`, `high`, `medium`, `low`, `minimal`.[S1]

Nas respostas finais `r1-lean/call-15`, `r2-native/call-12` e `r3-native/call-8`, a evidência é igual nos pontos decisivos: `finish_reason=length`, `native_finish_reason=max_output_tokens`, `content=null`, zero chamadas de ferramenta e **8.190 tokens de raciocínio**. Os totais de conclusão reportados foram, respectivamente, 8.383, 8.399 e 8.392. Conservo esses totais reais, mesmo excedendo o valor solicitado; não infiro texto visível da diferença aritmética entre conclusão e raciocínio.[S2]

A documentação OpenRouter confirma que o limite de saída de Chat Completions inclui raciocínio e texto, podendo resultar em `length` e conteúdo vazio. O conjunto de metadado e respostas demonstra que esta configuração deixou três tentativas sem saída acionável. Não demonstra que um esforço menor ou um limite maior necessariamente concluiria o reparo.[D1]

### Orçamento por tarefa

O runner soma o consumo de cada pedido e testa o limite antes de admitir o próximo. Portanto, conta novamente a entrada reenviada na conversa, como consumo efetivo da API; não conta apenas novos trechos nem apenas saída. As três tentativas por orçamento estavam abaixo de 400.000 antes do último pedido e acima depois dele:

| Tentativa | Antes do último pedido | Depois do último pedido |
|---|---:|---:|
| r1-native | 385.643 | 436.818 |
| r2-lean | 391.901 | 439.076 |
| r3-lean | 365.363 | 410.746 |

Essas últimas respostas continham ferramentas válidas, que foram executadas; o próximo pedido foi barrado. O limite atuou antes das 24 respostas e 80 ações permitidas. Não encontrei erro de soma ou perda de uma resposta nesse mecanismo. Sua consequência é material: em r2-lean, o patch já estava correto, mas o agente não chegou a comunicar a entrega. O verificador externo preservou esse sucesso.[S3]

O maior pedido observado tinha 51.133 tokens de entrada, frente ao contexto anunciado de 1.048.576. Os términos examinados não são erros de janela de contexto. A soma de 400.000 é um orçamento de consumo acumulado, distinto do tamanho de uma única janela.[S1,S3]

## 2. Encaminhamento de raciocínio

Comparei as mensagens de assistente presentes nos **76 pedidos de continuação** com as respostas anteriores da respectiva tentativa: igualdade estrutural em todos, sem mensagens acrescentadas ou blocos modificados. As respostas contêm 50 blocos `reasoning.encrypted` e 29 `reasoning.summary`; não interpretei nem publiquei seu conteúdo.[S3]

OpenRouter orienta preservar o bloco completo `reasoning_details` em continuações, especialmente para formas criptografadas ou resumidas e chamadas de ferramentas. Portanto, sua presença não é um defeito demonstrado. A documentação também permite descobrir esforços suportados no metadado do modelo. Recomendo conservar esses blocos intactos e configurar o esforço explicitamente em um protocolo futuro.[D1]

Permanece incerto quanto cada bloco preservado contribuiu para a tokenização efetiva da próxima entrada. Bytes de conteúdo criptografado não são uma estimativa válida desse custo. Esta coleta não contém um contrafactual autorizado que permita atribuir o excesso de exploração ao raciocínio preservado, ao esforço padrão ou à apresentação.

## 3. Busca literal recebendo alternação aparente

A descrição enviada ao modelo diz `case-sensitive literal`, e a implementação faz `query in line`. Quatro consultas com `|` retornaram zero correspondências completas, conforme esse contrato:[S4]

| Registro da ferramenta | Consulta | Escopo |
|---|---|---|
| r1-native/call-8/tool-0 | `json-references\|jsonReferences\|Lean JSON` | tests |
| r1-native/call-14/tool-0 | `expandJsonReferences\|decodeJsonReferences` | src |
| r2-native/call-7/tool-1 | `expandJsonReferences\|Lean JSON` | src |
| r3-native/call-7/tool-1 | `expandJsonReferences\|@1` | src |

O formato sugere tentativa de usar alternação, mas a intenção não é observável diretamente. O resultado significa ausência da sequência literal inteira; não autoriza concluir ausência de cada termo. Isso é atrito de interface comprovado, sem evidência de que explique os seis términos. Não houve erro de ferramenta registrado nessas operações. A correção mínima futura é tornar a literalidade inequívoca no nome/parâmetro e no resultado, por exemplo `search_literal` e `mode: literal`, com instrução de consultas separadas. Se houver necessidade de regex, ela deve ser um modo explícito com testes próprios, sem reinterpretar automaticamente caracteres que podem ser literais legítimos.

## 4. Defeito de rotulagem corrigido isoladamente

No recontador ef9, `content=None` vira string vazia, mas `modelCompletion.finalTextPresent` era sempre `True` ao processar `stop` ou `length` sem ferramentas. Nas três respostas citadas, portanto, não existia explicação textual truncada: existia saída esgotada sem texto final.[S2,S5]

A correção local `2587214a5550196ae7ec1b348fe4c06ec5aa8c85`, em worktree novo, muda apenas essa flag para `bool(answer)` e acrescenta regressão com resposta bruta sem conteúdo, limite de saída e consumo de raciocínio. Conserva `final_truncated`, todos os tokens e a verificação do reparo. A regressão também confirma que um reparo correto continua correto sem texto final. O controle anterior mantém texto parcial reconhecido quando ele existe.

Validação: 15 testes do recontador, seis de arquitetura/ledger, typecheck e structure aprovados. Reintroduzir `True` fez a nova regressão falhar; a fonte foi restaurada exatamente e a regressão passou novamente. Somente os dois arquivos do auditor foram commitados; o executor congelado, os históricos e as respostas originais permaneceram intactos.

## 5. Mudanças mínimas justificáveis e limites da conclusão

1. Integrar a correção de rótulo e publicar uma reconciliação derivada, preservando os artefatos originais e as decisões cegas já seladas.
2. Antes de outra comparação, congelar um esforço explícito dentre os anunciados pelo modelo, como `medium`, e um limite de saída com espaço para ação/texto. Uma eventual calibração deve ser autorizada, separada e registrada; esta revisão não a executa. O raciocínio obrigatório exclui recomendar `none` indiscriminadamente.
3. Declarar se a pergunta futura é conclusão dentro de um orçamento fixo ou consumo até uma entrega verificada. O orçamento de 400.000 é legítimo como limite de consumo, mas os seis términos limitados mostram que esta configuração não mediu seis conclusões naturais. Qualquer novo teto deve ser predefinido, igual entre braços e validado antes de comparar economia.
4. Tornar a ferramenta literal mais inequívoca, sem alterar retrospectivamente suas respostas ou afirmar que isso resolveria as seis tentativas.

Há evidência de censura por limites e de calibração insuficiente para obter seis entregas comunicadas. Há um defeito de apresentação do resultado, agora corrigido. Não encontrei erro de engenharia que tenha destruído o estado de raciocínio, rejeitado as chamadas normais observadas ou contabilizado o orçamento de forma diferente do protocolo. O efeito causal de qualquer nova configuração continua desconhecido.

## Fontes

- **S1 — metadado congelado:** [provider-model.json](sandbox:/workspace/scratch/8843521056d0/muse250/work-results-48925411826/contents/preflight/provider-model.json) e [context-preflight.json](sandbox:/workspace/scratch/8843521056d0/muse250/work-results-48925411826/contents/preflight/context-preflight.json).
- **S2 — respostas sem texto:** [r1-lean/call-15](sandbox:/workspace/scratch/8843521056d0/muse250/work-results-48925411826/contents/collection/tasks/r1-lean/call-15/response.json), [r2-native/call-12](sandbox:/workspace/scratch/8843521056d0/muse250/work-results-48925411826/contents/collection/tasks/r2-native/call-12/response.json), [r3-native/call-8](sandbox:/workspace/scratch/8843521056d0/muse250/work-results-48925411826/contents/collection/tasks/r3-native/call-8/response.json).
- **S3 — pedidos e contabilidade:** respostas/pedidos sob `contents/collection/tasks/`, recalculados nesta revisão; lógica congelada em [run.py](sandbox:/workspace/scratch/8843521056d0/muse250/work-pilot-live-audit/scripts/model-utility-work/run.py). Os subtotais anteriores e posteriores correspondem aos recibos de cada última chamada.
- **S4 — contrato de busca:** [common.py](sandbox:/workspace/scratch/8843521056d0/muse250/work-pilot-live-audit/scripts/model-utility-work/common.py), [workspace.py](sandbox:/workspace/scratch/8843521056d0/muse250/work-pilot-live-audit/scripts/model-utility-work/workspace.py) e os quatro registros de ferramenta identificados na tabela.
- **S5 — classificação:** [recount.py congelado](sandbox:/workspace/scratch/8843521056d0/muse250/work-pilot-live-audit/scripts/model-utility-work/recount.py); [correção isolada](sandbox:/workspace/scratch/8843521056d0/muse250/work-pilot-auditfix/scripts/model-utility-work/recount.py) e [regressão](sandbox:/workspace/scratch/8843521056d0/muse250/work-pilot-auditfix/scripts/model-utility-work/test_recount.py).
- **D1 — documentação primária:** [OpenRouter: Reasoning Tokens](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens), seções sobre limite de saída, opções por modelo e preservação em Chat Completions. A documentação consultada orienta a interpretação; os fatos históricos de configuração vêm do metadado retido em S1.
