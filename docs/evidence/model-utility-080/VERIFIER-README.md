# Verificador final dos recibos

`verify-final.py` executa somente verificações locais. Não chama modelos, não
executa o harness e não chama o CLI de recuperação. Os executores são lidos
pelo reconciliador para verificar seus hashes.

```bash
python scripts/model-utility-080/verify-final.py \
  --evidence docs/evidence/model-utility-080 \
  --scripts scripts/model-utility-080
```

O índice publicado é `docs/evidence/model-utility-080/raw/index.json`, preenchido
com os planos, fontes e arquivos realmente retidos. Ele deve cobrir todos os `.zip`
abaixo de `raw/`, sem duplicar arquivos, hashes ou IDs.

Cada grupo declara seu arquivo de casos, número de casos, pasta dos resultados,
executores congelados, reconciliador, modelo e provider. Grupos são reconciliados
separadamente. A ferramenta rejeita um arquivo cujo plano pertença a outro
modelo/provider. O reconciliador selecionado também deve suportar exatamente
esse modelo e esse protocolo; selecionar um arquivo não altera suas regras.

Cada pasta de resultados precisa conter `summary.json`, `cases.json`,
`pairs.json`, `tasks.json` e `calls.json`, obtidos pelo reconciliador independente.
A comparação remove somente os campos de caminho produzidos localmente pelo
reconciliador. Comandos originais de ferramentas, tempos, consumo, qualidade,
erros por chamada e contadores permanecem comparados.

O resultado `status: PASS` significa integridade dos arquivos e reprodução dos
resultados. Falhas de qualidade, erros HTTP e consumo desconhecido permanecem
em `statusCounts`, `reportedCallErrors` e `unknownUsageAttempts`.

Validação do script: onze testes locais aprovados, incluindo o archive real da
primeira tentativa, um grupo com nome arbitrário, rejeição de mistura de modelo,
SHA incorreto, CRC incorreto, travessia de caminho, symlink, membro duplicado e
adulteração dos totais publicados. O verificador atual não depende de resultados
futuros nem de chamadas externas.

Atualização: o verificador também preserva o texto das limitações e substitui somente caminhos de execução conhecidos por identificadores estáveis derivados dos hashes do plano e do overview. Quando declarado no índice, `inferenceConfigVersion` deve coincidir com o perfil efetivamente reconciliado. A validação inclui os três archives reais de Nemotron e Muse rejeitado, comparados aos relatórios existentes.

O índice também fixa os membros de preflight de cada archive. A verificação confere seus hashes e os campos do pacote/fonte/run/commit, os 266 arquivos dist, as 62 apresentações originais, seis retornos de recuperação e os dois casos suplementares onde presentes, usando os bytes e recibos preservados. Nenhuma recuperação é executada novamente.
