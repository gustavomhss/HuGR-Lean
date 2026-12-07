# Contrato mínimo para provar a fronteira do corpo completo

**Parecer: GO somente para um controle local de fronteira, reversível e deliberadamente expansivo.** A prova ainda precisa ser executada no host real com um recebedor HTTP fixture. Não há autorização técnica implícita para ativação, nova inferência, compartilhamento entre mensagens ou alegação econômica.

Base inspecionada: HuGR-Lean `5b09c0340704356616da38c48964f86119db10bc`, árvore `606ad3a72798440187116b0a14bbabe48e20cd36`. Trabalho somente em `/tmp/lean-request-boundary-contract`. Nenhuma fonte do novo encoder foi lida para definir este contrato ou escrever o reversor independente.

## 1. O que falta provar

`src/opencode/index.ts` registra `tool.execute.after`, usa o resultado corrente e ignora `_context`. `automatic-mcp.ts` revalida o pacote e argumentos antes de uma única substituição de `output.content`. Isso é uma transação sobre um resultado; ocorre antes da junção/truncamento do host e não vincula a alteração ao corpo final completo enviado ao provedor.

O inventário retido em `fixtures/observed-output/json-pack-nominal/context-audit.zip` encontrou somente um resultado por próximo request nos controles locais, e nenhum contexto natural com múltiplos resultados acumulados nas fontes estruturadas examinadas. Não é permitido juntar os 12 casos independentes para anunciar amortização de contexto. O relatório também não afirma ausência universal de outros logs ou existência de um hook alternativo suficiente.

Um hook de transformação de mensagens isolado não fecha a prova: depois dele o host/SDK pode converter papéis, reconstruir schemas e argumentos, remover histórico, truncar, injetar instruções ou serializar de outra maneira. A superfície escolhida precisa ser localizada **depois dessas decisões** e sua saída precisa coincidir com o que o recebedor HTTP local observa. Declarações TypeScript ou a execução do callback não demonstram write-through.

## 2. Uma obrigação falsificável

Chame de `B0` o corpo serializado final, completo e imutavelmente pertencente à invocação, imediatamente antes da transformação. O transformador retorna `B1` ou recusa. O recebedor captura `W`, o corpo recebido integralmente. O reversor independente `D` não usa o encoder, estado de sessão, disco auxiliar de definições nem o corpo original como material de reconstrução.

Para o controle positivo, exigir simultaneamente:

1. `W == B1` por bytes e SHA-256, não apenas por objeto JSON desserializado.
2. `D(W) == B0` por bytes, tamanho e SHA-256.
3. Todo intervalo fora dos tokens `messages[i].content` selecionados permanece literalmente idêntico, inclusive whitespace e escapes.
4. O número e a ordem das mensagens, resultados e tool calls são os mesmos. IDs, nomes, argumentos, schemas, papéis, system/user/assistant, modelo e todas as opções do request permanecem intactos.
5. Uma única invocação de transporte recebe um único corpo. Recusa antes do envio encaminha o original exato uma vez. Não há segunda tentativa automática para corrigir uma falha observada depois do envio.

O hash identifica bytes; não prova que eles foram enviados, nem que uma mensagem ainda está no contexto. Por isso são necessários os dois pontos, imediatamente antes do transporte e no recebedor. Não reconstruir `B0` a partir de uma nova leitura do histórico depois do fato. Uma mudança de snapshot exige nova avaliação ou passagem direta do novo original; nunca aplicação de spans calculados para a versão antiga.

## 3. Sentinela mínima: reversível e sem economia

Gramática do controle: JSON UTF-8 estrito; objeto raiz com `messages` array de objetos; `role` é string. Em todos os objetos cujo role decodificado é `tool`, `content` precisa ser string. Inserir os **17 bytes ASCII** `~hugr-boundary/1~` imediatamente depois da aspa inicial do token externo de `content`. Não decodificar/re-escapar seu interior. Aplicar em todos esses slots ou recusar o corpo inteiro; zero slots significa identidade.

O reversor exige esse prefixo literal em cada slot e remove **exatamente uma camada**. O mesmo prefixo já presente no original recebe uma segunda camada e é preservado após a remoção da primeira. Strings iguais em system, user, argumentos, schemas e outros campos não são marcadores. Uma grafia equivalente por escapes, como `\u007e`, não equivale ao prefixo bruto da gramática do controle.

Essa inserção não perde whitespace, escapes, números ou informação. O reversor recupera inclusive a grafia externa original dos tokens JSON. O controle acrescenta 17 bytes por resultado: sua função é provar seleção e write-through. Não relaxar o gate de ganho de um codec real para acomodá-lo; manter o modo fixture separado, sem rota de produção. Não é uma mensagem adequada a um modelo real nem uma demonstração de compreensão.

O caso real mínimo é um roundtrip do host com uma ferramenta local: primeiro request sem resultado, segundo com o resultado retornado. Incluir a sentinela também em pelo menos um campo não selecionado, para detectar substituição global. Capturar `B0`, `W` e um recibo de spans/hashes uma vez; não duplicar exports, headers, ambiente, corpus histórico ou resultados sem relação com essa prova. Dois resultados iguais com IDs diferentes e concorrência cabem nos controles sintéticos adicionais, sem fabricar um corpus econômico.

## 4. Admissão e encaminhamento

A proposta do lead limita o wrapper à combinação explícita de origem loopback, `POST /v1/chat/completions` e corpo já serializado como string. Request/stream/Blob/ArrayBuffer ou outra forma não suportada passa intacta sem leitura, tee, consumo, clonagem para log ou gravação. Não configurar nem envolver um fetch anterior desconhecido. O wrapper só deve ser instalado no provider fixture sob controle do harness, preservando os demais providers e rotas.

Limites declarados do protótipo: corpo completo de entrada e saída até **4 MiB**, profundidade **64**, **25.000 nós JSON** incluindo chaves e valores, até **512 mensagens**, até **64 inserções**. Verificar custo agregado antes de concatenar; não multiplicar nomes ancestrais ou copiar o corpo uma vez por patch. A igualdade no limite é uma decisão explícita; testar limite e limite+1.

O parser recusa o documento inteiro em chaves duplicadas por nome decodificado — inclusive `role` versus `\u0072ole` —, JSON parcial, dados depois do documento, UTF-8 inválido, limites excedidos ou formato ambíguo. Não usar parse/stringify do corpo como prova: números maiores que 2^53, `-0`, expoentes, escapes, ordem e multiplicidade não podem ser normalizados silenciosamente. O parser lexical existente pode doar spans; o reversor precisa manter implementação independente e comparar bytes originais.

Admissão adicional anunciada pelo lead: roles conhecidos, IDs de tool calls distintos, argumentos de função como strings, cada resultado ligado a uma chamada anterior única, exatamente um resultado por chamada ao final do corpo. Corpo com resultado de ferramenta não string é fallback integral. Campos extras opacos permanecem byte-exatos; outro protocolo de API não é convertido para caber nesta variante.

Não alterar método, origem, path/query, credenciais, cancelamento, timeouts, política de redirect ou resposta. `Content-Encoding`, digests/assinaturas de corpo e um `Content-Length` explícito pertencem à admissão: nesta primeira variante, **recusar transformação**, preservando o encaminhamento original, em vez de ajustar headers de autenticidade ou framing sem prova própria. A ausência de um header não é autorização para capturar outros. O protocolo de transporte pode produzir seu framing normal a partir do corpo fornecido.

## 5. Clipping, concorrência e incompletude

O corpo completo não prova que o output do produtor era completo. É possível receber um request completo contendo texto já truncado. O controle de prefixo preserva esse texto observado; não o reclassifica como evidência completa. Um codec posterior deve conservar marcadores e metadados de clipping, recusar as variantes para as quais exige completude e nunca reconstruir partes não observadas.

Depois da transformação não pode haver edição, clipping ou reserialização do corpo sem nova validação de `W`. Se um downstream remover uma definição ou reescrever uma string, a prova falha. Se isso só for descoberto depois do envio, não se pode chamar um novo envio de fallback transparente.

Cada invocação mantém buffers, spans e recibos próprios. Nada de um `currentRequest` global, dicionário de sessão ou cache indexado somente por conteúdo. Dois requests concorrentes com o mesmo texto e IDs diferentes continuam duas observações. Um callback de registro não pode trocar corpos, receber o objeto Request mutável completo nem alterar o corpo a enviar; se ele for assíncrono, o snapshot próprio continua o único compromisso. Cancelamento durante a preparação não autoriza enviar após abort nem tentar novamente.

## 6. Três tratamentos diferentes

| Tratamento | Preservação exigida | Alegação possível nesta etapa |
|---|---|---|
| Whitespace do JSON HTTP externo | Mesma sequência lexical de tokens; todas as strings idênticas. | Menos bytes de transporte. Com o mesmo conteúdo desserializado de mensagens, isso não prova menos tokens de modelo. |
| Minificação de JSON **dentro** de um resultado textual | Lexemas, chaves, tipos, presença, ordem e ocorrências internos iguais; somente whitespace fora dos tokens pode mudar. Todo o restante do corpo fica byte-exato. | Outro tratamento model-visible. Não chamar de inversão byte-exata do original sem conservar o whitespace removido; registrar a equivalência lexical escolhida. |
| Representação autossuficiente ou dicionário entre mensagens | Reversão independente, definições presentes em `W`, referencias tipadas sem chains e limites agregados. Sem inferir identidade de ocorrência por igualdade de valor. | Hipótese posterior, ainda sem qualificação de compreensão ou economia completa. |

O contrato inicial não permite mudar system, instruções do usuário, contrato de resposta, schemas ou argumentos para facilitar a interpretação. Acrescentar uma definição em outro papel, mover um fato entre mensagens ou presumir memória do modelo é mudança de tratamento. Dicionário entre mensagens precisa de escopo e versão explícitos, referências resolvidas inteiramente no corpo atual e prova de sobrevivência a clipping/fork/compaction; o after-hook não fornece isso. Não implementar esse mecanismo para provar o prefixo.

## 7. Controles que dão dentes à prova

| Controle limitado | Resultado obrigatório |
|---|---|
| Host real, callback identity e callback probe | Mesmo host/route; identidade não muda o corpo; probe aparece no próximo corpo recebido e reverte integralmente. |
| Remover a escrita mantendo o callback/recibo | Controle positivo falha por prefixo ausente; callback executado não basta. |
| Alterar um byte de system, ID, arguments, schema ou opção; reordenar mensagens | Falha no original SHA/outside-span, mesmo se parse do objeto pareça equivalente. |
| Dois resultados iguais com IDs distintos; mesmo prefixo em campo não selecionado | Mesmas posições e multiplicidades; somente os tokens declarados mudam. |
| Escapes, Unicode, grande inteiro, expoente, `-0`, null, ausência e arrays repetidos | Reversão byte-exata. Número parseado não é oracle lexical. |
| Duplicatas literais/escapadas, trailing data, UTF-8 inválido, resultado não string | Original exato, sem gravação parcial ou encaminhamento duplo. |
| Corpo/árvore/patches no limite e além; prefixo que faria ultrapassar saída | Conclusão limitada ou recusa antes da alocação/envio alterado. |
| Chunks incompletos, Request/stream e rota não admitida | Nenhum consumo do stream nem registro; identidade preservada. |
| Dois requests intercalados; callback falha/aborta; downstream reescreve/clippa | Sem mistura de snapshots; exatamente o encaminhamento declarado ou falha de prova, sem retry corretivo. |
| Canary secreto fictício em header e campo opaco | Header não aparece em callbacks/artefatos; campo opaco fica intacto. Não usar credencial real para provar ausência de captura. |

São controles de fronteira, não 50/50 semântico. A avaliação de compreensão e o piso de economia de 40% permanecem gates futuros sobre tarefas equivalentes, Native fresco, uso completo e saídas realmente observadas. Os STOPs anteriores não são reabertos.

## 8. Ausência de captura de segredos e alcance do recibo

Este harness deve criar um ambiente limpo, usar modelo fixture local e apenas dados artificiais de sua propriedade. O callback recebe somente corpos/spans dessa rota fixture e metadados permitidos; não recebe headers completos, variáveis de ambiente, histórico pessoal ou objetos com credenciais. Runtime de pesquisa não instala logging de corpos arbitrários.

Redigir um segredo depois de gravar não satisfaz “não capturar”, e uma cópia redigida não prova igualdade com os bytes enviados. Hashes também não demonstram anonimização de dados de baixa entropia. Corpus natural futuro precisa ser autorizado e selecionado sem segredos por construção; isso é outra coleta, não parte desta prova.

## 9. Oracle fornecido

`reverse_probe.py` implementa um scanner lexical Python independente, escrito antes de ler o encoder. Limites: 4 MiB, 25.000 nós, depth 64 e 64 prefixos. Decodifica somente nomes de membros e role para roteamento; números e conteúdos de evidência não são reserializados. Seu papel é reconstruir bytes, não validar o protocolo inteiro nem julgar modelo. Os checks de roles/IDs/512 mensagens do wrapper são mais estritos e continuam uma obrigação separada.

A CLI exige pins e tamanhos tanto de `W` quanto de `B0`, além da quantidade esperada de prefixos. Só grava o original restaurado e recibo depois dessas verificações. Os pins de origem devem vir da captura própria de `B0` e do recebedor; fornecer dois hashes inventados pelo mesmo encoder não cria independência de transporte.

```sh
python reverse_probe.py --encoded received.bin \
  --encoded-sha256 <sha-W> --encoded-bytes <bytes-W> \
  --original-sha256 <sha-B0> --original-bytes <bytes-B0> \
  --expect-prefixes 1 --out restored.bin --receipt reversal.json
```

Resultado desta etapa: contrato e reader disponíveis para qualificar um protótipo. Nenhuma prova de write-through real foi executada por este revisor; nenhuma inferência, rede, credencial, alteração do repositório ou ativação ocorreu.

## Referências locais

- `src/opencode/index.ts`, `src/opencode/automatic-mcp.ts`: superfície e transação atuais.
- `src/opencode/MANUAL.md`, `src/opencode/OWNERSHIP.md`: limites, fallback e necessidade de prova no host.
- `src/core/structured-json.ts`: parser com spans lexicais, recusa de duplicatas e limites; possível doador, não importado pelo oracle Python.
- `scripts/opencode-boundary.mjs`, `scripts/automatic-host-proof.mjs`: host real com modelo fixture local e confirmação do próximo request; as comparações atuais de argumentos parseados não substituem a igualdade lexical exigida aqui.
- `docs/OPENCODE.md`: alcance da evidência de host retida, sem nova consulta upstream nesta revisão.
- `fixtures/observed-output/json-pack-nominal/context-audit.zip`: inventário e relatório sobre a lacuna de contexto acumulado.
- `docs/plans/observed-output/JSON-PACK-NOMINAL-RESULTS.md`: HOLD e limites arquiteturais mantidos.

Os pins desses arquivos constarão do recibo desta nota. Material do repositório é MIT na base fixada; nenhum código do projeto foi copiado para o scanner independente.
