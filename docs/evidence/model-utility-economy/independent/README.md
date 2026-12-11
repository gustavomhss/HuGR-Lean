# Auditoria independente das respostas brutas

`audit.py` lê o artifact do CI com a biblioteca padrão de Python. O código é
independente do executor e do reconciliador e trabalha somente sobre os
arquivos retidos. O escopo são os cinco casos e as 30 tarefas do
[protocolo congelado](../../../benchmark/MODEL-UTILITY-ECONOMY-PROTOCOL.md).

## Evidência e contabilidade

- Candidato: `215750db5e37893fa8c94079f6ced98116991acc`; CI `48893293253`.
- ZIP: 948.752 bytes; SHA-256
  `f964d3e31a20fe73199c4b00629ea568b63bd9c17d350c49e2b364b41b633497`.
- Tarball candidato: 423.009 bytes; SHA-256
  `9897ed8edf14ccf229f173eb9bd3bd4d26de7a83aa0550fbee20a3fef73398bd`.
  O manifesto e os 268 arquivos de distribuição foram conferidos.

Integridade **PASS**, com **1.290 verificações** e nenhum erro. Os 39 IDs de
geração são únicos e não aparecem na rodada anterior. Não há uso desconhecido,
duplicatas ou subconjuntos inválidos. As 30 respostas finais estão corretas e
os 15 pares são válidos.

| Medida | Total |
| --- | ---: |
| Entrada | 95.649 |
| Saída | 31.337 |
| Entrada + saída | **126.986** |
| Raciocínio, já incluído na saída | 27.615 |
| Entrada em cache, já incluída na entrada | 49.140 |
| Custo informado por Meta/free | 0 |
| Novas tentativas de resposta | 0 |
| Recalls executados | 9 |
| Tokens históricos acrescentados | 0 |

As nove gerações adicionais são continuações após recalls. Todos os seus
inputs e outputs estão incluídos. Os 1.947 tokens da interrupção histórica
continuam exclusivamente na evidência de #250.

## Verificações independentes

Os gabaritos são reconstituídos das observações originais fixadas por hash.
Para read, o auditor identifica a declaração, o caminho e a linha original.
Para JSON, encontra `case-07`, decodifica as strings e captura os números
diretamente como lexemas: `900719925474099312345`, `-0` e `1e+03` não passam
por arredondamento ou normalização.

A contagem parte de cada `response.json`. Os recibos são confrontados com os
hashes e os campos brutos. A auditoria verifica o plano, os parâmetros, a
identidade Meta/free, IDs, conversa completa, esquema de ferramentas,
originais, registros RawStore, full recall anterior à inferência e cada
retorno de busca. Os números do reconciliador são comparados somente depois
da recontagem.

Os nove finds foram completos e preservaram as linhas físicas e os bytes
originais. Suas faixas foram 178–182 para `auditPolicy`, 26–30 para
`previewVisiblePolicy` e 66–70 para `previewOmittedPolicy`. A embalagem tem
três linhas antes do código: linhas de fonte 177, 25 e 65 são linhas físicas
180, 28 e 68.

## Resultados negativos preservados

Os resultados econômicos continuam sendo dois PASS, dois FAIL e um
INCONCLUSIVO. Há sete pares com entrada inicial e acumulada menores, mas
total maior: três da declaração visível, três do JSON `@1` e o segundo par
do JSON `@99`. Este último foi de 2.742 para 2.744 tokens; a soma dos três
pares quatro tokens menor não o faz passar no critério de todos os pares.

O modelo também pediu recall da declaração visível nas três repetições.
Seu texto estava no prefixo, mas a apresentação padrão removia os números de
linha e a pergunta exigia a linha original. Esse controle mede uma declaração
presente no prefixo; não demonstra uma tarefa que dispensaria recuperação.
Nesse caso, a entrada acumulada caiu de 5.151 para 4.605 tokens por par,
enquanto a saída aumentou de 238 para 1.528 ou 1.529.

Nenhuma busca foi truncada ou sem correspondência. O maior fanout observado
foi um recall por geração; o limite configurado de oito foi conferido, mas
não exercitado aqui. Para um trace truncado, o auditor confere bytes, linhas
inteiras, contagens e sinalização; não reexecuta a escolha exata de corte do
produto. O piso de 70% com o tokenizer declarado é uma verificação separada.
Três repetições de cinco casos não estabelecem economia geral de sessões.

## Reprodução e sondagens

Na raiz do checkout com os scripts congelados desta coleta, use Python 3 e
um diretório de saída separado dos arquivos brutos:

    python3 -B docs/evidence/model-utility-economy/independent/audit.py \
      --root /caminho/para/artifact-extraido \
      --output /caminho/para/auditoria-independente

A entrada contém `fixtures/`, `execution/`, `packages/` e, quando disponíveis,
`results/`. O commit esperado é o candidato acima. `--expected-source`
permite conferir outra coleta do mesmo protocolo mantendo explícita a
identidade exigida.

Saídas: `audit.json`, `calls.json`, `tasks.json`, `pairs.json` e `recalls.json`.
Código 0 significa integridade e coleta completa; 1 indica evidência
adulterada, inválida ou ausente; 2 indica coleta incompleta sem discrepância
de integridade. Respostas erradas e resultados econômicos negativos ficam
nos relatórios e não são descartados para obter código 0.

Duas adulterações de recibo, feitas somente em memória, trocaram o hash do request e
incrementaram o total declarado em um recibo. Ambas foram detectadas;
os 126.986 tokens recontados das respostas continuaram preservados. O artifact
original permaneceu intacto. Os recibos dessas sondagens estão em
`receipt-mutations.json`, junto às saídas da auditoria.

## Pacote e observações

`audit-package.mjs` verifica o tarball e reconstrói a distribuição em um diretório
isolado, a partir do commit indicado. Reproduz as cinco apresentações, expande
os JSONs com o leitor lexical independente e mede as observações integrais com
`@dqbd/tiktoken@1.0.22`, `o200k_base`. O relatório `package-audit.json` registra
74 verificações, versões, comandos, hashes e o resultado do CLI sobre cópias
dos dois registros read. Os 268 arquivos distribuídos coincidem com o rebuild.

Para reproduzir, use um checkout com o candidato disponível no Git, o checkout
de auditoria em `fc19ab2459ccaf0d40ac6f663a9174f25298563b`, as dependências do
lock instaladas e o tokenizer na versão indicada. Copie o script para um
diretório temporário próprio; sua saída deve ser um filho novo desse diretório:

    node /temporario/auditoria/audit-package.mjs \
      --evidence /caminho/para/artifact-extraido \
      --source-repo /caminho/para/HuGR-Lean \
      --audit-root /caminho/para/audit-fc19ab2 \
      --dependencies /caminho/para/HuGR-Lean/node_modules \
      --tokenizer-root /caminho/para/dependencias-tokenizer \
      --source 215750db5e37893fa8c94079f6ced98116991acc \
      --archive /caminho/para/run-48893293253.zip \
      --output /temporario/auditoria/nova-verificacao

O replay pelo CLI respeita a validade de sete dias dos registros. Depois da
expiração, a recontagem offline e a comparação dos bytes retidos continuam
possíveis; o CLI deve recusar o registro expirado. A auditoria não altera os
campos de criação/expiração para fazê-lo passar.

## Reprodução do reconciliador congelado

`reconciliation.json` compara as sete saídas do CI com esta reexecução:

    python3 -B scripts/model-utility-economy/reconcile.py \
      --audit-root /caminho/para/audit-fc19ab2 \
      --cases /caminho/para/artifact-extraido/fixtures/cases.json \
      --execution /caminho/para/artifact-extraido/execution \
      --output /caminho/para/recontagem

Quatro arquivos coincidem diretamente. Os outros três coincidem após substituir
somente a raiz absoluta de execução nos campos `path`, `execution` e `directory`;
o relatório lista cada campo e cada hash. Os arquivos de `final/` permanecem
com os bytes originais do CI, sem essa normalização.
