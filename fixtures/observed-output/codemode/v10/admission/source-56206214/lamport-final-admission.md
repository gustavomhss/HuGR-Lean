# Protocolo 10 — parecer técnico final de admissão

Revisor independente: `/root/leslie_lamport_continuation_review` (Leslie Lamport). Data: 2026-12-06. Os horários de recibos mencionados abaixo são UTC.

## Decisão

**GO para a única nova campanha de Protocolo 10, após a publicação do pacote de admissão e dos dois pareceres independentes, antes da primeira requisição. Nenhum bloqueador técnico material permanece na evidência examinada.**

Este GO vincula a fonte `56206214777f3d8717a2cee124390b0710a74901`, o manifest `c0fb5f037d0d0e405e73b96dd118017715baf9be17ca2444ddf849396592c210` e os pins `faaf36bf57eae87c420e1db36096525d1108ed0c02a57db7ef774635fbda4683`. Abrange as 32 submissões planejadas em 24 workflows, sujeitas aos hard stops congelados. Não autoriza retomar o Protocolo 9, fazer retries do operador, reparar respostas, mudar corpus/gates após respostas, promover o produto ou realizar merge/release.

A publicação é a condição pendente de ativação. O diretório `/tmp/l99-codemode-v10-run-20261206-source5` permanecia ausente imediatamente antes de selar este parecer. Não li o parecer final de House. Minha atividade foi somente leitura de fonte/evidência e comparação de bytes/inventários; não executei testes, probes, instalações, chamadas de modelo ou acesso a credenciais.

## Identidades e cadeia de evidência

| Objeto | Identidade verificada |
|---|---|
| Fonte qualificada | `56206214777f3d8717a2cee124390b0710a74901` |
| Árvore de produção `src` | `78ee9ba04ac329c27ca20937eb1373f949d84be1` |
| CI | Run `47695735797`, tentativa 1, evento `push`, `completed/success` |
| ZIP da CI | `3ef2947ff2b21ee4b1fd34bb5095f8b39d5543ba1b72c866db887fb4e2c77769` — 349.847 bytes |
| Índice dos 290 arquivos da CI | `7bc2f82611072a8d91c592a64896d813dede2fa04cf10aff49f96a21767c359e` |
| Qualificação oficial congelada | `8589508ddf089bc71542817e50e27fb97d7eb1ae9bad46989fc9b91bb9769adb` |
| Qualificação nativa congelada | `b4326a1b24bd029e8510988d464e288db35fd4f2d42bb5e80477d1b61016aa81` |
| Protocolo congelado | `ac5875e1a247fe18ed013aca0d46632141b72ce0bb033015f5f1df0c8bec8cc6` |
| Bundle | `/tmp/l99-codemode-v10-prepared-20261206-source5` — 186 arquivos indexados |

Li os metadados retidos de run, job e artifact em `/tmp/l99-codemode-v10-ci-56206214`. O artifact `16006898512` declara o mesmo digest do ZIP. Comparei todos os 290 membros não diretórios do ZIP com a extração e com os tamanhos/digests do índice: nenhuma divergência. O head, workflow SHA, source tree, run ID e tentativa do `identity.json` correspondem aos metadados da CI e à qualificação congelada.

O `qualification.json` contém exatamente os objetos retidos de CI, artifact, identidade e relatório oficial. O `native-lifecycle-qualification.json` preserva integralmente o relatório nativo bruto e acrescenta somente os vínculos ao artifact e ao índice. Seus quatro relatórios de caso e recibos externos coincidem com os arquivos brutos correspondentes.

Os logs registram 64 testes focados aprovados, zero falhas/skips, mais sete testes Python aprovados; typecheck, structure e build concluíram no job bem-sucedido. Não repeti esses testes.

## Quatro controles nativos brutos

Examinei os reports, processos do CLI/export/backend, donos externos, lifecycle, status de SSE/telemetria, corpos das requisições, spans SDK, preparação das dependências e o ledger do controle forçado.

| Controle | Observação | Geração | Uso SDK conhecido | Total primário do caso | Backend |
|---|---|---|---:|---:|---|
| `normal-a` | Completa | Válida | 49 | 49 | SIGTERM, sem força; recibo 43 ms após solicitação |
| `normal-b` | Completa | Válida | 49 | 49 | SIGTERM, sem força; recibo 48 ms após solicitação |
| `malformed` | Completa | Inválida, como previsto | 49 | 49 | SIGTERM, sem força; recibo 46 ms após solicitação |
| `forced` | Incompleta, como exigido | O texto tem envelope válido; não qualifica o workflow | 49 | `null` | SIGKILL após 5.002 ms de graça |

Cada caso tem exatamente um span `ai.streamText.doStream`, com input 42 e output 7. O span pai `ai.streamText` e os detalhes de cache/raciocínio não foram somados novamente. O subtotal conhecido dos quatro controles é 196. O controle forçado conserva o attempt conhecido, mas não recebe um total primário qualificado.

Os quatro SSE terminam por `AbortError` esperado, com frame completo, zero reconnects e zero erros. As esperas registradas são 3, 3, 6 e 3 ms. Os receivers fecham sem drain forçado; a telemetria tem `errors: []` e `accessBlocks: []`.

Todos os CLI/export terminam com exit 0, sem force/timeout/truncation. Conferi as identidades internas entre PID, PPID, PGID e supervisor, seus estados de saída e os recibos de cleanup. Os quatro supervisores externos terminam normalmente, com `killedPids: []`, `remainingChildren: []` e cleanup completo. No controle forçado, somente o backend deliberadamente parado recebe SIGKILL; seu próprio recibo registra morte e reaping, sem grupo ou filhos restantes.

A injeção forçada é `SIGSTOP` no PID 4995, depois da barreira completa, com identidade rechecada e estado `T`; o recibo declara `productionObserverFaultHook: false`. O ledger real do orquestrador conserva uma invocação e um guard de dependências, marca a próxima fase `attempted: false` e deixa os totais e reduções da matriz incompleta em `null`. Portanto, reaping bem-sucedido não converte término forçado em observação qualificada.

Os quatro corpos sintéticos contêm o mesmo user prompt efetivamente congelado para a geração inicial, byte-exato, incluindo o envelope explícito. Também conferi modelo free, `provider.only: ["nvidia"]`, fallback desabilitado, preço máximo zero, reasoning desabilitado, temperature 0, max_tokens 4096 e ausência de tools/models/route adicionais. A resposta desses controles é da fixture local; eles não medem utilidade do modelo nem representam chamadas reais ao provedor.

## Instalação comum e origem local

A instalação da CI e a instalação local r2 são distintas e ambas estão documentadas. A primeira é incorporada à qualificação canônica; a segunda está congelada no bundle para o caminho que será executado.

| Objeto | SHA-256 |
|---|---|
| Recibo da instalação CI | `f9f953b394cdca06ca753fe35b9b1a6611ccae6957bcfb2c8cec8f1348e4d839` |
| Recibo real local r2 | `5431c5fc0a883e3fab7884e20bbf0c94b99f482fc81b94a379f5f42b0334be3f` |
| Revalidação local congelada | `2c49b982392661e1d1240bb21cd1dd63b716822a2adb080cd72d1b73e206ebdf` |
| Arquivo oficial Node/npm | `4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb` |
| Node 24.22.3 | `a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01` |
| Implementação completa npm 11.19.1 | `de5b2ac2203960d9aec33385c5b10a8589128b0685709713a9067c9f9fb0e596` |
| Árvore real de dependências nativas | `dcfee6d3907ff6ca8737997b0b11fddbe4fec498b86bdafe86f74eed668882db` |

Ambas as instalações registram uma tentativa, zero modelRequests, exit 0, nenhum sinal/força/timeout e nenhum descendente restante. O tempo do dono foi aproximadamente 1,12 s na CI e 9,35 s local, dentro do limite de 120 s. Os artefatos stdout/stderr/descendants correspondem aos seus digests nos recibos. A cadeia início → validação npm → início/fim do processo → validação da árvore → término do report é ordenada em ambos.

Os três hashes de fonte das instalações — installer, supervisor e dependency helper — coincidem com os pins. Os specs e as identidades completas de Node/npm/dependências também coincidem. Conferi a origem local `/tmp/l99-native-dependency-installer-source-20261206-r2` e recalculei seus inventários físicos: dependências com 3.649 arquivos, 270 diretórios, sete links confinados e 55.634.166 bytes; npm com 1.926 arquivos, 454 diretórios, zero links e 12.205.960 bytes. Ambos os digests correspondem ao spec.

O bundle contém os bytes exatos do recibo local real e a revalidação posterior. A nova execução exige o mesmo diretório e inspeciona outra vez a árvore. Preparação e recheck precedem o setup e cada entrada no observer. Os quatro controles canônicos também registram preparação e recheck anteriores ao backend. O procedimento não admite diretórios vazios, locks usados como marcadores ou ausência momentânea de sockets/handlers como prova de conclusão.

## Bundle, runtime e preservação

Comparei todos os 186 arquivos indexados do bundle: tamanhos, digests, ausência de extras e selos de manifest/pins coincidem. Os 22 arquivos de harness coincidem entre bundle, pins, worktree e o commit qualificado. Os 97 arquivos do build coincidem com a qualificação, a cópia local e o bundle.

As 12 capturas originais, o oracle, a rubrica e o oráculo de reconstrução correspondem byte a byte ao parent fechado do Protocolo 9. Comparei os quatro casos e os 16 prompts native/Lean com a preparação anterior: permanecem idênticos. As mudanças de geração e dos templates finais são as declaradas no novo protocolo; o envelope explícito e a clarificação uniforme estão congelados. Li o relatório de preservação `898c34767b37d5b418ad99081ee7641932dc3beffcdbbaa163ecfa695056ee67`, em conjunto com essas comparações independentes.

A matriz contém oito workflows por condição, quatro casos e duas tentativas planejadas por caso/condição; são 24 finais e oito gerações. A ordem segue a tabela publicada, com inversão das condições na segunda rodada. Não há slots preenchidos com respostas anteriores.

O runtime oficial permanece qualificado pelos 19 controles: quatro round trips completos, nove negativos de leitura/runtime, cinco controles de entrega e uma prova de preempção externa. O relatório preserva os 19 outcomes aprovados e seus recibos brutos. A prova de preempção registra término externo do worker/browser destacado e ausência de filhos restantes; ela é um controle negativo, não uma execução normal do modelo. Os quatro retornos de identidade preservam o texto completo da captura.

Verifiquei também os executáveis locais indicados no plano de execução por leitura dos bytes: Node coincide com o pin acima; OpenCode coincide com `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`; Chromium coincide com `e11fc9ce65c96313476f7ee9844b6fb6a9220fb048693cfe9eee00acf4170a9f`.

## Guards e limites da conclusão

Os guards previamente revisados permanecem byte-exatos:

| Fonte | SHA-256 |
|---|---|
| Planner | `c693488c833040bd387216957688513e3668b1c49be697dec41386814f4ab0d4` |
| Driver | `47aa7512738def3fd0fa0936612408497efdd91ff7d1c93b53f7a23b37ca85fe` |
| Dependency helper | `ebf08ebbdd3e05c5b2ad7b6451e5da81e3b3fd0217e6cc0638e629ce14ef300b` |
| Installer | `d8f7519465abcd2c069a79f4f7dd13ac7c94cae95116890cae7a7d8f484f7eb5` |
| Observer lifecycle | `c36f817d1c04c23910529f79743aed1ac98ef41da004f0cc918f75d6e42b2087` |

A checagem integral do npm ocorre antes do spawn. Os vínculos da instalação exigem spec, árvore, diretório, cronologia e os três hashes de fonte. `beforeSubmission` ocorre antes de `entered = true`; uma recusa de preparação não vira uma submissão desconhecida. Identidades de runtime, arquivos e bundle são verificadas antes das chamadas correspondentes.

Continuam congelados: 300 s por workflow; geração de até 120 s; reserva de cleanup de 10 s dentro dos limites; backend 5 s; outros filhos 1,5 s; SSE/OTLP 1 s; runtime oficial supervisionado de até 45 s; intervalo mínimo de 10 s; output 4.096 tokens; nenhuma disponibilidade extra, reparo ou retry do operador. Falhas ordinárias de programa preservam sua saída/erro e seguem ao final fixo quando a observação é qualificada. Falha de identidade, observação, contabilização, acesso, infraestrutura ou cleanup interrompe a matriz; tentativas/custos conhecidos são retidos e slots não tentados permanecem desconhecidos.

Este parecer qualifica a execução do método congelado. Não demonstra que o backend nunca poderá falhar no provedor real, identifica a causa histórica do Protocolo 9, mede economia do modelo ou estabelece generalização para holdout/produção. O estudo continua sendo diagnóstico em quatro casos já conhecidos. Os blocos anteriores, inclusive os de identidade e preparação, mantêm seus vereditos e bytes históricos.

O plano de execução `0be8f990a27c016cb089a7c569bc40c53b9878b503272b399ad89710d82e3c82` fixa a saída nova, a origem local, os executáveis e os selos acima, com zero retries do operador e nenhuma retomada. A execução só pode começar após a publicação deste pacote e dos pareceres. Os julgamentos semânticos futuros devem ser selados independentemente antes de comparação; ainda não existem respostas P10 para graduar nesta admissão.
