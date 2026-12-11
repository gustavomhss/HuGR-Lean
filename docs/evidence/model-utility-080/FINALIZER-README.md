# Gerador final por coortes de modelo

A versão atual usa o seletor congelado em `muse-selection.json`. Os dois casos encerrados como FAIL de qualidade no Nemotron continuam primários nessa coorte; os outros 62 cenários usam Muse com a configuração válida. Nenhuma escolha depende de qual resultado ficou melhor.

## Execução offline

Na raiz do repositório:

```bash
python3 scripts/model-utility-080/test-finalize.py
python3 scripts/model-utility-080/finalize-matrix.py \
  --config docs/evidence/model-utility-080/finalize-config.json \
  --check
```

`--check` regenera os dez arquivos em uma pasta temporária e compara seus bytes com os resultados publicados, sem alterar o destino. O comando falha se algum arquivo estiver diferente ou ausente. Não há timestamps dinâmicos e não são feitas chamadas externas.

Para examinar uma cópia regenerada:

```bash
python3 scripts/model-utility-080/finalize-matrix.py \
  --config docs/evidence/model-utility-080/finalize-config.json \
  --output /tmp/lean080-matrix-review
```

A configuração final usa caminhos relativos à raiz do repositório. Os campos `executions[].directory` preservam a identidade de diretório contida nos relatórios de origem; servem como chave de proveniência, sem exigir que esses diretórios existam na máquina do revisor. O verificador de recibos extrai os archives em pastas temporárias e normaliza exclusivamente os caminhos derivados ao comparar resultados.

## Configuração e identidade

- `matrix`: `matrix-with-supplemental.json`, com 89 linhas e 112 itens sobrepostos.
- `case_files`: os 62 originais e os dois suplementares. Continuam disjuntos e imutáveis; formam os 64 casos canônicos.
- `selection_file`: o `muse-selection.json` congelado antes da inferência Muse.
- `selection_plan`: o `muse-r2-plan.json`, que vincula o digest desse seletor e o digest dos 62 casos Muse.
- `cohorts`: três entradas distintas com `id`, `case_file`, `directory` de reconciliação, `model`, `provider` e `inferenceConfigVersion`.
- `executions`: cada diretório bruto que aparece nos recibos, com `id`, `cohort`, `directory`, URL real do artifact, run, attempt, artifact ID, digest original e commit. O prefixo interno do archive é `execution`; use `member_prefix` se necessário.
- `presentation_proofs`: liga `CASOS-INSTALADOS` ao `installed-replay.json` e o suplemento ao `supplemental-replay.json`, com hashes dos membros. Os links de código continuam como referência de contrato; a prova instalada aponta ao artifact real.

| ID de coorte | Modelo | Configuração | Papel |
| --- | --- | --- | --- |
| `nemotron` | `nvidia/nemotron-3-ultra-550b-a55b:free` / Nvidia | `nemotron-nvidia-disabled-reasoning-seeded-v1` | Todos os resultados anteriores; dois FAILs primários. |
| `muse-rejected` | `meta/muse-ember-1.1:free` / Meta | `muse-meta-disabled-reasoning-v1` | HTTP400 por tentar desabilitar raciocínio obrigatório; uma tentativa sem usage, nenhum par. |
| `muse` | `meta/muse-ember-1.1:free` / Meta | `muse-meta-mandatory-reasoning-default-v1` | Os 62 casos primários restantes, com raciocínio padrão obrigatório e sem seed. |

As execuções original e continuação do Nemotron devem chegar em uma reconciliação conjunta, como já ocorre em `results-nemotron`. O mesmo caso pode aparecer em coortes distintas. Dentro de uma coorte, deve haver exatamente uma reconciliação de seus seis slots e três pares. Não misture a tentativa Muse rejeitada com a configuração válida, mesmo que o modelo e o primeiro slot tenham o mesmo nome.

O gerador exige igualdade dos objetos completos de cada caso entre os conjuntos canônicos e os subconjuntos por coorte. Ele verifica o hash do seletor contra o plano, a cobertura exata do mapa primário e a igualdade entre os dois FAILs selecionados e `closedCasesNotRepeated`. Os resultados primários do Nemotron precisam continuar mostrando FAIL de qualidade nos recibos preservados.

## Saídas

- `final-matrix.json` e `final-matrix.md`: as 89 linhas, inventário completo, disposições explícitas, seleção primária e provas. Não ficam `PENDENTE_RESULTADOS` ou `finalDisposition: null`.
- `model-results.json` e `model-results.md`: os 64 resultados primários, cada um com seu modelo/configuração. A tabela separa, na primeira geração, resposta correta, resposta errada, recall e indisponibilidade. Depois mostra acerto da primeira resposta textual e da conclusão, entrada/saída/total, chamadas/recall/retry, mediana e dispersão. Pedir recall não é contado como errar uma resposta.
- `cohort-results.json` e `cohort-results.md`: apêndice completo de todas as coortes. Mantém os 75 pares Nemotron, os resultados parciais, os custos e a configuração rejeitada.
- `cohort-cost-ledger.json` e `cohort-cost-ledger.md`: todas as tentativas e uso conhecido/desconhecido por modelo e configuração. Não calcula economia agregada entre modelos.
- `primary-selection.json`: cópia exata dos dados do seletor congelado para revisão.
- `final-summary.json`: 64 casos primários, contagens por coorte, chamadas e subtotal administrativo conhecido de toda a campanha.

O PASS reaproveitado de Kubernetes permanece separado da campanha nova: seus dois cenários/dez pares não entram na contagem de 64 casos.

## Decisões e contabilidade

- PASS exige três pares válidos da mesma coorte, ambos os braços corretos e total Lean menor em cada par.
- Uma regressão válida de qualidade mantém FAIL, mesmo se faltam outras repetições. O resultado nunca é substituído pelo sucesso de outro modelo.
- Três pares corretos sem economia geram FAIL econômico e qualidade PASS delimitado. Sinais econômicos mistos são inconclusivos.
- Erro do provedor não vira falha de qualidade. Nenhuma resposta ausente entra no denominador de qualidade.
- Ausência de execução mostra `—`; tentativa com usage desconhecido mostra subtotal `+ ?`; slots não executados tornam a soma parcial, indicada por `†`.
- Uso por caso inclui tentativas sem par; medianas/deltas usam somente pares válidos internos àquela coorte.
- O custo desconhecido da configuração Muse rejeitada não é imputado arbitrariamente a um braço do Muse válido. Continua no ledger da campanha, impedindo alegar um total integral conhecido da campanha inteira.
- Raciocínio e cache são subcontagens. Raciocínio incluído na saída não é somado novamente.
- `unexecutedTasks` conta os slots nominais de três repetições nas coortes primárias. O resumo separa os oito slots deliberadamente não repetidos nos dois FAILs já conclusivos de `selectedMuseUnexecutedTasks`; isso não reabre os casos negativos.
- Controles de identidade têm preservação PASS e economia N/A. Apoio tem economia N/A. Entradas de host permanecem PARCIAL; nenhum replay promove economia de sessão nativa.

A suíte contém 15 testes do gerador, incluindo seleção congelada, rejeição de mistura de modelos/configurações, preservação das tentativas desconhecidas, limites de qualidade e economia e comparação byte a byte. O verificador de archives faz a conferência dos recibos primários antes deste gerador.
