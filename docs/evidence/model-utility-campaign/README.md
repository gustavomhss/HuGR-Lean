# Evidências do fechamento da campanha

**Candidato de correções, 12 de dezembro de 2026.** Este índice acompanha o [fechamento da campanha](../../plans/LEAN-UTILITY-CAMPAIGN.md); não é uma nova rodada de benchmark.

## Arquivos para revisão

| Arquivo | Uso |
| --- | --- |
| [MATRIX.md](MATRIX.md) | Todas as 89 linhas, com resultado histórico e disposição atual separados. |
| [matrix-current.json](matrix-current.json) | Vínculos das 112 entradas, casos, efeitos de composição/dispatch e limites de cada linha. |
| [integration.json](integration.json) | Fonte pública integrada, hashes, quatro retiradas, continuidade das correções e validações locais por agente. |
| [local-validation.json](local-validation.json) | Resultado e hashes dos checks focais do produto integrado; o CI Linux e o pacote final são registrados nos checks da PR. |
| [campaign-matrix-review.json.gz](campaign-matrix-review.json.gz) | Revisão integral independente no snapshot ec87, incluindo cada objeto histórico. Gzip determinístico; a descompressão reproduz os bytes originais. |
| [campaign-disposition-review.json](campaign-disposition-review.json) | Revisão independente de código, documentação, resultados e decisões no snapshot ec87. |
| [campaign-failure-preservation-review.json](campaign-failure-preservation-review.json) | Revisão TAP e um replay offline não TAP, com origem, comando, saída e blocos de erro literais. |
| [SHA256SUMS](SHA256SUMS) | Integridade dos arquivos de evidência deste diretório, exceto o próprio índice de hashes. |

As três revisões são snapshots anteriores à retirada, preservados sem reescrita. Seu estado `PENDING_INTEGRATION` não descreve o candidato final: as quatro retiradas efetivas estão em `integration.json`. A revisão estática posterior confirmou a restauração sem alterações nas demais rotas; os resultados de modelo continuam históricos.

## Fontes e identidades

- Auditoria original: [#248, pin fc19ab2](https://github.com/gustavomhss/HuGR-Lean/blob/fc19ab2459ccaf0d40ac6f663a9174f25298563b/docs/evidence/model-utility-080/final-matrix.json). SHA-256 do arquivo original: `8970b6a98209fb67ffcc37f42688dac571691271a6ce3729d40f7d64b68b08ad`.
- Produto publicado auditado: `624da70d48e601b9e602790db987ecf7e57284d3`; tarball `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.
- Snapshot das revisões: `ec87ed8b9418d63dfebc65ba379e3149038aef30`. A [prova TAP desse snapshot](../noise-editor-tap/README.md) e seu pacote ficam intactos; não se troca seu hash pelo do candidato posterior.
- Fonte restaurada para read/JSON: `172f2deac511aae6f9ddcef0c2c01fee7ae735af`. A função de leitura também é idêntica ao produto publicado.
- Fonte pública integrada: [cf8b675d7537a1420b3560463bd4381052ecc404](https://github.com/gustavomhss/HuGR-Lean/commit/cf8b675d7537a1420b3560463bd4381052ecc404); árvore `src` `b513a1874180e37b68862fc1708361b6ab75e066`. O commit posterior deste índice só acrescenta documentação/evidência fora de `src`.

## Resultados retidos e alcance

Os relatórios de [#250](../../benchmark/MODEL-UTILITY-FIXES-RESULTS.md), [reconstrução #251](../../benchmark/MODEL-UTILITY-ECONOMY-RESULTS.md), [contexto #251](../../benchmark/MODEL-UTILITY-CONTEXT-RESULTS.md), [contexto v2 #252](../../benchmark/MODEL-UTILITY-CONTEXT-V2-RESULTS.md) e [piloto de reparo](../../benchmark/MODEL-UTILITY-WORK-RESULTS.md) continuam com suas condições e resultados. Os banners adicionados identificam a disposição atual, sem mudar a análise histórica nem reabrir uma coleta.

A matriz é reconciliada, não universalmente aprovada. Identidade de código, API instalada, entrega nativa e economia completa são provas distintas. O ledger conserva os 25 efeitos condicionais de composição, os cinco possíveis despachos para ESLint e as limitações específicas de cada host. Ler o original é uso legítimo, com custo contado normalmente.

O replay não TAP usa 7.074 bytes reais, fonte SHA-256 `31d7d3b87c7305ee9a1f46d48275f2da3091a3169a936fa47d874b6d883dcfcf`. A apresentação preservou literalmente os dois trechos de erro de 4.759 e 74 bytes. É uma observação delimitada, sem novo defeito concreto a corrigir e sem garantia para toda gramática.

Os workflows ativos `context-v2` e `work` aceitam a apresentação restaurada e exercitam o pacote novo. O preparador histórico `model-utility-economy/prepare.mjs` continua exigindo a antiga omissão da linha 65; ele reproduz seu candidato experimental no pin original e não é gate do candidato restaurado. Sua régua foi preservada, sem adaptação retroativa.

## Verificação e limite de publicação

A conferência de integridade pode ser feita a partir deste diretório com `sha256sum -c SHA256SUMS`. O JSON maior pode ser lido com `gzip -dc campaign-matrix-review.json.gz`; seu SHA-256 descomprimido é `836cf34cf3582ae7168035cf78d13a20e0815997d088d6c87e527cd21a49ab62`.

O fechamento exige conferir os checks Linux do head final em [#252](https://github.com/gustavomhss/HuGR-Lean/pull/252), incluindo construção e instalação do pacote, recuperação e artifacts. Este índice não antecipa o resultado desses checks. As etapas de inferência permanecem desativadas. Os testes locais e o pacote antigo não são reclassificados como uma execução desse CI. Não houve nova chamada de modelo, merge ou publicação neste fechamento.
