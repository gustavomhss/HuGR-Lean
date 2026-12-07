# Oportunidades restantes de compressão — revisão estática e diagnósticos

## Escopo e conclusão

Revisão estática do estado `7c53ae0d4d6ae74faba9a646c2ab896208026cf8`, do codec/selector, da integração de produção e do inventário das 12 capturas históricas. A primeira tabela usa recibos offline já existentes em `/tmp/lean-json-pack-root-1/{report,tokens}.json`. A atualização posterior usa somente o diagnóstico numérico explicitamente autorizado `fixtures/observed-output/json-pack/results-20261207/budget-diagnostics.json` e o relatório local do probe de keys. Nenhuma resposta bruta ou julgamento live foi lido; nenhum modelo/rede foi chamado; o repositório não foi alterado. As oportunidades de novo codec abaixo são hipóteses técnicas ainda sem nova medição de ganho.

**Ainda existe espaço conservador plausível para outro candidato. Não há fundamento para afirmar esgotamento da compressão.** A oportunidade mais clara é compartilhar valores/estruturas lexicamente idênticos entre segmentos e arrays, mantendo cada ocorrência e cada vínculo de origem explícitos. Isso exige uma nova gramática qualificada; o ganho líquido e a compreensão pelo modelo permanecem desconhecidos.

## O que o candidato cobre — e o que deixa de fora

O codec atual transforma arrays de strings ou grupos consecutivos de objetos com o mesmo schema lexical. Cada grupo constrói seu próprio template, seus aliases e sua tabela de vetores. `shareEqualSlots` compartilha vetores completos iguais somente dentro desse grupo. Quando `visit` aceita uma array, para de procurar arrays descendentes naquele ramo. Valores dos records e segmentos literais são opacos. Strings usam um prefixo e um sufixo comuns; JSON dentro de strings só abre uma camada canônica e segura.

| Prioridade | Oportunidade constatada no desenho | Desenho conservador possível e custo/risco |
|---|---|---|
| 1 | Não existe pool documental para constantes, objetos ou strings repetidos entre grupos/arrays. | Definições literais tipadas, locais ao documento, com referências de um salto e expansão exata. Compartilhar **valor**, mantendo separadamente todas as ocorrências, endereços e nomes de campos. Sem referências entre ocorrências nem cadeias. Custo: novo lookup mental, metadata e orçamento de expansão antes de alocar. Ganho ainda não medido. |
| 1 | Grupos do mesmo schema separados por erros/literais recriam templates e constantes. | Reutilizar um template nomeado em segmentos sucessivos, mantendo a sequência de segmentos e records original. Erros continuam literais integrais. Evitar reunir/reordenar resultados para economizar schema. Ganho ainda não medido. |
| 2 | Vetores parcialmente repetidos, como A/B/A/B, não são um vetor constante; cada valor reaparece. | Dicionário de valores exatos ou pequenos templates por classe de valor, com seleção explícita em cada record. Isso altera a atual regra de records opacos: precisa delimitação tipada sem colisões com arrays/strings originais. Risco real de confundir igualdade de payload com identidade de ocorrência, já relevante no histórico. |
| 2 | O fatorador usa apenas prefixo/sufixo; não explora fragmentos internos repetidos, nem várias partes variáveis. | Template lexical com poucos slots nomeados, limites rígidos e fragmentos cortados somente entre átomos JSON/Unicode completos. A reconstrução deve preservar escapes, números, ordem e tipos. Mais slots aumentam custo de interpretação e metadata; priorizar somente repetições longas reais. |
| 2 | Um schema interno diferente pode tornar todo o subobjeto um slot literal; isso limita o benefício de abrir JSON-string. | Base comum com presença e ordem explícitas por record, ou reutilização de templates de schemas distintos. Ausência nunca vira null; não introduzir sentinel ambíguo. Maior complexidade e risco de proveniência; investigar depois do compartilhamento exato. |
| 3 | Nomes de aliases, paths e legenda ainda têm custo repetido. | Abreviar somente metadata com mapeamento explícito para nomes originais, ou compartilhar prefixos de paths. Os limites recentes de aliases/paths são requisitos de segurança, não licença para referências ilimitadas. Economia e perda de legibilidade precisam ser medidas; nomes de source/written não podem ficar semanticamente intercambiáveis. |

Essas oportunidades se sobrepõem; seus ganhos não podem ser somados. O código de `src/profiles/json-references.ts` já contém ideias de pooling global, mas também notações `@N`, linhas posicionais e derivações. Ele é material para estudar, **não uma autorização para reativar um formato antigo ou presumir sua qualidade**. O novo candidato precisa de delimitação tipada, oracle independente e controles adversariais próprios.

## Limites do selector e da integração

O benchmark já compara Native com oito combinações fixas dos três flags. Nos prompts P13 retidos, `smallestBytes` e `smallestTokens` chegam aos mesmos totais: **11.548 current / 12.428 explicit** em result-only. Portanto instalar o tokenizer no produto não oferece ganho adicional demonstrado nesse recorte.

Entre as 12 capturas, o seletor de bytes mantém Native nos controles `multihop-copy/case-4-no-gain` e `kafka-search/no-gain`. Os demais casos escolhem principalmente `pack-2`/`pack-6`; `kafka-search/identities` e `limited` escolhem `pack-0`. Isso confirma que “todos os recursos ligados” não é universalmente o melhor candidato. Não remover os controles nem duplicar casos para melhorar agregados.

O hook `filterMcpResult` processa cada bloco textual separadamente e escreve somente `output.content`; valida e preserva os argumentos. Não oferece hoje um ponto para substituir a apresentação de Native call ou compartilhar um dicionário entre mensagens. A registry padrão continua sem ativação automática dos candidatos Kafka. Qualquer integração futura precisa manter argumentos/invocação originais e a validação atômica do packet.

A apresentação comprimida de Native call já tem diagnóstico offline separado: **348 tokens a menos por contrato** no agregado de oito workflows, levando o input para **11.200 / 12.080**. Isso não está instalado e não autoriza reescrever os argumentos reais. É uma melhoria complementar pequena diante do alvo completo de 70–90%.

## 70–90% do workflow: o teto não é a redução do result

Referência exclusivamente histórica P13: Native completo current = 32.601; explicit = 33.905 tokens, oito workflows por contrato. Os limites abaixo incluem input e output do candidato:

| Escopo e contrato | Input local selecionado | Espaço para output a 40% | Espaço para output a 70% | Espaço para output a 90% |
|---|---:|---:|---:|---:|
| Result-only current | 11.548 | 8.012 | −1.768 | −8.288 |
| Result-only explicit | 12.428 | 7.915 | −2.257 | −9.038 |
| Call + result current | 11.200 | 8.360 | −1.420 | −7.940 |
| Call + result explicit | 12.080 | 8.263 | −1.909 | −8.690 |

O input atual sozinho já excede os tetos históricos de 70% e 90%. Essa tabela usa exclusivamente a referência antiga; o diagnóstico numérico fresco está separado abaixo. Output desconhecido não foi contado como zero; zero foi usado somente como limite inferior para demonstrar a insuficiência dessa representação contra aquele denominador.

Pergunta, contrato, Native call e framing continuam no prompt, enquanto o custo da resposta pode permanecer alto mesmo com result bem menor. Para perseguir 70–90% completo, provavelmente será necessário combinar melhorias no input com uma resposta estruturada mais econômica que conserve todos os fatos, tipos, ocorrências, limitações e desconhecidos. Essa hipótese requer um tratamento explícito com **Native fresco sob o mesmo contrato de resposta**. Não comparar uma resposta nova curta com o denominador antigo como se a tarefa e o contrato fossem idênticos.

## Atualização exclusivamente numérica: orçamento fresco e probe de keys

O diagnóstico autorizado registra calibração de input **32/32 histórica e 32/32 fresca**, com o mesmo commit de execução. Esses números não comunicam qualidade semântica:

| Contrato | Native fresco input + output | Pack input + output | Redução completa numérica | Redução adicional para o piso de 40% |
|---|---:|---:|---:|---:|
| Current | 25.106 + 7.357 = 32.463 | 11.548 + 7.152 = 18.700 | 42,396% | 0 tokens |
| Explicit | 25.986 + 7.608 = 33.594 | 12.428 + 7.992 = 20.420 | 39,215% | 264 tokens |

O cenário deliberadamente inválido de remover todo o result, mantendo o output Pack observado, fica em **64,35% current / 60,43% explicit**. Remover também todo o output deixa **86,38% / 84,22%**, ainda com perguntas, contratos, Native call e framing. São cenários contados para localizar custos; não são representações aceitas, prova de limite universal ou permissão para omitir evidência. O custo de uma resposta futura pode mudar e o tokenizer não oferece uma regra de soma independente entre partes do prompt.

O probe de prefixos de keys tem efeito pequeno já mensurado localmente: input **11.548 → 11.500** e **12.428 → 12.380**, apenas **48 tokens por contrato**, com legenda incluída. Só duas capturas P13 melhoram; em outras a proposta cresce e o seletor mantém a view anterior. Não cobre o déficit de 264 tokens do explicit se, contrafactualmente, o output ficar igual: restariam 216 tokens. Não somar isso com outras hipóteses como ganho observado de uma composição ainda não executada.

Esse probe usa reversor do mesmo autor seguido pelo oracle antigo; não constitui um novo oracle independente do codec de keys, prova de compreensão ou motivo para promoção. Seu resultado reforça a prioridade de investigar compartilhamento estrutural maior antes de gastar nova campanha com pequenas abreviações.

## Próximo candidato que merece investigação

Primeiro, medir **pool tipado de valores/estruturas exatos entre grupos e arrays**, sem alterar a ordem de nenhum item e sem cadeias. Medir os 12 casos e todos os controles, contar legenda e metadata, manter fallback quando o envelope não ganhar, e conferir prompts completos com o tokenizer calibrado. Só depois decidir se o ganho líquido justifica uma nova avaliação de compreensão.

Gates indispensáveis: reconstrução lexical integral independente; mutações de source/written, shared value, ausência/null, escapes e multiplicidade; limites agregados de nós/depth/bytes e alocação antecipada; nenhuma deduplicação de ocorrências. Não ampliar campanhas automaticamente para compensar ganhos insuficientes. O estado atual permite investigar mais compressão, mas ainda não permite prometer 70–90% com integridade semântica.

## Fontes consultadas

- Código no commit `7c53ae0d4d6ae74faba9a646c2ab896208026cf8`: `scripts/observed-output/json-pack/{codec.ts,lexical.ts,syntax.ts,benchmark.mjs,tokens.py}`.
- `fixtures/observed-output/json-pack/corpus.json`, que fixa as 12 capturas em `fixtures/observed-output/named-fields/corpus.json` (SHA-256 `72b68494e0bc7ce02b1a0a76e3a98ebb055175913477f844c186b3f7023b6725`).
- Recibos offline previamente retidos: `/tmp/lean-json-pack-root-1/report.json` e `/tmp/lean-json-pack-root-1/tokens.json`; calibração histórica de 32 entradas, sem nova inferência nesta análise.
- Produção: `src/opencode/automatic-mcp.ts`, `src/core/automatic-registry.ts`, `src/profiles/auto-json.ts`, `src/profiles/json-references.ts`.
- Diagnóstico numérico autorizado: `fixtures/observed-output/json-pack/results-20261207/budget-diagnostics.json`, com source archive SHA-256 `75de48f1c985ea5ceb174d7f0980d667e89a2d8511729c021c817cc3be486053` e source result SHA-256 `955d25c58e7e08d0036aaaf71b2ef8a0df42e31f0706776e7d02ad72fd56ddc6`; nenhum texto de resposta foi consultado.
- Probe exclusivamente local: `/tmp/lean-json-pack-keys-probe-2/token-diagnostics.json`, script SHA-256 `499a01ee1b4685c46491b3cfaa4a7481e4e73ab2162cdbbaf39403386a9377a6`.
