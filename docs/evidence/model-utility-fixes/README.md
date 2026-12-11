# Evidências do candidato de correção

Produto candidato: commit
`5364aa31ce0e8c52f0d0954b01f58408fc327458`, partindo da versão publicada
`624da70d48e601b9e602790db987ecf7e57284d3`. O
[PR #248](https://github.com/gustavomhss/HuGR-Lean/pull/248) continua sendo o
parecer da versão publicada; esta pasta pertence ao candidato do
[PR #250](https://github.com/gustavomhss/HuGR-Lean/pull/250).

- [Protocolo inicial](../../benchmark/MODEL-UTILITY-FIXES-PROTOCOL.md).
- [Continuação delimitada após o limite de ferramentas](../../benchmark/MODEL-UTILITY-FIXES-CONTINUATION.md).
- [Resultado final com negativos e custo inclusivo](../../benchmark/MODEL-UTILITY-FIXES-RESULTS.md).
- [Recibos de mutação e preservação locais](local/README.md).
- [Índice dos arquivos brutos e hashes](raw/index.json).
- [Auditoria independente e reprodução offline](independent/README.md).

## Primeira coleta: prova parcial preservada

[CI 48881161840](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48881161840)
executou 176 testes de produto sem falhas ou skips, 14 testes offline do harness,
typecheck, estrutura, build, API do pacote instalado e preservação de ESLint em
terminais Linux reais. Essas etapas passaram.

A inferência registrou três pares corretos, nas primeiras repetições de eventos,
curl com colisão e ESLint foreground. Na tarefa seguinte, o Muse pediu quatro
buscas; o limite herdado de duas ferramentas encerrou o lote antes das buscas.
O CI terminou vermelho e o resultado não é promovido a aprovação da campanha.

O [ZIP original](raw/run-48881161840.zip) contém 72 arquivos: pacotes, fixtures,
sete requisições e respostas, recibos, resumos e resultados da recontagem.
Seu [artifact de origem](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48881161840/artifacts/16571618008)
tem o mesmo tamanho e SHA-256. O [log do job](raw/run-48881161840-job.log) conserva
os testes e a interrupção. Foram 14.230 tokens conhecidos, dos quais 1.947 na
tarefa interrompida; nenhuma tentativa teve uso desconhecido.

## Continuação concluída e recontada

O [CI 48885173954](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885173954)
concluiu os 60 slots restantes, reaproveitando as seis tarefas completas e
conservando a tentativa interrompida. O [ZIP original](raw/run-48885173954.zip)
tem os mesmos 2.231.797 bytes e SHA-256 do
[artifact 16574913623](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48885173954/artifacts/16574913623).
Ele contém 523 arquivos. O [log original](raw/run-48885173954-job.log) conserva
os dez testes focados, a coleta e a recontagem.

São 82 gerações únicas e 246.370 tokens, incluindo os 1.947 da interrupção.
Os nove casos candidatos acertaram 54/54 tarefas. Cinco passaram no critério
econômico dos pares finais, dois preservam o original por identidade e dois
falharam economicamente. Shell permanece inconclusivo quando se inclui o
custo histórico. Os dois diagnósticos publicados ficam separados.

Os nove arquivos em [final/](final/) são cópias exatas dos resultados do artifact.
A recontagem offline os reproduziu sem diferenças após normalizar somente
as raízes dos caminhos de evidência. A [auditoria independente](independent/audit.json)
reconstrói gabaritos e contabilidade sem importar o harness; a
[auditoria das buscas](independent/recall-audit.json) confere 407 condições.
O verde de integridade não substitui os vereditos de qualidade ou economia.
