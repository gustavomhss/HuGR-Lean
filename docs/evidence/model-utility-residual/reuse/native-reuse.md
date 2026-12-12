# Reuso de evidências existentes: rotas especiais e nativas

**Fonte atual:** fc5f8ef87497d207f5458a29c9f3e93afc1b9744. **Runtime de referência:** 82e8ebe9b763cfa26883ec0556d19e00593c1dd2. Leitura em 12 de dezembro de 2026.

**Resultado:** existe evidência anterior substancial de preservação, redução, pacote instalado e consumo por modelos reais. Docker, Pod JSON, GraphQL e GH/OpenHands já têm observações com modelos; esses resultados podem ser usados com os limites de cada apresentação e instalação. Deployment, ReplicaSet e Node já encerraram a sua qualificação finita de produto. Esta leitura não identificou um motivo para reabrir publicação, higiene ou uma campanha geral.

Foram lidos arquivos em commits fixos, metadados/discussão de PRs e identidades de blobs Git. **Zero testes, execuções nativas, modelos ou CI novos.** As verificações de ZIPs e pacotes citadas são as auditorias históricas registradas; os arquivos não foram baixados nem executados novamente nesta leitura. O detalhe estruturado está em [native-reuse.json](./native-reuse.json).

## Como ler o inventário

Há quatro tipos diferentes de evidência:

- **Preservação e redução:** o resultado fica menor, mantém os campos ou diagnósticos declarados e preserva/restitui o original.
- **Entrega instalada:** o pacote normal e a chamada nativa realmente produziram o resultado, com status, streams, sinais e recuperação exercitados.
- **Replay com modelo:** requisições reais usam a apresentação capturada; isso testa compreensão ou tarefa, sem provar por si uma sessão nativa do agente.
- **Sessão nativa com modelo:** a ferramenta normal do agente entregou os bytes, e uma resposta posterior do modelo demonstrou consumo. Uma observação dessas ainda não é uma taxa geral de confiabilidade.

A tabela é um inventário de **evidências anteriores ou paralelas à campanha #248**, não um denominador global. GH terminal e GH captura genérica compartilham apresentação; o piloto TAP não é uma rota entregue; os dois Bun pipes são complementos solicitados durante a leitura. A contagem de 13 registros do JSON não deve ser usada para calcular “90% dos perfis”.

## Mapa de resultados reaproveitáveis

| Rota | Evidência já existente | O que pode ser reaproveitado | Limite relevante |
| --- | --- | --- | --- |
| Docker ps / ps -a / --all | Corpus nativo, preservação, pacote instalado e **sessão real OpenCode + big-pickle**. Chamada ativa: 668 → 474 bytes; resposta posterior reproduz os três IDs aleatórios na ordem. [#189](https://github.com/gustavomhss/HuGR-Lean/pull/189) | Os três arquivos inspecionados de perfil/CLI/contexto são idênticos à fonte qualificada. Há consumo nativo por modelo, além de redução de espaços. | Observação delimitada, sem A/B amplo, custo total de tarefa ou suporte a descritores mesclados do OpenCode 2.4.5. |
| Turbo | Replay público de 1.996.476 → 1.192.511 bytes, **40,27%**; todas as 522 linhas com sinais de warning preservadas. Índice reduz a posição mediana do primeiro exemplo de 9.301 para 49. [Relatório](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/benchmark/turbo-warnings.md) | Preservação de diagnóstico, redução de inventários e localização de warnings. Os três perfis são idênticos a #190. | A prova nativa menor usou OpenCode com endpoint **local determinístico**, sem inferência externa. O caso grande é replay. |
| curl HTTP JSON | Oito comparações de payload, seis originais e dois holdouts; seis originais: 67.281 → 16.381 tokens locais, **75,65%**. Reconstrução lexical e pipes/arquivos nativos preservados. [#191](https://github.com/gustavomhss/HuGR-Lean/pull/191) | Medição histórica e preservação lexical/processual. O algoritmo mantém a apresentação dos casos não colidentes. | Os pares históricos original/view não foram localizados no índice entregue. A main acrescentou recusa de colisão literal @N. Não afirmar replay exato atual desses oito payloads nem economia de sessão/modelo. |
| Pod JSON v2 | **10/10 respostas reduzidas, 10/10 nativas e 10/10 abstenções Warning-only corretas**, com Nemotron. Matriz instalada Bash/Zsh × kubectl 1.32.2/1.37.0 também concluída. [R2](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/benchmark/kubectl-pods-json-v2-k3-r2-results-2026-12-07.md) · [#195](https://github.com/gustavomhss/HuGR-Lean/pull/195) | Utilidade pareada do conteúdo congelado, recuperação e entrega instalada. Os 12 arquivos inspecionados continuam idênticos ao candidato integrado. | Modelo e entrega OpenCode são provas separadas: o transporte OpenCode usou endpoint local. O K3 de latência continua **NOT_PASSED**. |
| GraphQL | **8/8 tarefas corretas em ambos os braços**, 16 chamadas Muse; total real de tarefa 80.343 → 23.837 tokens, **70,330956%**. Equivalência da projeção e integração no pacote normal registradas. [Proveniência](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/GRAPHQL-PROVENANCE.md) | Utilidade de oito tarefas sintéticas da apresentação preservada, ligada ao produto por paridade de corpos/fixtures e prova instalada posterior. Os 12 arquivos atuais são idênticos ao candidato integrado. | A campanha antiga usou instalação com overlays; a integração posterior fecha esse recorte de instalação, sem se tornar nova campanha de modelo. |
| GH terminal / OpenHands | Uma chamada terminal normal e resposta posterior estrita; 5.079.389 → 8.703 bytes; os seis membros da matriz, comandos e recibo/digest reproduzidos. [Observação final](https://github.com/gustavomhss/HuGR-Lean/pull/217#issuecomment-7500611341) | Consumo real do compacto por modelo e preservação da apresentação, posteriormente admitidos por equivalência do pacote/verificador histórico. | OpenCode provou **native-only**; Codex falhou naquela rodada e o não-TTY comum continua passthrough. Não declarar sessão nova no pacote atual. |
| GH captura genérica | 49 cenários instalados; jq real, uma execução, recuperação exata. 5.079.086 → 8.629 bytes; tokens locais finais 2.034.193 → 3.291/3.290, **99,84%**. [#233](https://github.com/gustavomhss/HuGR-Lean/pull/233) | Redução, trechos-fonte, ativação, armazenamento e limites processuais da rota genérica. O renderizador é o mesmo da apresentação GH. | A compreensão histórica do view não prova uma sessão de modelo por essa rota específica. Topologia de sockets não é autorização semântica. |
| Deployment | Dois cohorts instalados: **78,15% e 78,57%** menos bytes, incluindo recibo; status original completo; 186 contratos + um controle de descritores. [#257](https://github.com/gustavomhss/HuGR-Lean/pull/257) | Qualificação finita de produto e replay instalado do corpus real arquivado. Os dois arquivos de perfil/CLI são idênticos à fonte qualificada. | **Unreleased**, ausente do npm v0.9.0. Nenhum resultado de codec/modelo de #240 é herdado. |
| ReplicaSet | Dois cohorts: **82,04% e 82,58%** menos bytes; owners/status literais; 199 contratos + um controle de descritores; oito recalls exatos. [#258](https://github.com/gustavomhss/HuGR-Lean/pull/258) | Preservação de associação e diagnóstico, recuperação e entrega instalada já concluídas. | **Unreleased**. São bytes de replay instalado, sem novo cluster nem estudo de modelo. |
| Node | Três Nodes: 24.867 → 16.925 bytes, **31,94%**. Labels/spec, 21 valores de status sem imagens e diagnósticos preservados. Último pacote: 62 chamadas, 124 streams, 11 recalls exatos. [#259](https://github.com/gustavomhss/HuGR-Lean/pull/259) | Qualificação atual conjunta das três rotas de recursos. Fonte da main continua igual ao runtime qualificado. | **Unreleased**. A meta 70–90% não era piso universal; a preservação de status explica a redução menor. |
| TAP research #253 | Piloto técnico completo: oito execuções reais de Node sobre cargas geradas, dez controles. Mixed: 121.049 → 2.928 bytes, **97,58%**, três falhas intactas. [Piloto](https://github.com/gustavomhss/HuGR-Lean/blob/8667a9bdc38fba57ec6f0bbbbac19d8c5193fc45/docs/benchmark/NOISE-EDITOR-TAP-PILOT.md) | Evidência histórica de viabilidade e preservação, mantendo a tentativa inicial falha. | Não é a apresentação promovida e não teve modelos. **Não transferir o percentual para TAP atual** nem transformar a sugestão de estudo futuro em obrigação da musember4. |
| Bun pipes install | Qualificação instalada #175 com Bun 1.3.14/1.4.5; só linhas vazias estruturais são removidas, mantendo campos e stderr. [#175](https://github.com/gustavomhss/HuGR-Lean/pull/175) | Preservação de dados e entrega nativa já exercitadas; validação completa compartilhada com terminal. | A/B de modelo específico dessa variante de pipes **não localizado**. PTY e pipes não são byte-idênticos. |
| Bun pipes build | Mesma qualificação instalada; somente espaços de alinhamento/linhas vazias são removidos; arquivos gerados e campos preservados. [Corpus](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/fixtures/bun-session/SOURCES.md) | Campos dinâmicos e artefatos de build preservados, com testes nativos e controles de falha já existentes. | A/B de modelo específico **não localizado**; o braço terminal não pode ser contado como A/B literal de pipes. |

## Ligação estática à fonte atual

Entre 82e8ebe9 e fc5f8ef, as alterações de src são quatro documentos de módulo; há ainda a alteração documental de tests/documentation-current.test.ts. Não houve alteração de runtime, scripts, workflows ou dependências no escopo inspecionado. A higiene não criou um novo comportamento que exija reexecutar esses estudos.

As comparações abaixo leem identidades Git; **não executam o produto**.

| Grupo | Fonte histórica usada | Arquivos idênticos | Observação |
| --- | --- | ---: | --- |
| Docker | df7382864222cf09604b50511c9700d74f389965 | 3/3 | Perfil, CLI e contexto Docker. |
| Turbo | b00ac0eeca21c3abc3b535e4b5ddcc32f43adc9f | 3/3 | Perfil, preâmbulo e warnings. |
| HTTP JSON | 39eee518d18a17a0d25833d79fac64482fb2058f | 2/3 no conjunto inicial | CLI envolve o seletor GraphQL; inspeção adicional de json-references mostra somente a nova recusa de colisões @N. |
| Pod JSON | c22a8a5e069d823ee47fdcfbc66530f8d3a5a09b | 12/12 | Parser, perfis, codecs e recuperação inspecionados. O recibo de integração registra também o congelamento histórico de 17 blobs. |
| GH foreground | adbecc3223dd37e6a0d61d11bacf6dfe7e661bbb | 6/8 | Um arquivo altera comentário; o CLI adiciona seletores de captura genérica. O corpo anterior de renderização/recuperação fica preservado. |
| GH genérico | 1b7fbb0e83cbdc049e5fc37c3d40f2113582809d | 7/8 | O CLI passa a delegar a admissão ao helper compartilhado; os renderizadores não mudam. |
| GraphQL | e27719dc352e56bd78217698eecbbbf113b13c65 | 12/12 | Corpo portado e CLI ordinário iguais à última prova instalada. |
| Deployment | 4ab7642b92da63ed80a8832e1793e8ca08109cbb | 2/2 | Perfil e CLI iguais. |
| ReplicaSet | 1a3c15ec66b04774b4977419f0efb4ff71719478 | 2/2 | Perfil e CLI iguais. |
| Node | 0e6172af4e0716c121b63a7ed9dc6c0bd7432524 | 2/2 | Perfil e CLI iguais; merge 82e8 preservou a árvore qualificada. |

A igualdade desses arquivos permite reconhecer a mesma apresentação no recorte descrito. Ela **não identifica o pacote inteiro atual com todos os pacotes antigos**, nem substitui uma observação nativa quando a afirmação pretendida é sobre um host específico.

## Recibos de modelo e instalação que merecem destaque

### Docker: já havia uma sessão de verdade

No [run 47470151847](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47470151847), OpenCode 1.18.17 chamou Docker 29.4.2 normalmente, com modelo público opencode/big-pickle. A sequência off/on/off preserva a chamada original e uma execução por observação. Na chamada ativa, o mesmo processo produziu 668 bytes, o tool recebeu os 474 bytes compactados completos e a resposta seguinte reproduziu três IDs não presentes no prompt. O [artefato 15911845218](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47470151847/artifacts/15911845218) tem SHA-256 histórico 1e3a1202f3ce16ce97f5ace30ca4248c9cb2f730ea8177ab08e997b013d5ebed.

Isso é mais forte que um exemplo de texto ou mock, mas continua sendo uma observação delimitada de consumo e ordem de campos. As medições de 26,27–29,30% do corpus e a prova instalada da mesma PR são dados diferentes; não precisam coincidir com o tamanho da sessão.

### Pod JSON: modelo pareado e transporte foram verificados separadamente

A [campanha R2, run 47842958783](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783), usou nvidia/nemotron-3-ultra-550b-a55b:free, Nvidia, com 30 respostas reais. O [artefato 16071390979](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783/artifacts/16071390979) conserva requisições, respostas e recibos, SHA-256 histórico 27b2227f355393dfc68a41526e6def15ee2da9744b27d3f0b8adfce827bc1260.

As respostas corretas e a redução de 67,12–76,33% foram aceitas pelo usuário, condicionadas à assertividade. O gate de latência continua negativo: cart 6,09% mais lento, dispatch 22,91% mais rápido. A [decisão registrada](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/benchmark/kubectl-pods-native-acceptance-2026-12-07.json) não converte isso em speedup.

Depois, [47898120360](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898120360) qualificou quatro combinações Bash/Zsh × kubectl. Cada uma teve 32 controles offline, 27 casos terminal replay e 11 casos com cliente real. Os quatro casos reais OpenCode/Bash verificaram o payload da ferramenta por oito requisições locais determinísticas. Não houve um segundo estudo externo de modelo nessa matriz.

### GraphQL: a ponte até o produto está documentada

O [run 48918982302](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48918982302) tem oito pares e 16 respostas de meta/muse-ember-1.1:free pelo provedor Meta. A economia de 70,330956% usa **todo o consumo de tarefa informado pelo provedor**. O compacto gastou 866 tokens adicionais de completion e economizou 57.372 tokens de prompt, resultando em 56.506 tokens líquidos economizados. Não houve recall ou reparo solicitado pelo modelo.

O [registro de proveniência](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/GRAPHQL-PROVENANCE.md) e o [registro de equivalência](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/docs/GRAPHQL-PROJECTION-EQUIVALENCE.json) ligam os nove corpos de projeção anteriores ao port TypeScript, com 38 fontes arquivadas, 24 views aceitos iguais e 14 recusas. O [run instalado 48998009117](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48998009117) então qualificou o pacote ordinário: 214 checks, 38 casos instalados, 13 requisições curl HTTPS locais e três recalls exatos.

O antigo resultado ainda diz PRODUCTION_HOLD e lista objetivos posteriores porque descreve aquela data. A integração #254/#255 e a publicação subsequente já encerraram essa etapa. Não reaproveitar o parágrafo histórico de “remaining work” como pendência atual.

### GH: a última admissão e sua correção importam

A sessão OpenHands foi positiva no [run 47952779343](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47952779343), enquanto Codex falhou e OpenCode passou somente no limite nativo. A [admissão 47987616395](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47987616395) revalidou seis arquivos imutáveis de evidência. A [equivalência final 47989116173](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47989116173) e a [conjunção 47991108887](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47991108887) levaram ao merge de uma árvore igual à qualificada.

A discussão inclui uma **correção posterior do próprio recibo de admissão**: o artefato 16134837959 tem 155.677 bytes e SHA-256 25b8be98a9889c9409c00502d329dc837a4ce9b9ac857a239581aa8791f8df48. O [comentário final](https://github.com/gustavomhss/HuGR-Lean/pull/217#issuecomment-7506841087) substitui o tamanho/digest errado de um comentário anterior, sem mudar os seis arquivos de entrada nem reclassificar o fracasso Codex.

Para a rota genérica de #233, o resultado correto é redução e preservação nativas com o mesmo renderizador. O resultado OpenHands ajuda a avaliar a compreensão dessa apresentação; não se transforma em evidência de uma sessão específica pela nova seleção de captura.

## Bun pipes: distinção finita, sem inventar campanha

A [PR #175](https://github.com/gustavomhss/HuGR-Lean/pull/175), head e211b001a4df31050c251fa04e0abcaa999d59c3, passou [CI 47206361402](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47206361402). Ubuntu executou as suítes nativas instaladas de terminal e pipes separados com Bun 1.3.14 e 1.4.5; a PR também registra Bash instalado em macOS. O smoke compara install/cached/build/test na mesma sessão com controle nativo, erros reais, logs inesperados, on/off e arquivos de instalação/build.

A leitura dos [dois emissores](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-terminal.ts) confirma que terminal valida a forma limpa usando filterBunSession. O [perfil de pipes](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/src/profiles/bun-session.ts) mantém todos os campos dinâmicos: install remove linhas vazias estruturais; build remove apenas alinhamento e linhas vazias. O [corpus nativo](https://github.com/gustavomhss/HuGR-Lean/blob/fc5f8ef87497d207f5458a29c9f3e93afc1b9744/fixtures/bun-session/captures.json) conserva os goldens e seus valores.

Isso permite reaproveitar a prova de gramática e preservação. Não permite declarar igualdade byte a byte entre a saída PTY e a de pipes: CRLF, ANSI, frames transitórios de lockfile e separação de stderr são diferentes. Nesta leitura delimitada, **não foi localizado A/B antigo de modelo para pipes-install ou pipes-build**. Isso é uma categoria de evidência não encontrada, não um defeito observado nem autorização automática para novos modelos.

## Exclusões e fechamento

- **#237/#246:** resultados de representações estruturais/híbridas não integradas de Docker/Turbo não descrevem o runtime atual.
- **#240:** reaproveitar os bytes originais do corpus e o conhecimento de parser é legítimo; suas medições de codec, timing e modelos não são resultados das três apresentações legíveis atuais.
- **#253:** o piloto técnico passou em [48923568122](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923568122); não houve modelo. A primeira tentativa [48923190755](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923190755) continua falha, com causa do exit 99 não estabelecida. A integração TAP atual tem seus próprios recibos de #252/#255.
- **GH hooks e heurísticas rejeitados; GraphQL batch/raw3/proof-reuse/cache:** nenhum desses experimentos é contado como suporte ou utilidade da main.

O próximo uso deste levantamento é consolidá-lo com os casos de #248/#250/#251/#252 já auditados, preservando os tipos de evidência. O inventário identifica o que já foi demonstrado e as poucas distinções que precisam ser descritas com precisão; não solicita novo CI, teste, captura, publicação ou modelo.
