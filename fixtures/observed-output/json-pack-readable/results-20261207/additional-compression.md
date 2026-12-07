# Oportunidades restantes: legenda e inteiros consecutivos

## Decisão e escopo

**Há dois ganhos locais pequenos e mensuráveis, mas nenhuma nova demonstração de redução completa ou qualidade.** Uma legenda menor poupa 94 tokens de input por contrato. Um operador explícito para inteiros consecutivos poupa outros 94 quando os dois são compostos e medidos juntos. A composição passa de **11.684 para 11.496** no contrato current e de **12.564 para 12.376** no explicit: 188 tokens adicionais por contrato, aproximadamente 1,61% e 1,50% dos respectivos inputs defaultFull.

Esses probes não alteram o codec, a seleção, os corpos, o workflow ou a qualificação da campanha defaultFull. Não constituem promoção ou tratamento executado. Output novo, redução de input+output e aceitação semântica permanecem **null**. A recomendação é arquivar o resultado como diagnóstico: a margem é pequena e o operador de inteiros acrescenta uma regra que o modelo ainda teria de compreender.

Trabalho somente local sobre HEAD `2be297bd9a3f798b27a12ccae068671f21a13949`, baseline `54b317de6e4137e100a25add570a3b53f364dd00`. Nenhuma rede, chamada a modelo/produtor, credencial, resposta de modelo ou julgamento live foi acessado. Nenhum arquivo rastreado do repositório foi editado. Fontes e artefatos foram escritos somente no diretório separado deste probe.

## Medições completas de input

| Contrato, oito workflows por condição | Native | defaultFull congelado | Legenda menor, com fallback | Inteiros, com fallback | Composição medida, com fallback |
|---|---:|---:|---:|---:|---:|
| current | 25.106 | 11.684 | 11.590 | 11.590 | **11.496** |
| explicit | 25.986 | 12.564 | 12.470 | 12.470 | **12.376** |

Os corpos mantêm system, pergunta, contrato de resposta, Native call, framing e posições. Somente a apresentação do resultado muda nas cópias locais de medição. Todos os envelopes, nomes de formato, legendas e referências entram nas contagens. O seletor experimental exige ganho tanto em bytes completos quanto em tokens locais; o original vence quando não existe ganho. A composição foi tokenizada diretamente: os 188 não são uma soma presumida de otimizações independentes.

O tokenizer oficial foi conferido contra seu manifest fixado; os helpers originais reproduziram **32/32 inputs históricos, 86.928 tokens**, usando apenas request bodies e recibos numéricos históricos. Os 144 pins do benchmark qualificativo conferem com o worktree. Os totais Native/defaultFull acima foram novamente exigidos pelo script. [measurements.json](measurements.json) e [row-measurements.json](row-measurements.json) preservam contagens por posição, todas as 12 capturas e todos os oito modos; [tokens.json](tokens.json) reúne as tabelas principais.

## Dois desenhos efetivamente medidos

### 1. Legenda menor

`lean-json-pack-brief/0` muda apenas o identificador do formato e a redação da legenda. O trecho original a partir de `arrays` permanece byte a byte. A legenda mantém localização das arrays, ordem dos segmentos e records, expansão dos templates, inserção literal, JSON-string, joins de interiores lexicais, strings ordenadas e preservação das demais estruturas/lexemas/ocorrências. Não corta novos fragmentos, não troca aliases e não altera nenhum estado/revisão do payload.

O reversor exige a legenda exata calculada pelos operadores usados e restaura o prefixo original. A versão compacta não deve ser tratada como compreensão comprovada: reduzir explicação pode aumentar esforço de interpretação, apesar da igualdade dos dados.

### 2. Inteiros consecutivos explícitos

`lean-json-pack-row/0` acrescenta `[row,start]`: para o record de posição local zero-based `i` no segmento, o valor inteiro é `start+i`. O mesmo operador sobre o formato de legenda menor usa `lean-json-pack-row-brief/0`. A legenda adicional completa entra nas contagens.

O encoder admite somente grupos com pelo menos quatro records; inteiros canônicos seguros; vetor completo exatamente igual à sequência; alias igual à chave original; e um único uso direto daquele alias. Aliases usados em join não são elegíveis. A view inteira precisa passar pela igualdade de serialização canônica antes desta transformação, caso contrário permanece original. Esses limites descrevem este probe de corpus conhecido, não uma qualificação geral de recursos ou parser.

**Cada record permanece presente e ordenado.** O nome do campo original permanece no template, e cada campo reaparece na reconstrução. A transformação não deduz destino a partir de source nem deduz recibo de igualdade de mensagens: ela compara todos os inteiros originais antes de permitir a sequência. Nenhuma ocorrência é consolidada.

No defaultFull P13, somente `case-1-versions` ganha com esse operador: `index` tem 0..7 e `written_offset` tem 3..10, em oito records existentes. A economia líquida é 47 tokens de evidência, repetida em duas posições de cada contrato. O operador cresce em outros grupos menores e o fallback o rejeita. A composição com legenda mantém o ganho de 47 naquele caso. Os estados e revisões continuam completos como no pack-7 original.

Há risco de leitura adicional: o modelo precisa aplicar uma sequência ao campo certo, dentro do segmento certo. Reconstrução determinística não prova que ele fará essa associação. Não foi realizada nova avaliação de modelo ou avaliação semântica.

## Todas as capturas: recorte defaultFull

Esta tabela compara o modo fixo `pack-7` com seus probes. Não o apresenta como o menor modo em todas as capturas. As comparações dos oito modos permanecem nos JSONs; os formatos anteriores e o pool retido também não são substituídos por esta tabela.

| Captura | Tokens pack-7 | Tokens com probes/fallback | Ganho | Vencedor local |
|---|---:|---:|---:|---|
| p13-copy/case-1-versions | 1219 | 1155 | 64 | legenda + inteiros |
| p13-copy/case-2-partial-fanout | 874 | 865 | 9 | legenda |
| p13-copy/case-3-unrelated-equal | 920 | 903 | 17 | legenda |
| p13-copy/case-4-no-gain | 618 | 614 | 4 | legenda |
| multihop-copy/case-1-versions | 1133 | 1116 | 17 | legenda |
| multihop-copy/case-2-partial-fanout | 1266 | 1262 | 4 | legenda |
| multihop-copy/case-3-unrelated-equal | 799 | 782 | 17 | legenda |
| multihop-copy/case-4-no-gain | 438 | 438 | 0 | original |
| kafka-search/difference | 706 | 702 | 4 | legenda |
| kafka-search/identities | 421 | 419 | 2 | legenda |
| kafka-search/limited | 514 | 514 | 0 | original |
| kafka-search/no-gain | 48 | 48 | 0 | original |

As 12 capturas são as mesmas capturas de desenvolvimento já examinadas, não holdout, execuções novas ou distribuições independentes. Os oito modos não multiplicam a quantidade de casos reais.

## Preservação: o que passou, e o que não foi provado

Todas as novas propostas restauram exatamente seus bytes de entrada com reversores **do mesmo autor**. Em seguida, o oracle independente **anterior** verifica a view `lean-json-pack/1` restaurada contra o Native original. Na etapa de legenda há 96 verificações: 68 views transformadas e 28 passthroughs. Na etapa de inteiros/composição há 192 verificações sobre as duas variantes: 136 transformadas e 56 passthroughs. Todos passaram, inclusive reconstrução byte-exata dos Native deste corpus. Veja [prior-oracle-check.json](prior-oracle-check.json).

Esses números não são novos casos independentes nem um oracle independente das novas gramáticas. O oracle antigo só recebe a representação antiga depois da reversão. Nenhum novo ciclo adversarial completo, validação de limites para inputs arbitrários, verificação de entendimento, instalação ou ativação foi realizado. Um candidato permanente precisaria de especificação independente, decoder/oracle independente, mutações de sequência/segmento/multiplicidade/provenance, ausência/null/lexemas, limites de expansão antes de alocar e prova de integração.

## Onde permanece o custo

A decomposição abaixo adiciona partes ao prompt completo em uma ordem fixa. As diferenças telescopam exatamente para o total; não são uma soma suposta de tokenizações isoladas, pois fronteiras de tokens podem interagir.

| Parcela incremental, oito workflows | current | explicit |
|---|---:|---:|
| Framing do chat | 128 | 128 |
| System e contrato nele contido | 1504 | 2384 |
| Pergunta e instruções antes da chamada | 1028 | 1028 |
| Native call e marcadores | 1762 | 1762 |
| Resultado defaultFull completo | 7262 | 7262 |
| **Total input** | **11684** | **12564** |

Remover a legenda inteira, cenário deliberadamente inválido, pouparia somente 786 tokens por contrato. Remover todo o resultado, igualmente inválido, ainda deixaria 4422/5302 tokens de input. Esses diagnósticos localizam custos; não são representações aceitas, economia alcançada ou autorização para omitir dados. O output real continua adicional e desconhecido para estes probes.

O objetivo completo continua sendo `1 - (inputPack + outputPack)/(inputNative + outputNative)`. Um ganho local de 188 tokens não estabelece o piso de 40% nem o alvo de 70–90%, e nenhuma resposta ausente pode ser convertida em zero. Os limiares só podem ser decididos com os outputs reais de Native equivalente e Pack, preservando todas as posições e a qualidade exigida.

## Oportunidades avaliadas e próximos limites arquiteturais

| Oportunidade | Evidência/limite atual |
|---|---|
| Pool de valores exatos e compartilhamento de templates completos | O probe retido já mostrou zero ganho P13 e zero templates inteiros repetidos. Não foi duplicado aqui. Seu ganho multihop não é transportado ao denominador P13. |
| Referências a valores da chamada executada e imutável | Um inventário novo encontrou apenas 6/13/2/5 tokens brutos positivos por captura P13 para referências legíveis `[arg,item,key]`: total 26, antes de qualquer legenda, binding, envelope ou colisão. São deltas de valores isolados, não economia de prompt. Não há candidato líquido qualificado. Um host futuro precisaria conservar o vínculo exato à chamada, snapshot imutável e presença no contexto; igualdade de valor nunca provaria origem/recibo. |
| Apresentação comprimida da chamada | Os 348 tokens por contrato já medidos pertencem a outro escopo. O after-hook atual só escreve `output.content`; não reescreve chamadas. Não se somou esse número aos probes atuais. Os argumentos executados têm de permanecer intactos. |
| Gramática compartilhada entre mensagens | Exige suporte do host para declarar a gramática uma vez e provar sua presença/contexto em cada expansão. A declaração também conta. Uma sequência de chamadas reais pode amortizar repetição; as capturas atuais, com um resultado por workflow, não demonstram esse ganho. Cache de prompt não reduz por si só o número de tokens contabilizado. |
| Campos/prefixos de shapes parcialmente comuns, variabilidade interna maior | Ainda são hipóteses, com custo de presença, ordem e paths. Os pools e ausência de templates iguais retiram a evidência para prometer grande ganho neste corpus. Precisariam de uma nova gramática e medição antes de qualquer campanha. |
| Resposta estruturalmente menor, com o mesmo conteúdo exigido | É a parcela de output ainda não medida por estes probes. Só pode ser investigada em contrato equivalente para Native e candidato, retendo todos os fatos/limitações exigidos e contabilizando respostas reais. Não se pode reduzir o contrato de um braço ou usar respostas históricas para concluir aceitação. |

Nenhum algoritmo finito de probes prova esgotamento de toda compressão possível. O resultado concreto aqui é mais estreito: há 188 tokens adicionais mensuráveis no input P13, e os custos fixos/contextuais e o output permanecem grandes o bastante para exigir outra evidência antes de qualquer promessa de 70–90% completo.

## Fontes, licença e reprodução

- HuGR-Lean, MIT, commit `2be297bd9a3f798b27a12ccae068671f21a13949`; baseline fechado `54b317de6e4137e100a25add570a3b53f364dd00`.
- Benchmark qualificativo `/tmp/lean-json-pack-readable-qualified-evidence/benchmark/report.json`; SHA e os 144 pins completos estão em `measurements.json`.
- `scripts/observed-output/json-pack/syntax.ts`: constantes da legenda antiga copiadas somente para conferir/restaurar o envelope; legenda breve é separada.
- `scripts/observed-output/named-fields/tokens.py`: helper importado sem modificação; só tokenizer local, calibração histórica e normalização de requests.
- `tests/helpers/json-pack-oracle.ts`: importado sem modificação na checagem posterior às reversões.
- `src/opencode/automatic-mcp.ts`: leitura da fronteira real de integração, sem alteração.
- Documentos anteriores consultados: `JSON-PACK-CANDIDATE.md`, `JSON-PACK-READABLE-FOLLOWUP.md`, `remaining-opportunities.md` e `pool-probe.zip/json-pack-pool-probe.md`; este trabalho não reavalia respostas ou julgamentos daqueles estudos.

`manifest.json` fixa todos os arquivos entregues. O ZIP não inclui ambientes, bibliotecas, assets do tokenizer, credenciais ou respostas de modelo. Para reproduzir em um diretório novo, com os assets/dependências locais já existentes e o worktree fixado acima:

```bash
export LEAN_LOSSLESS_PROBE_OUTPUT=/tmp/lean-remaining-lossless-reproduce-new
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/tmp/lean-named-fields-tokenizer-runtime python3 /tmp/lean-remaining-lossless-20261207/probe.py
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/tmp/lean-named-fields-tokenizer-runtime python3 /tmp/lean-remaining-lossless-20261207/row-probe.py
node --import tsx /tmp/lean-remaining-lossless-20261207/check-prior-oracle.mjs
```

Execute os comandos a partir do worktree qualificado. Os scripts recusam sobrescrever entregas existentes. O relatório agregado e o manifest são empacotamento do resultado, não etapas de inferência ou uma qualificação nova de produção.
