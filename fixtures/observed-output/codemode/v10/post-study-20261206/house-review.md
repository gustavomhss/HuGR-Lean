# Próximo passo após P10 — revisão adversarial independente

## Recomendação

**Encerrar a campanha atual em HOLD e fazer um diagnóstico prospectivo do contrato de resposta, sem alterar o reducer, trocar modelo ou abrir outra matriz agora.** A menor entrega útil é uma especificação curta e verificável que torne explícitos os componentes de um endereço e a origem de cada afirmação. Ela deve incluir uma hipótese falsificável e condições de abandono. Não há evidência suficiente para justificar outra arquitetura de compressão. [1–4]

P10 demonstrou economia de tokens neste corpus; não demonstrou utilidade suficiente para promoção. Manter integralmente o gate de 100% dos critérios críticos, preservação e redução de pelo menos 20% do custo completo. Manter P10, suas respostas, revisões e notas imutáveis. O plano manda parar depois da revisão permitida; um eventual experimento seguinte precisa ser uma proposta separada, não a continuação automática dos 32 pedidos. [1,3,4]

## Diagnóstico: qual mecanismo falhou?

| Observação | Classificação sustentada | O que não demonstra |
|---|---|---|
| C1 e C3: todas as seis respostas de cada caso omitiram os clusters dos endereços atuais. | Incompletude de resposta sob o rubric congelado. As perguntas pedem “address”, mas não enumeram seus quatro componentes. | Cluster errado, rota corrompida ou campo perdido por Lean. Os campos estão literalmente presentes nas views. |
| C2: todas as seis respostas atribuem ao resultado falho o endereço pretendido nos argumentos. O item retornado contém apenas `index` e `error`. | Confusão entre intenção e evidência observada. A pergunta já dizia “failed result itself”. | Um defeito exclusivo de compressão; a mesma falha aparece em Native e Code Mode. Tampouco prova que o endereço pretendido estava errado: a atribuição ao recibo é que não tem suporte. |
| C1: as duas respostas Lean elevam origem anterior de cópia a origem da produção. | Inferência além da evidência. Headers de produção não informam o tópico da produção inicial. | Que a origem de produção seja necessariamente outra; o problema é afirmar o que o capture não estabelece. |
| C4: Native inventa inexistência de registro; Lean evita isso. | Variação de respostas sob entrada idêntica. | Benefício causal da compressão: Native e Lean receberam prompts byte a byte iguais nos dois trials. |
| R11 descreve incorretamente quais valores foram expandidos. | Uma dificuldade localizada de leitura/explicação da notação merece atenção futura. | Razão suficiente para reescrever a representação: os índices 0 e 9 estão expandidos e os dez demais valores referenciam 0; a resposta identificou corretamente version 2. R09/R19 usam referências válidas. |

Fontes: packet e reconciliation [2]; views/prompts congelados [5]. Os oito critérios críticos perdidos por Lean se decompõem em quatro incompletudes de endereço, duas atribuições indevidas de origem ao resultado falho e duas inferências indevidas sobre produção. Essa decomposição explica o resultado; não muda nenhum julgamento.

**Contra a hipótese fácil “faltou mandar não inventar”:** o `SYSTEM` congelado já contém “Distinguish requested arguments from facts reported by the result” e “Treat unsupported conclusions as unknown”. Portanto, acrescentar outra advertência genérica não é correção demonstrada. Há indícios de falha comum de seguimento de instruções/evidência, além da ambiguidade de completude dos endereços. [5: `harness/utility.mjs`, `SYSTEM`]

O modelo é um candidato causal plausível, mas P10 não compara modelos. A representação também pode afetar a facilidade de leitura, mas o padrão comum das falhas não identifica esse efeito. Não se deve converter “o baseline também errou” em aprovação de Lean. Native 24/32, Lean 24/32 e Code Mode 25/32 são contagens descritivas de quatro casos vistos, repetidos duas vezes. Os créditos integrais 0/8, 2/8 e 2/8 não estabelecem superioridade de Lean ou Code Mode. [1,2]

## Trabalho mínimo proposto, antes de qualquer nova inferência

Produzir **um documento prospectivo de diagnóstico**, com estes quatro componentes:

1. **Contrato público de resposta.** Definir endereço como `(cluster, topic, partition, offset)`, com componentes ausentes explicitamente marcados. Exigir que afirmações sobre recibos identifiquem a origem da evidência e o caminho do campo retornado. Preservar tipos observados. Separar valor solicitado, fato retornado e conclusão ainda não estabelecida. O contrato deve valer igualmente para Native e Lean e para qualquer resultado suportado, sem valores dos casos.
2. **Delta concreto de formato, não só nova advertência.** Candidato para revisão: “Para cada endereço solicitado, apresente todos os componentes reportados e marque os não fornecidos. Identifique se a evidência veio dos argumentos, de um campo do resultado ou de metadados históricos; indique o caminho correspondente. Se uma conclusão não for estabelecida pela captura, registre-a como indeterminada.” Isso é uma hipótese pós-P10, ainda não uma melhoria validada. Evitar um grande esquema obrigatório antes de mostrar que os campos mínimos eliminam a ambiguidade.
3. **Checagem offline do alinhamento pergunta–rubric.** Verificar se o contrato público permite saber, sem ler o gabarito, quais componentes e tipos são exigidos. Registrar separadamente omissão, contradição e inferência sem suporte; todos continuam bloqueantes quando críticos. Para avaliações futuras, os revisores precisam receber também a notação efetivamente entregue e sua legenda, sem custos/rótulos administrativos, para evitar repetir a objeção indevida a `=0`. A possibilidade de reconhecer a condição pela notação deve ser declarada.
4. **Proposta fechada de teste futuro e abandono.** Se houver interesse em investir mais, comparar contrato atual versus candidato nas duas representações, mantendo modelo/reducer/runtime fixos; mudar essas variáveis simultaneamente impediria identificar a causa. Code Mode não é necessário para esse diagnóstico. Fixar corpus, orçamento, critérios e encerramento antes de solicitar autorização para novas chamadas. O desenho pode ser revisto para reduzir custo, mas não pode dispensar o controle Native sob o mesmo contrato.

Não implemente agora uma camada de síntese, um reparador de respostas, um decoder semântico ou um segundo modelo. Eles aumentariam custo e mecanismos antes de resolver a causa mais próxima. O resultado de P10 não autoriza esses passos. [3,4]

## Evitar ensino de respostas e overfitting

Os quatro casos existentes já são material de desenvolvimento. Uma futura melhora neles seria regressão/diagnóstico, não validação independente. Não colocar números de índices, contagens, nomes de tópicos, versões esperadas ou conclusões desses casos no contrato. Não promover por uma nova repetição desses mesmos dados.

A checagem offline pode usar controles contrastivos dentro da gramática admitida: clusters diferentes; ausência versus presença real de campos; valores iguais com ocorrências diferentes; metadados históricos que não completam a cadeia; operações sem escrita com estado externo desconhecido. Controles sintéticos verificam regras e conservação, não utilidade real. Para validar utilidade, separar capturas novas não vistas, selecionadas independentemente e congeladas antes de ajustar o candidato. Variar as relações que mudam a resposta correta, não apenas renomear os quatro casos. Não ajustar o contrato após ver respostas do holdout.

## Disconfirmação e condições de parada

- **Contrato inadequado:** se um revisor só descobre uma exigência crítica lendo o gabarito, corrigir a proposta antes de executar; jamais corrigir P10 retroativamente.
- **Modelo/contrato continuam insuficientes:** se Native ainda não respeita fronteiras de evidência com o contrato explícito, não tentar curar isso com compressão. Encerrar o diagnóstico e considerar, separadamente, uma comparação de modelo sob contrato fixo.
- **Problema específico de Lean:** somente uma falha crítica reproduzida em Lean e ausente no Native correspondente, com evidência apontando para a notação, justifica investigar alteração da view; igualdade de contagem agregada não basta.
- **Preservação ou economia falham:** qualquer perda de campo/tipo/ordem/ocorrência, qualquer critério crítico perdido, ou economia inferior a 20% contando o novo contrato e a saída completa mantém HOLD. O aumento de estrutura da resposta pode consumir a economia observada; não reutilizar 29,108% como previsão.
- **Orçamento:** executar no máximo o diagnóstico prospectivamente autorizado, sem retries adaptativos nem uma sequência de protocolos até encontrar um resultado favorável. Falha encerra a hipótese avaliada; não autoriza crescimento arquitetural.

## Evidência consultada

[1] `fixtures/observed-output/codemode/v10/results-20261206/{README.md,decision.json}`.

[2] `fixtures/observed-output/codemode/v10/results-20261206/grading/{reconciliation.json,reviewer/packet.json}`; respostas R02/R13, R09/R19, R11/R15 e R03/R20 inspecionadas diretamente.

[3] `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md`, especialmente pergunta/escopo, imutabilidade e accounting/grading/decision.

[4] `docs/plans/observed-output/PLAN.md`, seção “Utility gate — fixed before implementation”.

[5] `fixtures/observed-output/codemode/v10/admission/source-56206214/prepared.zip`: prompts Native/Lean, views dos casos 1–3, controle byte-idêntico do caso 4 e `harness/utility.mjs`. No caso 1, a view contém 12 campos `source_cluster`, 12 `destination_cluster`, dois valores expandidos e dez referências `value:=0`.

Revisão produzida sem novas chamadas ao provedor, sem acesso a credenciais, sem alterações no repositório e sem leitura de outras novas revisões.
