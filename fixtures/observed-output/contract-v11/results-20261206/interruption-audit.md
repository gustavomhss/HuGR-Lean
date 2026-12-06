# Auditoria da interrupção administrativa do Protocolo 11

**Estado: encerramento obrigatório, sem retomada ou substituição de slots. Uma submissão ao host nativo está comprovada; tentativas SDK, requests HTTP do provedor, tokens e custo permanecem desconhecidos. Nenhuma resposta final está disponível. Os 31 slots seguintes não foram iniciados.**

Este documento é uma auditoria derivada, produzida por um revisor de IA sob a lente de invariantes/proveniência. Não é o `report.json` do runner e não reconstrói um encerramento nativo que não foi observado. Não há julgamento semântico de resposta.

## Escopo e vínculos

A inspeção foi local. Não executei OpenCode, launcher, modelo, provider, chamadas externas, novos controles nativos ou novas capturas. Não li credenciais ou valores de ambiente. Não editei o estado original da execução ou fontes. A auditoria conserva apenas projeções dos registros da sessão deste run e trechos selecionados de seu log, com hashes dos arquivos de origem. Nenhum banco global é retido para publicação.

- Run original: `/tmp/louis100-p11-execution-20261206`.
- Freeze indicado no launcher: `b14d22136d3a8bd9761a622dbc81345a06217a6c`.
- Candidato: `3ca6ca31fd295cd8d313da84e31062392cf8b7be`.
- Manifest: `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5`.
- Pins: `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9`.
- Admission: `9889384e44ba85e0f8ee0d18620665855c774be8c1d52bd822ad44f3bf999f19`.
- Task revision: `156bfdd4360adc2afd8d869912a89e20587360d66469cebd72493f5a959e8173`.

O manifest e o admission copiados no run coincidem com os hashes declarados em `run.json`. O prompt e o sistema persistidos no primeiro slot coincidem com seus respectivos hashes congelados.

## Progresso comprovado

| Horário UTC em 2026-12-06 | Evidência local |
|---|---|
| 22:47:02.381 | Launcher registrou o início e o processo do runner. |
| 22:47:04.332 | `run.json` foi gravado após as verificações iniciais. |
| Antes do primeiro workflow | Setups current e explicit concluíram version/model metadata, com recibos de processo normais e `metadataReadOnly:true`, `modelCalls:0`. |
| 22:47:18.429 | O primeiro slot registrou backend pronto, PID 123, supervisor 122 e identidade de starttime. |
| 22:47:18.528 | SQLite e log registraram a sessão `ses_db275b4ffffe0iq6RFbYuv48NU`, no cwd exato deste run. |
| 22:47:19.378 | A mensagem user foi criada na sessão; seu part de texto foi persistido em 22:47:19.834–19.835. |
| 22:47:19.847 | Foi criado um registro inicial de assistente, sem resposta. |
| 22:47:19.963 | O log do mesmo processo nativo registrou entrada em `stream`, com OpenRouter e o Nemotron pinado. |
| 22:47:19.973 | O log registrou `llm runtime selected`. |

O part de texto user tem **23.712 bytes**, SHA-256 `6c20d1abb773f983a2ca2c4ac870de6810753236fd37dfd7d206b7740fd29539`, exatamente igual ao prompt congelado de `case-1-versions-native-current-1`. Existe uma mensagem user e um registro inicial assistant nesta sessão, e existe somente um part, pertencente ao user. Não há part de texto, reasoning, finish ou resposta do assistant na projeção consultada.

Isso comprova que a submissão entrou no **host OpenCode** e que o host entrou no caminho de processamento/stream. **Não comprova envio HTTP, recebimento pelo provedor, geração concluída ou qualquer quantidade de tokens.** O registro do modelo no assistant identifica a configuração selecionada, não uma identidade de resposta observada do provedor.

## Accounting que pode ser encerrada honestamente

| Campo | Valor sustentado |
|---|---|
| Slots planejados | 32 |
| `nativeSubmissionKnown` | **1**, significando submissão ao host nativo |
| Primeiro slot `attempted` | `true`, com essa definição explícita |
| Slots seguintes `attempted` | `false` para os 31 restantes |
| `observedSDKCalls` | `null` |
| `providerRequestCount` | `null` |
| `nativeRetries` | `null` |
| Input, output e `primaryTokens` | `null` |
| Custo monetário | `null` |
| Respostas finais registradas | 0 |
| Respostas finais qualificadas | 0 |
| Julgamentos semânticos | Nenhum; permanecem `null` |

Os contadores zero de tokens/custo no SQLite correspondem ao estado inicial sem conclusão. O schema possui defaults zero e a mensagem assistant não possui dados de conclusão. Esses zeros **não podem ser promovidos a observação de uso zero**. Também não se pode inferir uma chamada SDK completa a partir do único evento de log `stream`.

Não existem registros qualificados de attempts do SDK. Um subtotal matemático de um ledger vazio, se usado por uma projeção administrativa, deve ser descrito como ausência de custos conhecidos, sem representar custo efetivamente incorrido de zero. A qualificação sintética retida em `admission-evidence/ci-unpacked/` possui seus próprios requests, respostas e contadores históricos. Esses arquivos são evidência de admissão e **não entram nas contagens do run interrompido**.

Somente o diretório do primeiro workflow foi criado. Nenhum diretório, prompt, backend-ready ou result existe para os 31 posteriores. Em conjunto com a sequência serial do runner, que aguarda o primeiro workflow antes de prosseguir, isso sustenta o ledger dos 31 não iniciados. A auditoria JSON inclui todos os IDs e ordinais, sem remover slots.

## Evidência de encerramento ausente

No primeiro slot não existem `result.json`, `process.json`, `backend-process.json`, `export-process.json`, `session.json`, `native-session.json`, `sdk-spans.json`, `sdk-system-delivery.json`, `telemetry-status.json`, transcript SSE/NDJSON, status dos eventos, evidence barrier, native lifecycle ou stdout/stderr terminais. No diretório raiz não existem o `report.json` nativo, grading-template ou setup-error final.

O launcher conserva `status:"running"`, stdout/stderr vazios e nenhum campo terminal de exit/endedAt. Esse valor é um registro de início que ficou sem atualização. Ele não prova que a execução permaneça ativa.

Uma consulta somente-leitura a `/proc` não encontrou os PIDs 15, 122 e 123. A ausência atual desses processos não demonstra o tipo, ordem, duração ou normalidade da parada. Não há prova dos drains, receipt de SIGTERM normal ou ausência de cleanup forçado; portanto, **cleanup e observação permanecem não qualificados**. O protocolo exige stop sob essas condições independentemente da correção de qualquer resposta.

## Origem real do corpus

A proveniência retida sustenta **dados controlados produzidos por código em uma captura nativa sobre Kafka descartável no Linux CI**. O manifest original é `1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2`.

A captura ocorreu no run `47705392574`, attempt 1, source `e98af7997b1394f6ef3ed6ecdcc2771f6d657a59`, concluído com sucesso. O código `capture-native.mjs` define o payload, cria os tópicos, gera seeds, escreve padding e executa a sequência de casos. Os brokers foram formatados separadamente e usaram endpoints loopback. O produtor kafka-mcp foi o binário pinado não modificado, commit `0988c0c220d909d40643632ef875c4a568a0f089`, tag `v0.2.8`, hash `cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332`.

Os recibos de runtime, supervisão e captura, o manifest e o ZIP/index de CI documentam essa origem. `modelCallsForConstruction` é zero. O fato de os resultados serem nativos significa que foram emitidos pelo produtor real; não os transforma em logs de uma instalação privada de produção. Estes artefatos não sustentam essa caracterização do payload.

O operador informou que a plataforma rejeitou automaticamente a ação por considerar insuficiente a autorização end-user para OpenRouter, uso de credencial e payload caracterizado como “private Kafka captures”, e encerrou a sessão. **O motivo administrativo deve ser preservado como o resultado da plataforma, em seu registro original.** Ele não é inferível apenas do SQLite ou dos arquivos nativos. A constatação sobre a origem controlada do corpus não anula, contorna ou autoriza repetir a ação rejeitada.

## Método de leitura SQLite e limite de preservação

As consultas usaram `mode=ro` e `PRAGMA query_only=ON`; nenhuma instrução SQL de modificação foi executada. A primeira consulta do schema no banco original produziu uma diferença no conjunto de hashes main/WAL/shm. O mtime do arquivo `-shm` coincide com essa leitura, enquanto main e WAL mantêm os horários da execução interrompida. Isso é compatível com bookkeeping de leitores do SQLite e não é apresentado como acesso byte-idêntico ao arquivo de memória compartilhada.

As consultas posteriores aos registros da sessão usaram uma cópia transitória de main+WAL+shm, aberta em modo somente-leitura, para incluir o estado committed do WAL. Os três arquivos originais permaneceram byte-idênticos durante essas consultas. A cópia transitória foi removida. O extrato final limita-se à sessão do cwd deste run, suas mensagens, metadados/hash do part user e eventos selecionados do mesmo run nativo. Nenhum conteúdo de outras sessões, banco global, credencial ou ambiente foi publicado no extrato.

## Destino dos registros

O preparador pode reter estes três arquivos derivados ao lado dos originais preservados, com sua derivação explícita. Deve conservar o evento de rejeição administrativa, a ausência de terminalreport e todos os slots. Não deve fabricar um `report.json` como se fosse emissão do runner, inferir custo zero, atribuir falha semântica ao modelo ou repetir o primeiro slot.

Uma execução futura exige autorização explícita do usuário para destino/payload e um protocolo prospectivo separado. Não é resume, repair ou substituição da matriz P11 interrompida.

## Artefatos desta auditoria

- `louis100-p11-interruption-audit.json`: inventário de evidências, ledger dos 32 slots, campos conhecidos/desconhecidos e proveniência. SHA-256: `1db4af4dcdc33a699a761c795d87ecd02c4a645ae6462f1fc13004b92344b48d`.
- `louis100-p11-interruption-native-extract.json`: extração determinística escopada de SQLite e log, vinculada aos hashes dos arquivos originais. SHA-256: `1ae05a85a212e5f9be8441948d9f5b96079b5f0c4e04c5fc1e0b38e4f763706e`.
- Este Markdown explica a interpretação e os limites das duas projeções.
