# Revisão final independente de admissão — lente Lamport

## Decisão e identidade

**Aprovado para admissão do pacote concreto do Protocolo 11. Não identifiquei bloqueio material remanescente.** Esta é uma revisão de método, invariantes e proveniência produzida por um revisor de IA independente sob a lente Lamport. Não representa Leslie Lamport nem lhe atribui autoria ou endosso.

A decisão se aplica exclusivamente ao commit `3ca6ca31fd295cd8d313da84e31062392cf8b7be`, ao manifest `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5`, aos pins `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9` e ao output prospectivo `/tmp/louis100-p11-execution-20261206`. O diretório de execução permaneceu inexistente durante a revisão e na emissão do receipt.

A revisão não executou o estudo, chamou modelos, acessou credenciais, produziu novas capturas, alterou fontes ou publicou arquivos remotos. Não abri para leitura o conteúdo de outra avaliação. Os verificadores existentes trataram o histórico preliminar incorporado ao bundle somente como bytes e hash, conforme o vínculo obrigatório da task revision; essa avaliação não foi usada como substituto de minha inspeção. Nenhuma revisão final alheia foi consultada.

A publicação do freeze e a construção/validação do admission real pelo operador continuam sendo os passos já exigidos pelo protocolo antes de qualquer inferência. Este receipt não substitui o segundo receipt independente, o admission, nem sua publicação. A aprovação cobre a prontidão metodológica desta única matriz; não antecipa acerto semântico, economia de tokens, promoção de produto, merge ou release.

## Base de inspeção e bindings

Li `AGENTS.md`, `PLAN.md`, `src/types.ts` e os tipos exportados de `src/core/types.ts`; o protocolo P11; `REVIEW-READY.md` e `review-input.json`; os módulos efetivamente chamados pelo runner; o pacote `prepared/`; o corpus, sua construção/oráculo, perguntas/rubrica revisadas e limitações; os validadores e controles de qualificação; o código de preparação e reconciliação do grading. Conferi o redutor histórico de copy e o oráculo independente de reconstrução.

| Objeto | Identidade verificada |
|---|---|
| Fonte qualificada | `3ca6ca31fd295cd8d313da84e31062392cf8b7be` |
| Árvore histórica `src` | `78ee9ba04ac329c27ca20937eb1373f949d84be1` |
| Manifest preparado | `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5` |
| Pins | `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9` |
| Qualification | `343826f43f4b11fe08b83baa3cada2862cb66b30658840df1e8c5f1905ee6d5e` |
| ZIP da qualificação | `35ce1672392fb76dbac0248ec8dfff2e06433aa99c18280e191f6c83982e9300` |
| ZIP preparado | `ba140c67fcf76f3111b9f8bbf45c63a6ea19166d6a964188b2df77273ff86862` |
| Corpus original | `1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2` |
| Task revision prospectiva | `156bfdd4360adc2afd8d869912a89e20587360d66469cebd72493f5a959e8173` |
| Contratos fixos | `4c2a6f8a1b0ca42f212d63d1d86d4ef252696e71f706fb2ac6acd6b52832a86d` |
| Linux CI | `47709155193`, push, attempt `1`, success |
| Artifact de CI | `16012128732`, 664.790 bytes, 386 arquivos |

As verificações executadas relacionaram os registros retidos do serviço GitHub ao run, head, workflow, attempt e artifact corretos. `native/report.json` dentro do ZIP é byte-idêntico à qualification do bundle. Não inferi sucesso a partir de um nome de arquivo ou da forma de um digest.

Revalidei os 386 membros do ZIP de CI, seus 4.531.820 bytes descompactados e a expansão exata. Revalidei os 251 membros do ZIP preparado, seus 2.843.262 bytes descompactados e a expansão exata. O bundle contém 248 assets vinculados, mais manifest, sidecar e report. Foram rejeitados pelo procedimento os tipos de divergência relevantes: arquivo adicional/ausente, troca de bytes, caminho absoluto ou com traversal, duplicação e symlink.

Comparei os hashes dos 70 arquivos de fonte pinados aos bytes obtidos diretamente do commit Git e aos bytes locais. Os 97 JavaScript construídos localmente e os 97 retidos em `candidate/dist/` coincidem com a qualificação. A árvore `HEAD:src` é a histórica exigida, e `git diff --name-only HEAD` ficou vazio.

## Invariantes do experimento

O plano gera exatamente 32 slots: quatro casos × duas representações × dois sistemas × dois trials. A ordem rotacionada e invertida do segundo trial coincide com a tabela prospectiva. Cada condição possui oito finais e cada workflow tem um único slot final. O runner não contém seleção adaptativa de casos, substituição de resposta, reparo de texto, fallback de provedor ou resume da matriz interrompida.

Conferi independentemente os 32 prompts contra a composição exata de pergunta comum, chamada nativa e representação. Dentro de cada caso/representação, os prompts são byte-idênticos entre os dois contratos e os dois trials. Somente o sistema distingue current de explicit. A config nativa seleciona o sistema correspondente e ambos os sistemas têm os hashes prospectivos. A configuração efetiva e o agente resolvido são verificados por submissão, e os spans reais do SDK precisam provar a entrega do texto selecionado, de um único usuário e sem histórico/tool roles. O braço current rejeita vazamento do contrato explicit.

A identidade é Nemotron 3 Ultra via OpenRouter, resposta fixada em `nvidia/nemotron-3-ultra-550b-a55b:free` / `Nvidia`, rota NVIDIA-only, `allow_fallbacks:false` e tetos de preço zero. Os controles HTTP sintéticos verificam os parâmetros efetivamente enviados, inclusive o teto de 4.096 tokens, temperatura zero e ausência de tools, rota alternativa ou lista de modelos. A execução real revalida metadata/config e identidade de resposta; mudança, bloqueio de acesso ou custo incompatível interrompe o restante da matriz. Os quatro requests sintéticos da qualificação não são inferência ou prova de utilidade.

Os limites estão no controle comum e no código: 300.000 ms por workflow, reserva de cleanup de 10.000 ms dentro desse teto, ao menos 10.000 ms entre submissões, 32 submissões planejadas e zero retries de operador, repairs ou availability probes. O cooldown é medido após o encerramento da observação anterior, o que também garante o intervalo mínimo entre inícios efetivos.

## Corpus, fronteiras de evidência e revisão prospectiva

A cadeia temporal retida é coerente: contratos em 21:32:47 UTC; captura em 21:41:33–21:41:35; construção do oráculo em 21:46:59; task revision em 22:00:25; preparação do bundle em 22:36:19, todos em 2026-12-06. Os contratos e a árvore do redutor permanecem invariantes. A revisão alterou somente dois textos de pergunta e um critério comum; não alterou capturas, valores esperados ou sistemas.

O corpus provém da primeira captura bem-sucedida retida, no run Linux `47705392574`, com dois brokers descartáveis e o produtor kafka-mcp pinado e não modificado. Verifiquei os 90 membros do ZIP de captura e comparei as cópias de request, send, RPC, text e recibos de supervisão aos membros reais. Os dois processos de produtor terminaram normalmente; a parada planejada dos brokers e a ausência de processos remanescentes estão provadas nos recibos.

Os fatos esperados foram rederivados das chamadas e resultados permitidos e comparados ao manifest original. O setup serve como prova de integridade, não como resposta. A inspeção confirmou as distinções importantes:

- Versions separa três revisões e estados, identifica os itens divergentes e mantém distintos source atual, write atual e headers históricos. Coordenadas atuais são números; coordenadas históricas são strings.
- Partial fanout conserva os erros em 0 e 3 e as escritas bem-sucedidas em 1 e 2. O erro não ganha um receipt de source/destination inventado. As intenções do request são atribuídas separadamente e não completam campos omitidos no resultado.
- Equal payload contém cinco operações e três ocorrências de source. Os grupos `[0,3]`, `[1,4]` e `[2]` continuam distintos apesar dos valores iguais. Igualdade não prova identidade de ocorrência, causalidade ou entrega a destinatários não observados.
- Preview conserva `applied:false`, totais e `atomic:false`, além de `written_partition:0`/`written_offset:0`. Esses números não são convertidos em prova de uma escrita realizada. Headers antigos também não provam escrita pela chamada atual.

As correções preliminares já estão efetivas: o caso 2 solicita explicitamente os tipos observados; o caso 4 solicita atomicidade; o critério de provenance do caso 1 aceita uma explicação correta sem exigir citação de warning ou field path não solicitado. Isso torna a rubrica comum visível e coerente para os quatro braços. A validação reaplica a revisão a partir dos hashes anteriores e confere todas as perguntas congeladas.

## Preservação

Reexecutei `validateBundle`, que gera as views a partir do build qualificado e usa o lexer/decoder independente de produção. A expansão reproduz a string original inteira, incluindo lexemas, ordem, whitespace e identidades. O redutor não altera o objeto de argumentos. As ocorrências e os receipts continuam explícitos; somente valores locais exatamente repetidos recebem referências do mesmo caminho, sem cadeias de referências.

| Caso | Bytes originais | Bytes Lean | Verificação |
|---|---:|---:|---|
| Versions | 21.519 | 11.810 | Reconstrução exata |
| Partial fanout | 5.799 | 3.603 | Reconstrução exata |
| Equal payload | 7.319 | 3.762 | Reconstrução exata |
| Singleton preview | 2.728 | 2.728 | Byte-idêntico |

Esses números medem representação, não custo completo do modelo nem acerto de leitura.

## Lifecycle, accounting e testes

Usei exclusivamente o Node oficial `/tmp/l99-node24-official-runtime-20261206-uy3cxdo6/node-v24.22.3-linux-x64/bin/node`, versão `v24.22.3`, hash `a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01`. Revalidei a instalação nativa real: 3.649 arquivos, 270 diretórios e 7 links; tree hash `dcfee6d3907ff6ca8737997b0b11fddbe4fec498b86bdafe86f74eed668882db`. Seus recibos de Node/npm/lock/install e a validação atual satisfazem o mesmo spec de CI.

A observação usa um backend e sessão novos por workflow, assinatura SSE antes da criação da sessão, prova de histórico vazio, uma submissão CLI e export independente. O barrier reconcilia eventos nativos, export e spans. O encerramento é events-first, depois backend e então receiver, com supervisão de processos por Linux child subreaper, drenos limitados e rejeição de cleanup forçado ou não provado. Cada submissão revalida os arquivos congelados, host, fontes, admission, config e dependências.

Reanalisei os controles normal-current, normal-explicit, malformed-explicit e forced-current a partir dos bytes brutos retidos, incluindo requests, spans, SSE/NDJSON, export e recibos dos processos. Cada controle possui uma chamada SDK sintética com 42 input + 7 output = 49 tokens conhecidos; os quatro totalizam 196 tokens sintéticos. O controle malformado preserva observação e custo qualificados apesar do texto semanticamente/estruturalmente inválido. O controle forçado preserva o subtotal conhecido, deixa o total completo desconhecido e mantém os 31 slots restantes não tentados.

A accounting deduplica spans por trace/span identity e não subtrai overhead comum, respostas incorretas ou tentativas observadas. Identidades reutilizadas, usage desconhecido ou conflitante, modelo/provedor incorretos, interrupção, excesso de cap e cleanup inválido bloqueiam os slots seguintes. A contagem de HTTP real do provedor continua desconhecida e distinta das submissões/SDK calls. Preço zero informado pelo SDK não vira alegação independente de billing.

Inspecionei o red/green retido da mutação do stop gate. O mutant fez o teste observar 32 chamadas onde exigia 1 e falhou; a restauração byte-exata passou. Não reapliquei a mutação nas fontes durante esta revisão.

Verificação focal adicional desta revisão: 24 testes de study/admission/evidence/task revision passaram; cinco testes de corpus nativo e preservação passaram; cinco testes Python de grading passaram; `tsc --noEmit` passou. Todos foram offline e não dispararam novas sessões de modelo ou novas capturas.

## Grading e limites de interpretação

Os pacotes posteriores devem entregar a representação e legenda reais, o sistema público correspondente, a pergunta/rubrica revisadas, o original e os fatos do oráculo. Os scripts mantêm os 32 slots, inclusive ausências e texto não qualificado; os dois julgamentos são selados separadamente antes de reconciliar e abrir o mapa privado. Acerto crítico, resposta inteira, alegações extras, desconhecidos honestos, qualificação da observação, task credit e contrato extra permanecem separados. O validator de schema não substitui julgamento semântico. A ausência de field path extra não se transforma em erro crítico comum; um path inventado continua sendo alegação não suportada.

A limitação de cue é material e já faz parte do protocolo de interpretação. Medi novamente a repetição do conselho genérico embutido no payload: Native/Lean = 8/3, 2/1, 5/1 e 1/1. A preservação lógica não elimina diferenças de repetição e saliência. O contraste Native–Lean pode refletir isso; current–explicit mantém a evidência literal fixa dentro de cada representação. O estudo não isola cada mecanismo do contrato nem mede confiabilidade operacional sem pistas. Todos os payloads pertinentes testam inspection presente-null versus approval ausente; outras combinações não foram cobertas.

Quatro casos controlados e dois trials sustentam um diagnóstico descritivo limitado. Critérios dentro da mesma resposta não são observações independentes, e os trials não compartilham aleatoriedade controlada. Nada nesta admissão estabelece superioridade populacional, não inferioridade geral ou prontidão para produção. A decisão posterior deve exigir todos os critérios críticos em ambos os trials, resultado global não pior e pelo menos 20% de redução de tokens completos dentro do mesmo contrato; falha do Native não resgata um Lean que falha. Resultados desconhecidos ou um stop permanecem assim, sem repetição do holdout.

A integração final é outro candidato. Ela deve preservar o build histórico e os resultados deste estudo, manter os redutores Kafka experimentais fora da ativação automática padrão e passar pela revisão/CI do seu próprio head. Esta admissão não autoriza inferir uma promoção a partir de preservação ou de um possível sucesso condicionado ao contrato explícito.

## Conclusão da revisão

Os patches metodológicos concretos satisfazem as lacunas prospectivas visíveis; os vínculos de fonte, runtime, corpus, tarefa, qualificação e bundle foram revalidados sobre bytes reais. Não há solicitação de correção pendente nesta revisão. O receipt independente correspondente é emitido com `decision:approved` e os bindings exatos de `review-input.json`. O operador pode avançar à construção e publicação do admission/freeze sob os gates já previstos, preservando a possibilidade de um resultado desfavorável ou inconclusivo.
