# Revisão independente Lamport — Kafka, protocolo 7

**HOLD. A única revisão permitida não atingiu os gates de utilidade; a campanha deve parar mantendo todos os resultados.**

Fonte publicada `50a0f1459644ac783e4db239701c57b03656d268`; bundle `9303c025ee4ea82ae450d28ee90e01bfcee0b4eb11d973015406e90d182a841d`; método de adjudicação `c915af37fd209b69061cb78652de4566903555277a40fb50e49b54b0e29b6dcb`.

As 18 sessões físicas e 24 células lógicas foram avaliadas antes de consultar notas de House. O arquivo final registra cada critério original, evidência literal, flags answered/correct e afirmações sem suporte. Os critérios não foram ajustados à resposta.

## Matriz independente

| Condição lógica | Critérios completos/corretos no texto capturado | Todas as críticas com evidência válida | Aprovação integral com evidência válida | Estruturalmente válidas |
|---|---:|---:|---:|---:|
| Native | 26/30 | 4/8 | 2/8 | 8/8 |
| Candidate | 25/30 | 2/8 | 1/8 | 7/8 |
| Task workflow | 23/30 | 4/8 | 2/8 | 8/8 |

Os 25/30 critérios de texto do candidato incluem três critérios avaliáveis na última resposta capturada. Essa sessão continua inválida para qualificação por falha de encerramento e custo primário desconhecido. A coluna de evidência válida impede promovê-la como trial completo.

Há 3/18 respostas físicas e 5/24 células lógicas integralmente aprovadas nesta leitura. Seis células task reutilizam as sessões native declaradas; não houve seis chamadas adicionais.

## Falhas inequívocas da proposta

- Em difference, os dois trials candidate atribuem rejected a partition2/offset1. O resultado fornecido localiza rejected em partition1/offset2. O segundo trial também omite o status accepted pedido como contraponto.
- Em limited, os dois trials candidate listam o segundo endereço corretamente, mas emitem seu value como string vazia e afirmam que o corpo está ausente ou é desconhecido. O marcador [] carrega o valor completo e exato da linha anterior. A comparação literal confirma que apenas as versões native reproduzem ambos os corpos corretamente.
- O primeiro identities candidate conta e ordena corretamente as quatro ocorrências, mas diz que a igualdade dos payloads não é confirmada. A legenda define repetição exata. O segundo identities candidate aplica essa definição corretamente e passa integralmente.

As falhas da baseline também foram mantidas. Os dois difference native omitem accepted; respostas limited inventam ordem interna de visita/encontro a partir da ordem retornada; no-gain inclui afirmações sobre o estado global do tópico não estabelecidas pelo resultado finito. No task workflow, a ausência de event_id não é preenchida pela pergunta. A primeira resposta task deixa esse fato sem resposta; a segunda o infere explicitamente e erra.

As leituras sobre disponibilidade global e ordem interna seguem a regra previamente declarada. A lista de afirmações e evidências permite registrar eventual divergência entre revisores separadamente. Nenhuma divergência altera os bloqueios de p/o e corpo repetido.

## Encerramento da última sessão

`kafka-no-gain-candidate-2` apresentou resposta literal completa e exportação. A CLI saiu0. A barreira de evidência foi registrada em21:43:52.813Z; o backend terminou em21:43:54.351Z por SIGKILL, com forced=true e timedOut=false. O frame SSE estava completo. A terminação de socket ocorreu após o início do fechamento, mas foi corretamente considerada não esperada porque não houve encerramento normal do owner.

O campo result.error é null, mas structuralSuccess=false e os três problemas explícitos são determinantes. Não atribuí a falha a um frame truncado, a uma rejeição do provedor ou a um timeout de cinco minutos. Não houve novo trial ou reparo.

## Custos completos e desconhecidos

| Medida | Tokens |
|---|---:|
| Native, oito sessões completas | 10.975 |
| Candidate, condição completa | desconhecido |
| Candidate, subtotal das sete sessões válidas | 7.974 |
| Task workflow, oito células lógicas | 7.519 |
| Subtotal físico das 17 sessões qualificadas | 20.341 |
| Custo atribuído apenas às seis reutilizações lógicas | 6.127 |
| Subtotal lógico conhecido | 26.468 |

As 17 sessões qualificadas somam15.529 tokens de entrada e4.812 de saída. O último span preserva363+144=507 tokens como diagnóstico. A soma de todos os counters observados seria20.848, mas não substitui o total primário desconhecido: o contrato exige fechamento completo da evidência. As reduções contra native e task permanecem null; não há prova do alvo de20%.

Foram observadas18 tentativas SDK, sem retry nativo observado, reasoning0 e custo monetário reportado0. A quantidade de requisições HTTP do provedor permanece desconhecida. Não somei o parent nem detalhes de cache/reasoning duas vezes.

## Auditoria e preservação

As18 identidades nativas e36 spans são distintos. Os657.642 bytes de SSE e2.544 eventos coincidem com os ledgers; mensagens, partes finais, deltas, exportações, prompts e respostas SDK reconciliam. A menor distância entre inícios é11.595ms e não houve sobreposição de backends.17 encerramentos satisfazem o contrato; a exceção final permanece inválida.

O arquivo compactado preserva312 capturas originais,2.105.602 bytes descompactados. Verifiquei cada membro contra o diretório original e o capture-manifest. As18 cópias de resultados e seis cópias globais também são exatas.

- Archive SHA256: `9280d8fbd50c4f6c12d5a58926607ccc8945a24e2f1ea56fb9be900b02da9a1e`.
- Capture-manifest SHA256: `a3b15cc683d76c9d90cdb7f787353a97dbb78c2b22546a810dda37825dcf0997`.
- Report original SHA256: `7c89380f9add1174882bf4e22ed6724e3a4fd05e1cfca0b1da55734eb254a675`.

O relatório gerado continua sem notas. As notas deste agente estão em arquivos separados. Não executei cliente, modelo, provedor, CI ou suíte de testes; não acessei credenciais nem runtime. Nenhuma captura ou avaliação v6 foi alterada.

## Decisão

Preservar as duas rodadas e os dois pareceres independentes. Manter Kafka e multihop em HOLD, sem merge, release ou promoção sustentada por este experimento. O orçamento de uma revisão foi consumido; não recomendo outro formatter, pergunta, modelo, reparo ou campanha para procurar aprovação.
