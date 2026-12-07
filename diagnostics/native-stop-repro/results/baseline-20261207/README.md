# Baseline local preservado: observação reprovada

Uma única execução local ocorreu em 2026-12-07, de aproximadamente 00:33:31 a
00:33:44 UTC, com o controlador do commit
`468dcaacf9ad843f865cf69501f89dff78d8478c`. Não houve repetição, serviço externo
ou credencial real. P12 continua **STOP** e sua causa permanece desconhecida.

O fixture entregou o prompt completo, recebeu a resposta sintética exata e
recuperou uma chamada SDK com contabilidade sintética observada. A qualificação
da observação falhou e o resultado original continua reprovado. O backend não
sofreu a interrupção prematura vista em P12.

## Resultado e evidência

| Aspecto | Evidência desta única execução |
| --- | --- |
| Solicitações ao controlador | Uma, em `127.0.0.1`, sem acesso externo |
| Prompt | 23.712 bytes; hash idêntico ao primeiro prompt de P12 |
| Corpo HTTP local | 27.017 bytes; não há corpo histórico de P12 para comparar |
| Chamada e tentativa SDK | Uma de cada, observadas |
| Resposta | JSON sintético esperado, byte a byte |
| Contabilidade sintética observada | 42 tokens de entrada, 7 de saída, total49 e custo declarado0 |
| Cliente anexado e exportação | Ambos saíram com código0, sem sinal, força ou sobreviventes |
| Backend | SIGTERM solicitado na limpeza intencional; sem SIGKILL ou força |
| Processo externo | Worker saiu1 por rejeição da observação; sem timeout, sinal solicitado, kills ou filhos restantes |
| Qualificação | `passed:false`; verificador independente também rejeitou |

O `report.json` original, retido dentro de `receipts.zip`, separa valores
esperados de valores observados. Seu SHA-256 é
`66d9a25ecd3c78195567336a8c4ce3f15f51507503f33340df2d66a7854b8a08`.
Não se atribui esse uso sintético a Nemotron, OpenRouter, NVIDIA ou ao P12 real.
O total qualificado e a contagem de requisições ao provedor continuam sem prova
no analisador quando a barreira está incompleta.

## Motivo da rejeição e diferença de fidelidade

O fluxo nativo incluiu uma ocorrência de `project.directories.updated`, na
sequência72, recebida às 00:33:43.683 UTC. Suas propriedades eram somente:

```json
{"projectID":"bc0d505f17b55e557d2235c3f5cc2cbf6601289d"}
```

O parser congelado não reconheceu esse evento e preservou o erro
`Unidentified or unsupported native event: project.directories.updated`.
Embora o cliente e a exportação tenham terminado normalmente, o observador não
declarou a barreira completa. A limpeza permaneceu normal e intencional.

Há uma diferença concreta na preparação deste diagnóstico: o diretório vazio
usado como cwd estava dentro do checkout. O host identificou a sessão com o
projeto Git acima. Tanto P12 quanto a qualificação anterior usaram cwd sob `/tmp`
e registraram `projectID:"global"`. O hash do evento é o mesmo da sessão local.
Essa diferença pode explicar a presença do evento, mas não demonstra a causa de
P12 nem justifica relaxar o parser. A fonte, o input e os recibos desta execução
não foram corrigidos depois do resultado.

## Recursos e limites de inferência

Foram retidos119 registros de recurso, amostrados a cada100ms. O maior RSS
observado do backend foi572.076KiB; cliente anexado286.664KiB; exportação290.292KiB.
O maior somatório simultâneo de RSS dos processos próprios foi993.596KiB.
Somar RSS pode contar páginas compartilhadas mais de uma vez e não equivale a
consumo do cgroup. A amostra mais lenta levou aproximadamente10,34ms.

O `MemAvailable` visível variou de1.336.508 a2.210.988KiB. Esses números podem
descrever o host e não comprovam o limite efetivo. Não havia montagem cgroup
visível, e `memory.max`, `memory.events` e os demais contadores consultados
retornaram `ENOENT`. A capacidade ptrace havia sido negada; não foi tentada
novamente. Nenhuma dessas observações prova OOM ou identifica um emissor externo
de sinais. O baseline simplesmente não reproduziu a morte prematura de P12.

## Preservação

`original-index.json` inventaria3.708 arquivos originais,63.189.347 bytes, e os
links simbólicos. O arquivo `receipts.zip` preserva51 arquivos de recibo e
logs,1.089.071 bytes sem compressão, com round-trip byte a byte verificado.
O ZIP tem93.199 bytes e SHA-256
`f9ed932d016bf75916b4079811cc4b01fb0618a92301f296a6e14705aa80ef94`.

As exclusões são explícitas: `run-1/native-runtime/**` contém a cópia
reproduzível das dependências e os diretórios descartáveis de configuração,
dados, cache, estado, home e cwd; `run-1/tmp/**` contém temporários próprios.
Seus arquivos foram inventariados e tiveram os hashes registrados, mas nenhum
payload de banco de dados ou dependência está no ZIP. Os originais permanecem
separados, sem reescrita. Os quatro logs/recibos do lançamento estão incluídos.

`analysis.json` é uma leitura derivada identificada, separada do report original.
`independent-check.json` registra a rejeição pelo verificador do commit
`79d6a976df675756ee1962f89016ceb610278bda`; ele não executou OpenCode. Esta
publicação conserva uma falha, não um certificado de qualificação.
