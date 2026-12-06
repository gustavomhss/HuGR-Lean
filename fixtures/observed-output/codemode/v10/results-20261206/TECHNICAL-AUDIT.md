# Auditoria técnica cega — campanha única P10

**Resultado: conferências técnicas concluídas, sem falhas.** O launcher terminou com exit code 0 e sem sinais solicitados. Os 32 slots previstos têm observação completa, distribuídos por 24 workflows: 8 fases de geração e 24 fases finais.

Este documento verifica contabilidade, identidades, limites, transporte e recibos de encerramento. Não avalia a correção das respostas nem o conteúdo dos programas gerados.

## Vinculação

- Freeze: `3d8a39c68d2aafe58e06bab3c46942849370679e`.
- Fonte: `56206214777f3d8717a2cee124390b0710a74901`; CI canônico: `47695735797`.
- Run: `/tmp/l99-codemode-v10-run-20261206-source5`.
- Node oficial v24.22.3: `a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01`.
- OpenCode 1.18.17: `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`.
- Modelo solicitado: `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free`; as 32 identidades de resposta pertencem à lista admitida e registram `Nvidia` como provedor.
- Manifest, pins, harness congelado, árvore nativa de dependências e identidades dos 8 runtimes oficiais conciliam com seus recibos.

## Contabilidade

| Medida técnica | Valor |
|---|---:|
| Slots planejados / tentados / completos | 32 / 32 / 32 |
| Sessões nativas distintas | 32 |
| Tentativas SDK `ai.streamText.doStream` | 32 |
| Retries nativos observados | 0 |
| Slots sem tentativa ou com tentativa desconhecida | 0 |
| Tokens de entrada conhecidos | 95.594 |
| Tokens de saída conhecidos | 11.191 |
| Subtotal conhecido e total primário qualificado | 106.785 |
| Tentativas com uso desconhecido | 0 |
| Soma do campo de custo informado pelo SDK | 0 |
| Tentativas com custo SDK desconhecido | 0 |
| Consultas de disponibilidade | 0 |
| Requisições HTTP ao provedor | **Desconhecido (`null`)** |

Os tokens foram somados por tentativa SDK e conciliados com os spans brutos, com os agregados de fase e com o relatório final. Os spans pai `ai.streamText` não foram contados novamente. A soma por condição é native 32.472, lean 23.020 e codemode 51.293; estes são totais contábeis, sem conclusão sobre qualidade ou utilidade. O custo registrado é um campo do SDK; a fatura não foi verificada independentemente.

## Encerramento e limites

Os **100 recibos de filhos nativos** — 4 de setup e 96 de backend/CLI/export — registram cleanup completo, sem force, sem pipes herdados fechados à força e sem filhos remanescentes. Os **8 runtimes oficiais** também registram encerramento completo, sem force ou filhos remanescentes. As identidades worker/supervisor conciliam internamente; não foi feita inferência de liveness por PIDs de outro namespace.

Em todas as 32 fases, a barreira de evidência precede o fechamento real da SSE; o encerramento do backend precede o fechamento do receptor OTLP. Nenhum receptor precisou destruir uma conexão. Os 37 recibos de preparação/revalidação de dependências — 1 preparação, 4 guardas de setup e 32 guardas por fase — conciliam com a árvore qualificada; a validação da fonte também foi conferida.

| Limite | Maior valor observado | Teto mantido |
|---|---:|---:|
| Fase de geração | 21.988 s | 120 s |
| Workflow inteiro | 65.772 s | 300 s |
| Cleanup nativo | 84.716 ms | 10.000 ms de reserva |
| Fechamento SSE | 6 ms | 1.000 ms |
| SIGTERM até encerramento do backend | 79 ms | 5.000 ms |
| Processo do runtime oficial | 738.873 ms | 45.000 ms |

O menor intervalo observado entre inícios de spans SDK foi 11.577 s e entre timestamps de guardas somente leitura foi 11.490 s. O driver congelado impõe intervalo monotônico de 10 s antes de `observe`; os valores monotônicos exatos de `phaseStarted` não são persistidos. Esses dois intervalos são corroboração observada, não medidas de requisições HTTP.

## Artefatos e limites da auditoria

`audit.json` contém 1,957 conferências técnicas, todas aprovadas, além dos metadados por fase, workflow, runtime, processo, dependência e hashes de cada fonte utilizada. `audit.py` é o auditor somente leitura. JSONs que também contêm payloads foram acessados apenas por seleção explícita de metadados; respostas, programas, raciocínio, argumentos de ferramentas, consoles e arquivos de grading não foram inspecionados ou avaliados.

A primeira execução do auditor está preservada em `auditor-development-r1`. Ela tinha duas suposições de schema incorretas: esperar `inputTokens`/`outputTokens` no agregado da fase, que conserva apenas `primaryTokens`, e exigir igualdade de milissegundo entre o timestamp interno do receiver e o timestamp externo do callback, que ficou 1 ms posterior em uma fase. A correção verifica a contabilidade nos spans/tentativas e a ordem temporal real com o mesmo limite de 1.000 ms. Nenhum recibo, harness ou execução da campanha foi alterado; não houve nova requisição.

A auditoria não concede aprovação semântica e não infere o número de chamadas HTTP ao provedor. A revisão semântica independente permanece separada.
