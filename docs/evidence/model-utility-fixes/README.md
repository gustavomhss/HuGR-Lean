# Evidências do candidato de correção

Produto candidato: commit
`5364aa31ce0e8c52f0d0954b01f58408fc327458`, partindo da versão publicada
`624da70d48e601b9e602790db987ecf7e57284d3`. O
[PR #248](https://github.com/gustavomhss/HuGR-Lean/pull/248) continua sendo o
parecer da versão publicada; esta pasta pertence ao candidato do
[PR #250](https://github.com/gustavomhss/HuGR-Lean/pull/250).

- [Protocolo inicial](../../benchmark/MODEL-UTILITY-FIXES-PROTOCOL.md).
- [Continuação delimitada após o limite de ferramentas](../../benchmark/MODEL-UTILITY-FIXES-CONTINUATION.md).
- [Recibos de mutação e preservação locais](local/README.md).
- [Índice dos arquivos brutos e hashes](raw/index.json).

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

A continuação reaproveita as seis tarefas completas e conserva a tentativa
interrompida no custo total. Os resultados finais serão acrescentados depois da
coleta e da recontagem dos recibos reais.
