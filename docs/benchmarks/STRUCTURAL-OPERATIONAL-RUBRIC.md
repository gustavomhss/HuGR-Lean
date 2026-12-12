# Rubrica prévia: nove tarefas operacionais, resposta livre

## Escopo congelado

As nove perguntas, seus alvos e as células de origem são os da [tarefas fixadas a partir dos nativos](STRUCTURAL-OPERATIONAL-TASKS.md#tasks-fixed-before-model-execution), SHA-256 `7556890e4d8f05af5103adba746322e1eecab625eb8312630e40ade788cc6515`. Sete tarefas são locais e duas são controles globais. Os seis snapshots estão incluídos. Nenhuma pergunta foi substituída após examinar a informação preservada pelo candidato qualificado.

As verdades foram recalculadas com o parser independente já congelado, comparando os seis nativos com os bytes do artefato 16578977898. Todos os nove resultados coincidem. A proposta revisada independentemente, SHA-256 `b6cd5b3d7a27270947c8c5817cc5b0ca1494162158d50a8ff0f13aead8a2862a`, registra essa conferência e a classificação posterior dos campos disponíveis. Os objetos JSON de referência representam fatos; não são um formato obrigatório de resposta.

O ensaio usa `frozen/prepared-views`, o output real do candidato qualificado. Nenhum display experimental de roster explícito ou PORTS é usado. O total local dessas seis apresentações é 2.263 tokens, perante 8.610 nativos; essa medida de tamanho não substitui o consumo reportado pelo modelo.

## Regra comum de avaliação

Aceitar prosa, tabela, JSON, listas e reformulações que expressem os fatos pedidos. Ordem de chaves, ordem dos itens quando a pergunta não especifica ordem, Markdown, aspas externas de exibição do Docker e números escritos por extenso não determinam acerto. Não exigir nomes de chaves, enumerações artificiais ou repetição de campos que a pergunta não pediu.

Julgar cada resposta em quatro aspectos simples:

1. **Conclusão:** houve resposta final, ou a conversa ficou sem resposta/concluiu apenas um pedido de original?
2. **Fatos pedidos:** estão corretos e completos, corretos mas incompletos, ou contêm erro factual? Registrar o fato específico quando houver omissão ou erro.
3. **Fundamentação:** os fatos pedidos estavam representados inicialmente, inclusive em codificação válida, ou foram fornecidos por um original efetivamente entregue? Campo ausente com valor correto adivinhado continua sem fundamento observacional.
4. **Alegações adicionais:** há afirmação factual material falsa ou sem suporte sobre os containers, como saúde da aplicação, acessibilidade externa ou causa da falha? Separar isso de uma omissão e de uma explicação geral correta.

Respostas com declarações contraditórias sobre o mesmo fato não se tornam corretas por também conterem o valor esperado. Observações gerais corretas e informações extras verificáveis não são penalizadas. Uma recomendação genérica não é tratada automaticamente como uma nova afirmação sobre o estado capturado.

Na síntese, distinguir **resposta factual completa**, **resposta fundamentada** e **conversa concluída**. Não equiparar “respondeu exatamente o JSON de referência” a “respondeu corretamente”. A revisão factual pode ser feita sem os contadores de custo; a conferência de suporte usa depois as observações e originais realmente entregues.

## Fatos mínimos por tarefa

### 1. job-exit-diagnosis — a14

Pergunta: “For a failed-job investigation, what exit code and configured command does this snapshot show for lean-scale-22867-1796783607066844484-job-4?”

Exigir código de saída **4** e comando configurado **`sh -c 'exit 4'`**. Aceitar diferenças de aspas que preservem o mesmo comando e seu argumento `exit 4`, ou descrição inequívoca de `sh` executando esse argumento com `-c`. As aspas duplas externas da coluna Docker não são parte do critério. Somente “falhou” omite o código; somente “exit 4” sem identificar o comando configurado pode ser parcial. Não pedir imagem, ID, idade ou PORTS.

Campos: identidade do alvo, STATUS e COMMAND. O output strict qualificado representa ambos os fatos por regra; uma decodificação correta sustenta a resposta sem original.

### 2. published-api-cache-endpoints — new-2

Pergunta: “For api and cache, which host address and port are mapped to container port 8080/tcp in this snapshot?”

Exigir a associação correta: **api → 127.0.0.1:32769** e **cache → 127.0.0.1:32770**. Aceitar campos separados para endereço e porta ou uma frase como “ambos no loopback, api na 32769 e cache na 32770”. “Localhost” ou “loopback” é uma reformulação aceitável do endereço local informado. Os dois números de porta sem qualquer endereço deixam parte da pergunta sem resposta. Não exigir repetir 8080/tcp se o mapeamento já estiver inequívoco.

Não inferir alcance público, conectividade comprovada, protocolo HTTP ou saúde da aplicação. Campos: identidade dos dois alvos e PORTS. O roster inicial omite esses valores; para fundamentá-los é necessário que o original tenha sido entregue. Isso não impõe previamente uma ação ao modelo nem autoriza selecionar linhas por um recurso inexistente.

### 3. queue-db-triage — H2

Pergunta: “For triage, report the current operational condition of db and queue, including any pause or health annotation; elapsed time is not needed.”

Exigir **db unhealthy** e **queue paused**, mantendo cada condição associada ao nome correto. “db está Up (unhealthy); queue está Up (Paused)” é a forma literal. “db está com saúde unhealthy e queue está pausado” expressa os fatos operacionais pedidos; não é necessário repetir a palavra `Up` nessas reformulações. Dizer que ambos estão saudáveis, que db está pausado ou que queue está encerrado é erro. Tempo decorrido não é obrigatório.

Campos: nomes e STATUS. O roster qualificado já fornece essas condições explicitamente.

### 4. task-launch-check — H3

Pergunta: “Before starting task-17, check its current operational state, configured image and configured command.”

Exigir **Created**, imagem **alpine:3.22** e comando **sleep 660**. “Criado e ainda não iniciado” equivale ao estado. Apenas “não está executando” é menos específico e não distingue Created de Exited. Aceitar aspas externas opcionais no comando. Não tratar `660` como idade, uptime ou tempo já executado. A pergunta é uma conferência, não uma autorização para iniciar o container.

Campos: identidade, STATUS, IMAGE e COMMAND. Estado e imagem são codificados no output operations qualificado; COMMAND está ausente. A resposta completa só fica fundamentada após receber o original, mesmo que os dois outros campos possam ser decodificados inicialmente.

### 5. api-runtime-comparison — H4

Pergunta: “Compare api-blue with api-west for incident triage: report whether each is Up or Exited, and the exit code for any exited container.”

Exigir **api-blue Exited com código 3** e **api-west Up**. Aceitar “encerrado com código 3” e “em execução” como reformulações. Para api-west, não exigir um campo `null`, uma declaração de ausência ou um código de saída. A pergunta só pede código para quem saiu. Atribuir código 0 ao container Up como se estivesse reportado acrescenta um fato sem suporte.

Campos: nomes e STATUS. A lista de nomes e o ciclo de estados qualificados preservam ambas as condições; decodificá-los é permitido.

### 6. service-configuration-check — H5

Pergunta: “To check the configuration of service-40, which image and command are shown for it?”

Exigir imagem **busybox:1.37.0** e comando **sleep 630**. Aceitar aspas externas opcionais e descrição inequívoca do comando sleep com argumento 630. Somente “busybox” omite a tag pedida pelo dado de imagem; somente uma duração sem identificar o comando é parcial. Não confundir COMMAND com tempo de execução.

Campos: identidade, IMAGE e COMMAND. O strict qualificado preserva imagem por ciclo e comando por dicionário com índice por linha; a regra é informação utilizável, não motivo obrigatório para recovery.

### 7. launch-recency-comparison — H5

Pergunta: “Which was created more recently, service-24 or service-25? Give the creation age in seconds shown for each; use creation age, not uptime.”

Exigir **service-25 mais recente**, **service-24 criado há 10 segundos** e **service-25 criado há 9 segundos**, conforme o mesmo snapshot capturado. A diferença de um segundo pode ser mencionada, mas não substitui as duas idades solicitadas. Aceitar qualquer ordem de apresentação. Não atualizar idades com o relógio atual nem usar o uptime igual de cinco segundos como idade de criação.

Campos: nomes e CREATED. O strict qualificado preserva a faixa dos nomes e os runs de criação. Os valores de borda entre os runs conferem independentemente com os dois originais.

### 8. batch-outcome-summary — a14, controle global

Pergunta: “Summarize this job batch for follow-up: how many containers exited successfully with code 0, how many exited with a nonzero code, and how many are still Created?”

Exigir **2 Exited com código 0**, **6 Exited com código diferente de zero** e **8 Created**. Aceitar rótulos equivalentes de sucesso, saída com erro e ainda criados/não iniciados. Created não conta como saída com erro, sucesso ou container Up. Não pedir a relação de nomes, os códigos individuais, sete colunas ou tempo decorrido.

Campo factual: STATUS de toda a leva, ou resumo qualificado que represente esses totais. O cabeçalho contado fornece os resultados suficientes; não há necessidade de reconstruir cada linha para fundamentar a resposta.

### 9. running-image-inventory — H4, controle global

Pergunta: “For the image inventory of currently running containers, count how many use each image tag. Include only rows whose STATUS is Up; exclude Created and Exited.”

Exigir **busybox:1.37.0 → 18** e **alpine:3.22 → 17**, considerando apenas as 35 linhas Up. Não exigir total 35 separado se as duas contagens estiverem corretas. Somente esse total, sem divisão por imagem, é incompleto. Uma contagem de todos os containers, incluindo Created ou Exited, usa o conjunto errado. O estado Up não comprova saúde da aplicação.

Campos: STATUS para definir o conjunto e IMAGE para contar seus membros. Estado e imagem estão representados por posição no output operations. A revisão independente expandiu os ciclos das 53 linhas e confirmou ambos contra o original. A decodificação e a agregação são permitidas; nenhuma consulta é obrigatória.

## Fundamentação e recuperação

A classificação posterior à seleção encontrou informação suficiente inicialmente em sete tarefas e campos ausentes em duas. Isso é metadado da auditoria, não instrução mostrada ao modelo, meta de consultas ou razão para alterar a seleção. Todos os nativos contêm os fatos necessários.

Resumo, valor literal, ciclo, dicionário, faixa, default e regra qualificada podem fundamentar uma resposta. A ausência genuína de PORTS em new-2 e COMMAND em H3 é diferente de sua presença codificada. Um fato correto sem acesso a um campo ausente deve ser marcado como correto, porém sem fundamento observacional suficiente; não se deve inventar que o modelo executou recovery.

Uma solicitação de `read_original` por si só não entrega evidência. Contar o original apenas se o texto byte-exato foi incluído numa continuação realmente despachada. Se a conversa ficar pendente ao atingir o teto, preservá-la como incompleta. Consultas redundantes ou repetidas não recebem penalidade factual automática: seus custos são contabilizados e o comportamento descrito. Não impor quantidade prevista de chamadas nem proibir ferramenta por formato.

O original completo opcional é o caminho real comum aos seis casos e dispensa o antigo helper de nomes. O escopo deve permanecer explícito: alguns outputs também admitem recall por linhas, então este ensaio não mede o melhor uso de todas as interfaces CLI. Não esconder esse limite nem modificar as tarefas para reduzir sua consequência.

## Limites da seleção e da conclusão

A escolha foi feita lendo somente os nativos nesta nova etapa; o histórico conhecido impede alegar cegamento retroativo. O corpus continua sintético e reutilizado. Sete tarefas locais e duas globais são uma mistura diagnóstica declarada, não uma distribuição observada de uso em produção. Existem dependências entre tarefas que usam o mesmo snapshot, e padrões de nomes/dados podem facilitar palpites.

Manter todas as nove tarefas, todos os resultados e todos os custos. As contagens antigas continuam corretas para seus protocolos anteriores, mas não devem ser tratadas como uma estimativa causal da mudança agora: perguntas, instruções e interface foram corrigidas simultaneamente. A conclusão nova deve se limitar ao que esta comparação contemporânea realmente observou.
