# Fronteira do request final — auditoria de fonte fixada

## Conclusão

**Existe uma fronteira de implementação concreta no CLI legado OpenCode 1.18.17:** instalar `provider.options.fetch` pelo hook `config()` antes da primeira construção do SDK. Nas duas rotas verificadas, esse callback recebe o corpo JSON completo **já serializado**, depois de histórico/compaction, conversão de mensagens, middleware do OpenCode e ajustes do SDK do provedor. O wrapper do OpenCode acrescenta sinais/timeouts antes de chamar esse callback; não há nova transformação do corpo nesse wrapper depois da chamada. Isso é prova de fonte, não execução instalada. [O4, O8, A4, C2, R2]

A condição é importante: o callback deve delegar diretamente a um transporte fixado e observado. Envolver um `fetch` anterior desconhecido **não** demonstra a última fronteira: o delegado ainda pode modificar URL, headers ou corpo. O próximo teste controlado pode exigir que nenhum `options.fetch` preexista e capturar o transporte uma vez. Uma integração com auth/OAuth/custom fetch precisa auditar essa cadeia adicional. Nada desta auditoria ativa o plugin de produção. [O4]

## Pins e escopo

Base local lida: `5b09c0340704356616da38c48964f86119db10bc`, em `/tmp/lean-nominal-delivery`. A única entrada preexistente no status observado era `?? node_modules`; a auditoria não editou o repositório. `local-source-pins.json` retém os arquivos e hashes de origem. O pin do harness é OpenCode `1.18.17`, commit oficial **`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`**, binário registrado SHA-256 **`2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`**. O runner P13 exige Linux; a página histórica `docs/OPENCODE.md` também descreve uma prova anterior macOS, que não deve ser confundida com esse runner. Esta auditoria não executou nem recalculou o hash do binário. [L1, L2]

O `bun.lock` oficial resolve `ai@6.0.168`, `@ai-sdk/provider-utils@4.0.23`, `@openrouter/ai-sdk-provider@2.9.0` e, especificamente para o workspace `opencode`, `@ai-sdk/openai-compatible@2.0.41`. Há também `openai-compatible@2.0.37` na raiz do lock; não é a resolução usada aqui. A tag oficial `ai@6.0.168` resolve a **`c38119a2e3df201a95a9979580f2c7a3c1b319ab`**; nesse commit, os três `package.json` conferem `6.0.168`, `4.0.23`, `2.0.41`. OpenRouter usa **`5cef3c562b12c89c7ddbf1c88565e1219af6a302`**, cujo pacote declara `2.9.0`. [O11, A5, C3, R3]

`ENVIRONMENT` do harness fixa `OPENCODE_EXPERIMENTAL_NATIVE_LLM=false`. A análise cobre esse caminho AI SDK. O `llm.ts` contém um ramo nativo opt-in e fallback separado; não se estende esta conclusão automaticamente ao runtime nativo, V2, Google Vertex (que pode excluir `options.fetch`), outros provedores ou plugins de autenticação. [L1, O4, O8]

## Ordem real e mudanças posteriores aos hooks

| Estágio | Evidência fixada | O que ainda acontece depois |
| --- | --- | --- |
| `config()` | O1:220–251; O2:606–608; O4:1383–1388, 1587–1598 | Hooks carregam e executam em ordem. `config.get()` entrega o mesmo objeto de estado. Provider aguarda `plugin.list()`, lê o config modificado e reaplica as opções depois dos loaders. SDK e modelo ainda serão criados. |
| Histórico do turno | O3:1092–1183 | `filterCompactedEffect`, tarefas/overflow de compaction e reminders precedem o hook de mensagens. Ferramentas são resolvidas antes do hook. |
| `experimental.chat.messages.transform` | O3:1255–1288 | `toModelMessagesEffect`; ambiente/instruções/MCP/skills; instrução de saída estruturada; possível mensagem de limite de passos. O hook não recebe esse request completo. |
| Conversão de mensagens | O5:131–415 | Pode retirar texto ignorado, representar conteúdo antigo limpo, ajustar resultados/mídia, fornecer erros de tool interrompida e converter `UIMessage` para `ModelMessage`. Não é identidade byte a byte. |
| Compaction separada | O6:365–442 | O mesmo hook de mensagens recebe o `head` selecionado; depois `serialize` e `buildPrompt` o achatam em um prompt de usuário. Isso não é o mesmo corpo do turno comum. |
| `LLMRequestPrep` | O7:57–209 | Sistema é montado, `system.transform` roda, strings podem ser reagrupadas; params e headers passam por hooks; ferramentas são filtradas/ordenadas, possíveis ferramentas auxiliares são acrescentadas e headers do host/modelo são mesclados. |
| AI SDK + middleware | O8:307–355; A1:1530–1669; A2; O9:466–515 | `streamText` prepara prompt/tools; o middleware `ProviderTransform.message` normaliza partes e metadados antes de `model.doStream`. `chat.params`/`chat.headers` já passaram. |
| SDK do provedor | C1–C2 ou R1–R2 | Conversão para formato de chat, argumentos de tool serializados, parâmetros/extraBody e campos de stream. `transformRequestBody` do compatible é anterior à serialização. |
| Serializador HTTP | A4:14–45, 85–111 | `JSON.stringify(body)`, `Content-Type`, sufixos de User-Agent, `method: POST`, `signal`; chama o fetch configurado. |
| Wrapper OpenCode → custom fetch | O4:1737–1768 | Agrega signals/timeout, passa `timeout:false`, chama `customFetch ?? fetch`; depois apenas trata resposta/SSE. Este é o ponto proposto, com delegado qualificado. |

`getLanguage()` ocorre antes de `LLMRequestPrep.prepare` em O8:103–124. Portanto, tentar instalar o callback em `chat.params` ou `chat.headers` pode ser tarde demais: o SDK já foi selecionado. O SDK de plugin declara hooks separados de sistema/mensagens/params/headers, não um hook público de corpo HTTP final. O plugin HuGR-Lean atual registra `tool.execute.after`; esse código não instala a fronteira proposta. [O10, L3]

## Duas rotas, qualificações separadas

**OpenAI-compatible 2.0.41:** C1:125–165 passa `options.fetch` para o modelo. C2:245–250 converte mensagens e ferramentas; C2:365–390 aplica `transformRequestBody` a `{...args, stream:true, stream_options}`, mescla headers e chama `postJsonToApi` com o callback configurado. C4:150–243 mostra chamada e resultado de tool como itens distintos, incluindo `tool_calls[].function.arguments` serializado e `tool_call_id`. Essa é a rota escolhida para a prova de host controlado anunciada pela equipe; esta auditoria não observou seus resultados.

**OpenRouter 2.9.0:** R1:217–235 passa o mesmo `options.fetch` para o chat model. R2:103–177 converte mensagens e aplica `extraBody`; R2:545–587 mescla opções da chamada e acrescenta `stream`/`stream_options` antes do mesmo serializador A4. Headers de autenticação/atribuição e sufixo do provedor já foram preparados em R1. Uma prova instalada de OpenAI-compatible não prova que o novo plugin já interceptou OpenRouter em execução; aqui OpenRouter tem evidência estática da cadeia.

## Restrições concretas para a implementação

1. **Instância fresca, provider isolado, instalação verificável.** O cache de SDK em O4:1727–1735 usa `JSON.stringify({providerID,npm,options})`, que omite funções. Trocar somente `fetch` não invalida essa chave. O cache de modelos em O4:1834–1839 usa `providerID/model.id`. Falhas de `config()` são logadas e ignoradas (O1:242–251); ausência de exceção não prova instalação. Outro hook posterior também pode sobrescrever a opção.
2. **Corpo final, imutável e limitado.** Para a rota observada, admitir somente URL/método/provider/modelo/JSON esperado e `init.body` string. Request objects, streams, multipart, sintaxe desconhecida ou limites excedidos devem preservar a chamada original sem consumir o corpo. Um parser independente deve localizar spans, recusar ambiguidades/duplicações e provar `D(B1)=B0` byte a byte. Essa é uma exigência do codec proposto, não uma proteção já implementada pelo upstream.
3. **Uma única chamada de transporte.** Delegar o corpo escolhido uma vez, mantendo URL, método, headers, signal, demais opções e resposta intactos. Não adicionar retry ou consumir/clonar o SSE para registrar conteúdo. O host já tem retry no processor (O12:635–680); o AI SDK também tem sua camada, embora o `llm.ts` use `maxRetries: input.retries ?? 0`. O callback deve tratar cada tentativa real independentemente, sem estado de dicionário herdado.
4. **Headers têm consequências sobre bytes.** O upstream passa Authorization e outros headers ao callback; o recibo não deve gravar credenciais. Corpo alterado não pode reutilizar silenciosamente `Content-Length`, digest, encoding ou assinatura incompatíveis. No primeiro escopo controlado, a ausência desses campos pode ser precondição. O transporte pode acrescentar enquadramento HTTP; comparar `B1` com bytes recebidos no servidor local fecha a prova do corpo de aplicação.
5. **Limite semântico explícito.** A igualdade é com o corpo que o host efetivamente preparou naquela tentativa. Não recupera conteúdo que o próprio host já retirou por compaction/prune, nem prova compreensão do modelo. Sistema/dicionário e referências precisam coexistir nesse mesmo snapshot completo; no erro, encaminhar `B0` inteiro. Argumentos/call IDs/roles/ordem e multiplicidade fora dos spans autorizados permanecem idênticos.

Um marcador deliberadamente expansivo em spans de texto de resultados, com reversão independente e comparação no servidor, é uma prova adequada da fronteira antes de um codec econômico. Não estabelece redução de tokens, vantagem total input+output, compreensão de referências ou compatibilidade de produção.

## Índice mínimo para revisão e reprodução

As fontes foram retidas integralmente sem modificações; `source-manifest.json` fornece URL de commit, path, SHA-256, Git blob SHA-1, tamanho e recibo MCP de cada arquivo. **33/33 blobs conferem**. As tabelas acima usam:

- **O1–O12**, [anomalyco/opencode, 02546df](https://github.com/anomalyco/opencode/tree/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479): `packages/opencode/src/plugin/index.ts` (O1), `config/config.ts` (O2), `session/prompt.ts` (O3), `provider/provider.ts` (O4), `session/message-v2.ts` (O5), `session/compaction.ts` (O6), `session/llm/request.ts` (O7), `session/llm.ts` (O8), `provider/transform.ts` (O9); `packages/plugin/src/index.ts` (O10); `bun.lock` e `packages/opencode/package.json` (O11); `packages/opencode/src/session/processor.ts` (O12).
- **A1–A5**, [vercel/ai, c38119a](https://github.com/vercel/ai/tree/c38119a2e3df201a95a9979580f2c7a3c1b319ab): `packages/ai/src/generate-text/stream-text.ts` (A1), `middleware/wrap-language-model.ts` (A2), `prompt/convert-to-language-model-prompt.ts` (A3); `packages/provider-utils/src/post-to-api.ts` e `combine-headers.ts` (A4); package manifests do AI SDK e provider-utils (A5).
- **C1–C4**, mesmo commit vercel/ai: `packages/openai-compatible/src/openai-compatible-provider.ts` (C1), `src/chat/openai-compatible-chat-language-model.ts` (C2), `package.json` (C3), `src/chat/convert-to-openai-compatible-chat-messages.ts` (C4), todos sob o diretório do pacote.
- **R1–R3**, [OpenRouterTeam/ai-sdk-provider, 5cef3c5](https://github.com/OpenRouterTeam/ai-sdk-provider/tree/5cef3c562b12c89c7ddbf1c88565e1219af6a302): `src/provider.ts` (R1), `src/chat/index.ts` e `convert-to-openrouter-chat-messages.ts` (R2), `package.json` (R3). O helper de User-Agent e `facade.ts` são suplementares.
- **L1–L3**, base local `5b09c034`: `scripts/observed-output/utility-client.mjs` e `utility-client-dependencies.mjs` (L1); `contract-p13/native-run.mjs` e `docs/OPENCODE.md` (L2); `src/opencode/index.ts` e `automatic-mcp.ts` (L3). As cópias estão em `baseline/`.

Licenças preservadas: OpenCode MIT; Vercel AI SDK e OpenRouter Apache-2.0, nos respectivos `sources/*/LICENSE`. `receipts/resolved-tags/` retém as resoluções de tag usadas, sem depender de branch móvel. `python verify-sources.py` verifica os blobs retidos, revalida as cópias locais pelo commit e atualiza os recibos locais, sem rede nem execução do host. Nenhuma chamada de modelo, credencial ou fonte de reversor anterior foi usada nesta auditoria.
