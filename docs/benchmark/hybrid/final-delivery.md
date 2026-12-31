# Encerramento da qualificação do controller híbrido (#314)

**Concluído. Não é um benchmark de eficiência do Lean.** Foram contabilizadas 256/256 conversas e 384 fases planejadas, das quais 381 observadas; 256 outcomes, duas interrupções de transporte preservadas, zero slots sem iniciar e nenhuma repetição de uma conversa iniciada. A coleta está encerrada. Não houve avaliação paga, mudança de modelo, produto, release ou merge. PRs #311–313 intactos.

## 1. Pergunta e desenho

O #313 evidenciou que uma resposta correta podia ser registrada como erro apenas por ter saído no chat em vez de chamar a ferramenta obrigatória. Esta última calibração isolou, prospectivamente, lembrete por pergunta (R), envelope JSON consistente (E) e permissão de responder na ferramenta **ou** JSON direto (F). O juiz é o mesmo em todos os braços; sua avaliação estrita histórica é reportada, não usada como métrica primária. Dois cenários (Coverage registrado e Large stress sintético), duas perguntas X/Y em XY, YX, X, Y, quatro repetições: 32 blocos pareados de oito condições. Cada condição tem 32 conversas e 48 fases. Mesmo modelo NVIDIA Nemotron 3.5 Lightning free, endpoint 20260807 NVFP4; mesmo Lean CLI 0.16.2, ferramentas, gabarito e limites. **Nenhum braço Raw, RTK ou MCP neste estudo.**

- Primário: todas as fases da conversa entregam JSON exato e fundamentado, qualquer canal.
- Legado: todas as fases também satisfazem o contrato de submissão pela ferramenta answer.
- Evidência, factualidade, forma, canal, tokens, ferramentas, tempos e ausências são contadores distintos.
- Dados não observados são ausentes na análise pareada, nunca imputados; o denominador planejado não exclui interrupções.

## 2. Resultados consolidados, sem reclassificar o passado

| Braço | Intervenção | Conversas corretas JSON /32 | Conversas estritas /32 | Fases observadas /48 | JSON fundamentado | Estrito | Tokens conhecidos |
|---|---|---:|---:|---:|---:|---:|---:|
| A | controle | 31 | 16 | 48 | 46 | 30 | 153878 |
| B | lembrete | 31 | 31 | 46 | 46 | 46 | 184083 (1 chamada sem usage) |
| C | envelope | 32 | 27 | 48 | 48 | 42 | 151738 |
| D | permissão dual | 29 | 12 | 47 | 45 | 26 | 162259 (1 chamada sem usage) |
| E | lembrete + envelope estritos | 32 | 31 | 48 | 48 | 47 | 173182 |
| F | lembrete + permissão dual | 32 | 15 | 48 | 48 | 24 | 182064 |
| G | envelope + permissão dual | 29 | 14 | 48 | 45 | 29 | 142296 |
| H | híbrido + permissão dual | 32 | 18 | 48 | 48 | 29 | 165029 |

Todas as 381 fases observadas estavam fundamentadas (100%). **374/381 = 98,2%** JSON exato fundamentado (também factualidade restrita), contra **273/381 = 71,7%** estrito. Das 108 fases sem submissão válida, 101 continham JSON exato fundamentado: uma penalização de canal, não erro de conhecimento. 164/256 completas estritamente; 90 strict_failed; duas provider_interrupted. O primário programado foi 248/256 conversas completas (96,9%). Esta é uma medida da tarefa artificial, não de êxito em engenharia real.

## 3. O híbrido substitui B ou C?

**Não demonstrou superioridade de correção sobre seus ingredientes.** Comparações abaixo são por conversa, no mesmo cenário, sequência e repetição, em pares realmente observados. Todos os pares de custo E–B, E–C e H–E também satisfazem o primário em ambos os braços; não é economia por seleção de apenas um vencedor.

| Contraste | Pares | Primário (alto − baixo) | Estrito (alto − baixo) | Tokens médios (alto − baixo) |
|---|---:|---:|---:|---:|
| E − B | 31/32 | 0 pp | −3,2 pp (uma perda) | −431 |
| E − C | 32/32 | 0 pp | +12,5 pp (quatro ganhos, nenhuma perda) | +670 |
| H − E | 32/32 | 0 pp | −40,6 pp (um ganho, 14 perdas) | −255 |
| F − B | 31/32 | 0 pp | −54,8 pp | −122 |
| G − C | 32/32 | −9,4 pp | −40,6 pp | −295 |
| D − A | 31/32 | −3,2 pp | −9,7 pp | +268 |
| H − F | 32/32 | 0 pp | +9,4 pp | −532 |
| H − G | 32/32 | +9,4 pp | +12,5 pp | +710 |
| H − D | 31/32 | +6,5 pp | +16,1 pp | +27 |

Os contrastes de custo são pares com uso integralmente conhecido, não a diferença de totais brutos; nos contrastes que contêm insucesso, a versão em sucessos de ambos também está em `direct-pairs.csv`. Por exemplo, H−G +925 tokens nos 29 pares mutuamente corretos; H−D −59 nos 29. As magnitudes não estabelecem significância ou generalização.

- Coverage: E−B estrito −6,25 pp (16 pares), custo −324 tokens; E−C estrito +25 pp, custo +484. Large: E−B estrito empata (15 pares completos), custo −546; E−C empata (16 pares), custo +857. A exatidão neutra empata em todos esses pares. Portanto o ganho estrito do híbrido sobre C foi restrito a Coverage.
- B aceitou 46/46 fases observadas, inclusive 15/15 primeiras e 15/15 segundas. E aceitou 47/48, com 16/16 primeiras e 15/16 segundas. A interrupção HTTP 502 de B explica a diferença 31/32 vs 32/32 no primário programado; não imputar que B erraria ou acertaria naquele caso.
- Se o contrato de produção requer ferramenta answer, **B é a referência mais simples de aderência**. E pode ser alternativa para menor uso pareado que B, mas não é superior em exatidão nem aderência, e a economia é descritiva. Se o controller realmente aceita JSON fundamentado em qualquer canal com a mesma validação, **C é a opção individual de menor consumo conhecido**, 32/32 exato, e custa menos que E nos pares; não se pode chamá-lo de opção de produção sem testar tarefas reais. H também preservou exatidão, mas a permissão reduz fortemente a submissão legada. Não há vencedor universal.

## 4. Efeito factorial e inversão X/Y

Efeitos de conversa em 30/32 blocos completos de oito células, calculados exatamente conforme preregistro (diferença marginal média, interações diferença de diferenças, pp):

| Métrica | R | E | F | R×E | R×F | E×F | R×E×F |
|---|---:|---:|---:|---:|---:|---:|---:|
| JSON neutro | +4,2 | +0,8 | −2,5 | −1,7 | +5,0 | −1,7 | +3,3 |
| Legado estrito | +19,2 | +10,8 | −37,5 | −15,0 | −25,0 | −8,3 | +43,3 |
| Tokens (unidades, não pp) | +725,8 | −472,2 | −88,1 | +89,9 | −134,4 | −334,6 | +516,0 |

No nível de fase (45/48 blocos completos), F tem efeito de −31,1 pp no estrito e −1,1 pp no JSON neutro. A grande interação do legado não é ganho em conhecimento. Por exemplo, F muda a liberdade de resposta no prompt, não o juiz; o legado penaliza comportamento expressamente permitido. O fato de G e D terem algumas falhas neutras impede afirmar que permissão é sempre inócua.

| Braço | Estrito primeira / observada | Estrito segunda / observada | Estrito isolada / observada | JSON primeira | JSON segunda | JSON isolada |
|---|---:|---:|---:|---:|---:|---:|
| A | 14/16 | 4/16 | 12/16 | 15/16 | 15/16 | 16/16 |
| B | 15/15 | 15/15 | 16/16 | 15/15 | 15/15 | 16/16 |
| C | 15/16 | 13/16 | 14/16 | 16/16 | 16/16 | 16/16 |
| D | 12/16 | 5/16 | 9/15 | 15/16 | 15/16 | 15/15 |
| E | 16/16 | 15/16 | 16/16 | 16/16 | 16/16 | 16/16 |
| F | 9/16 | 4/16 | 11/16 | 16/16 | 16/16 | 16/16 |
| G | 12/16 | 8/16 | 9/16 | 15/16 | 16/16 | 14/16 |
| H | 10/16 | 9/16 | 10/16 | 16/16 | 16/16 | 16/16 |

Comparando **a mesma pergunta** X em XY/YX/X isolado e Y em YX/XY/Y isolado, segundo−primeiro estrito: A −62,5 pp em 16 pares, B 0 em 14 pares, C −12,5 em 16, E −6,25 em 16, H −6,25 em 16. Delta JSON neutro A/B/C/E/H é 0. Esse contraste incorpora história e evidência acumulada, não efeito puro do índice posicional. As tabelas de cenário, X vs Y, posição, pares, interações e transições estão integralmente em `groups.csv`, `matched.csv`, `contrasts.csv`, `relative-to-A.csv`, `transitions.csv`, `factorial-blocks.csv`, `factorial-summary.csv` e `direct-pairs.csv`. O relatório independente aplica todos os estratos planejados. Não fazemos testes de significância pseudorreplicados.

## 5. Falhas, custo e o que o resultado não prova

- Dois HTTP 502, em B large-1-XY (duas fases não observadas) e D coverage-3-X (uma). Ambos tinham evidência antes do request interrompido; não há perda comprovada de dados. Mantidos como ausência observada no pareamento e falha no planejado, sem reroll.
- Sete fases com comparação factual falsa: seis objetos JSON com schema incompatível, e **uma discordância de valor com forma exata** (D coverage-4-XY, Y segunda). Não é legítimo chamar todas de alucinação. Nenhuma fase observada sem evidência. `fact-mismatches.csv` preserva classificação sem resposta bruta.
- **Zero tentativas nativas de recall** e 314 tentativas de ferramentas genéricas, zero erros de ferramenta. Isso é uma limitação central: o instrumento calibra o contrato de resposta, não a eficácia do mecanismo de recall do Lean.
- 721 gerações scored, 1.314.529 tokens reportados, duas chamadas com usage/cost não reportado (já incluídas nas 721). Preço da rota autenticada $0, custo reportado $0; ausências explícitas. Não extrapolamos latência porque pacing, oito segundos por lane, variação de largura da wave, fila do runner e provider interferem. Schema/message bytes, prompt/completion/reasoning/cache, provider/pacing/elapsed e chamadas por fase/arm estão nos CSV. Não se soma reasoning/cache ao total.

## 6. Encerramento e próximo experimento

Chega de confundir acerto formal com eficiência do produto. #311 foi uma comparação artificial de braços que misturava camadas de contexto, limites de visualização e aderência ao contrato. #312–314 foram calibrações do instrumento. **O objetivo do próximo benchmark deve ser:** o mesmo agente resolve a mesma tarefa real de engenharia com qualidade não inferior usando menos tokens/tempo quando apenas a camada de contexto é Lean?

Recomendação de desenho (não executada): congelar tarefas reais de manutenção de software, uso de testes externos/regressão e revisão independente do diff; parear os mesmos snapshots, modelo, prompt, orçamento, ferramentas funcionalmente equivalentes, ordem contrabalanceada e sementes/repetições, braços Raw/RTK/Lean CLI/Lean MCP quando comparáveis. Não forçar recall nem canal artificial; registrar quais mecanismos foram espontaneamente usados. Outcome primário deve ser tarefa real resolvida e verificada, com critérios externos idênticos; custo/tempo/chamadas por tarefa programada e também pares mutuamente resolvidos, sem descartar insucessos, infraestrutura ou desconhecidos. Variar tarefas e repositórios antes de generalizar. Não iniciar outra campanha sem o novo escopo congelado. Nenhuma recomendação de rollout, superioridade comercial ou alteração de produto decorre do #314.

## 7. Evidência e reprodução

- Preregistro `3ce65c0b6abd1aac2df25e6cd69cc34a3799755f`, controller `f757d378c601493f41c11472571f054d925a0cdb`, schedule SHA256 `b97794e8bcda573845b4197d36ba8e538dfb6a56b8ae4e119f9296475bee83d2`. Cabeça de coleta final `de4908e41a54c709e67c6e680e2607a358b21ffe`; checkpoint `b68de6847f4aa39642ffd5e260fccdbc8c6dffc7c60c03362db76606fdd94983`.
- CI prep [51873537507](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51873537507), controller [51873838737](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51873838737): 512 scripted conversations/768 phases, 64 paridades de wire/evaluation A–D com #313, 25 testes TS, mutações e álgebra factorial. Fake crash/cold resume [51874028323](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51874028323), [51874268686](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51874268686): 24 starts fake, 23 outcomes, um orphan intencional preservado. Diagnóstico real não pontuado [51874609480](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51874609480), quatro gerações livres, duas questões corretamente respondidas, sem tool coercion.
- Wave [1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51874918849): 127/127, 128 alocados, uma interrupção; 917 quota, 896 reservados, largura 16. Wave [2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51883607687): 113/113, 129 alocados, 16 intocados (cinco após interrupção e 11 por reserva local); 569 quota, 540 reservados, largura 17. Wave [3](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51891350552): 16/16, 249 quota, 191 reservados, largura 7, aggregate green. Nunca repetir start. Todos os checkpoints e hashes no manifesto.
- [Auditoria independente secretless](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51894356825), head `a401491994883ac4ccf33f74533a2918fd8f3387`, artifact 17891381841, SHA256 `dc6f4a8bbe0fb0c432b49f4efb625fc95059ddb0ea0879cc1c682d14f378f01a`: metadados/digests das três waves, ZIPs, input, agenda, integridade do journal, mesmos valores do relatório final, 832 artifacts no manifesto, 14 arquivos sanitizados e SHA256SUMS. Todos os 27 jobs de exportação concluídos; sem inferência.
- [Arquivo de evidência principal](results/audit-summary.md), [relatório de observação](results/observed-report.md), [slots](results/slots.csv), [phases](results/phases.csv), [contrastes](results/direct-pairs.csv), [manifesto](results/artifact-manifest.csv), [checksums](results/SHA256SUMS). Os 14 arquivos de métricas versionados se verificam com `cd docs/benchmark/hybrid/results && sha256sum -c SHA256SUMS`. A rotina CI final verifica contagens e invariantes dos CSVs, testes e journal.
- Reprodução auditável via fonte `scripts/agent-tasks/hybrid/audit.py`, request pinado `docs/benchmark/hybrid/audit-request.json` e workflow secretless, no commit de auditoria acima; não rode a coleta novamente. O checkpoint pode ser auditado sem calls ao modelo enquanto os ZIPs originais de start/gate/outcome e o pack de entrada estiverem acessíveis no GitHub Actions. As datas de expiração reais estão no manifesto: pack até 24/03/2027; artifacts scored até 26/03/2027. O artifact da auditoria vence 26/03/2027. Ao expirar, os CSVs e hashes permanecem versionados e permitem análise independente das métricas; replay completo dos journals exige os ZIPs autorizados. Sem copiar journals #311–313, conteúdo bruto, valores de resposta, argumentos privados, raciocínio ou credenciais. Modelo fixo e rota sem custo validada por gate.
