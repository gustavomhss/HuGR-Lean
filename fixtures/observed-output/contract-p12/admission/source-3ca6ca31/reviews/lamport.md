# P12 — revisão final independente de método, lente de invariantes e proveniência

**Decisão: aprovada.** Esta é uma aprovação nova da campanha `P12-20261206-contract-replication-1`, com protocolo de campanha 12 e motor de método 11, para o diretório reservado `/tmp/louis100-p12-execution-20261206`. Não reutilizo a aprovação de P11. Atuo como revisor de IA independente sob a designação “Lamport”, usando a lente de invariantes e proveniência; não sou Leslie Lamport.

A aprovação cobre os bytes concretos do pacote, a autorização, os invariantes do estudo e o launcher examinados nesta revisão. A construção da nova admissão com os dois recibos reais, a publicação do freeze e do plano resolvido, e a execução de `launch.py --check` contra esse HEAD publicado continuam sendo passos obrigatórios já definidos pelo protocolo, anteriores à execução. A aprovação não declara que esses passos posteriores já ocorreram e não afirma qualquer sucesso semântico do estudo.

## Vínculos desta decisão

| Objeto | Identidade verificada |
|---|---|
| Fonte qualificada do método | `3ca6ca31fd295cd8d313da84e31062392cf8b7be` |
| Plano da campanha | `65ac27d0d829a4ef36dc52c79a5ef6e8556455cfa2e712fd4a0809f6639d1353` |
| Autorização literal | `fba6f2c00280318fa612e0b7eb322c5b60b23a0e3ac17da3c24c5416b1296a30` |
| Protocolo P12 | `b308c724d71b9a98393bf94f3cc8d3c7655de24278f013eb9cb8ed4c167c69b2` |
| Launcher | `ae5451a8dc47413872cd2c05bc55468c1d0101558fa22cb35efed701c3221b45` |
| Entrada concreta da revisão | `42a4ce99a8b72628126484b02c2cb04bd50823d51a65cb3a769c1dcabf39f198` |
| Manifesto | `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5` |
| Pins | `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9` |
| Qualificação | `343826f43f4b11fe08b83baa3cada2862cb66b30658840df1e8c5f1905ee6d5e` |
| ZIP da CI | `35ce1672392fb76dbac0248ec8dfff2e06433aa99c18280e191f6c83982e9300` |
| ZIP preparado | `ba140c67fcf76f3111b9f8bbf45c63a6ea19166d6a964188b2df77273ff86862` |
| Ledger imutável de P11 | `68fb4af0273e0d4336a35392e7e2f2a3db1f0b806106750ebfea6f30b07f21f2` |

As comparações finais estão em `louis100-p12-lamport-validation-final.json`, SHA-256 `315e2f05925ba176cdc5f877a27b9e54b3addfe91661d5bd7420c49441cff613`. O script determinístico correspondente acompanha a revisão. O recibo JSON liga também a revisão de tarefas, a CI, os descritores dos arquivos, o novo launcher, os diretórios, a proposta de comando, esta explicação e os testes.

## Consentimento e separação das campanhas

O recibo de autorização retém a pergunta sobre uma nova rodada separada de 32 testes, o envio das perguntas, contratos e saídas dos quatro benchmarks Kafka controlados da PR #201, os destinos OpenRouter/NVIDIA, o modelo Nemotron 3 Ultra na rota gratuita sem fallback e a credencial temporária já fornecida. Retém a resposta “Autorizar a nova rodada de 32 testes”. Sua origem é a pergunta e resposta da conversa encaminhadas pelo agente principal; o horário da mensagem do usuário não foi fornecido e continua `null`. O horário de criação do recibo não foi apresentado como horário da autorização.

O novo protocolo explicita o contexto neutro que o host qualificado acrescenta — modelo, diretório de trabalho, plataforma e data. Esse wrapper é o mesmo comportamento nativo já qualificado e permanece sujeito à verificação de entrega e contabilização. Não houve alteração do payload ou do método para acomodar uma resposta desejada.

P11 permanece fechado como STOP. Seu ledger conserva uma submissão conhecida ao host, 31 posições não iniciadas e nenhuma resposta final recuperada. Contagem de chamadas SDK, requisições HTTP ao provedor, tokens e custo monetário continuam desconhecidos; não são tratados como zero nem incorporados aos totais de P12. Revalidei os hashes de decisão, ledger e contabilização publicados e os 29 arquivos originais inventariados pela auditoria de interrupção. P12 usa novos diretórios, nova admissão, novos recibos e um orçamento completo separado. A autorização nova não autoriza retomar P11, substituir slots, repetir uma rejeição ou contornar uma decisão atual da plataforma.

Fontes locais: `planning/authorization.json`, `planning/campaign.json`, protocolo P12, arquivos de encerramento P11 ligados pelo plano e inventário da auditoria de interrupção. O verificador final registra essas comparações.

## Identidade da fonte, pacote e proveniência do corpus

Revalidei os 70 hashes de fonte atuais contra os pins e contra os blobs do commit qualificado. O motor mantém exatamente a fonte `3ca6ca31`; a entrega integrada, com experimentos Kafka inativos, não é usada para regenerar a representação histórica.

O pacote contém 248 ativos congelados, além do manifesto, sidecar e relatório. Seus 97 arquivos JavaScript históricos coincidem com a qualificação. A validação recalculou as representações pela implementação histórica, verificou o oracle de preservação, a reconstrução byte a byte, os prompts, as configurações, as perguntas revisadas, a matriz e o inventário completo. As identidades de sistemas, corpus e revisão de tarefas permanecem ligadas aos pins.

Verifiquei os ZIPs reais, índices e diretórios extraídos: 386 membros de CI e 251 membros do pacote preparado. Os registros retidos da CI identificam run `47709155193`, tentativa 1, evento push, Linux e sucesso no commit exato. Reanalisei os quatro controles nativos retidos a partir dos registros brutos: current normal, explicit normal, explicit malformado e current com parada forçada. Eles são controles sintéticos locais históricos, não requisições da campanha P12 e não observações de utilidade.

A proveniência do corpus continua sendo a captura do produtor fixado sobre dados de seed controlados em dois clusters descartáveis de CI. Os contratos foram congelados antes das capturas; a revisão prospectiva comum tornou requisitos de tipos e atomicidade visíveis. Os hashes da captura, produtor, oracle e fatos esperados continuam no pacote. Não há novo corpus nesta replicação.

A limitação das pistas semânticas está explícita: há conselho textual dentro dos dados, com repetição literal diferente após compactação. Este estudo mede quatro casos já inspecionados sob essa condição; não estabelece desempenho geral em produção, confiabilidade sem pistas ou superioridade populacional. Nenhuma resposta nova foi usada nesta revisão ou para ajustar a campanha.

Fontes: `prepared/`, `pins.json`, `manifest.json`, `qualification.json`, `ci-proof.zip`, `ci-index.json`, `ci-run.json`, `artifact.json`, `prepared.zip`, `prepared-index.json`, validadores de bundle/admissão/corpus e fonte de captura retida. O relatório final liga os resultados concretos e os controles reanalisados.

## Matriz, custo, identidade e lifecycle

A matriz permanece 4 casos × 2 trials × 4 condições, totalizando 32 workflows novos. Cada slot usa sessão nativa fresca no OpenCode; não há ferramentas, histórico de conversa reaproveitado, reparo de modelo, retry do operador, probe de disponibilidade ou reposição de slot. A ordem é a do manifesto congelado.

O teto de 32 refere-se a submissões de workflows ao host. Não o interpreto como prova de exatamente 32 requisições HTTP. Tentativas internas observadas pelo host devem continuar deduplicadas por identidade e integralmente contabilizadas; limites da observação do provedor permanecem explícitos. O motor preserva uso conhecido de uma resposta malformada e mantém desconhecida a parte de uso sem evidência suficiente. A rota exige a identidade de modelo fixa, provedor NVIDIA, preço zero e ausência de fallback.

Continuam ativos o limite de 4.096 tokens de saída, 300.000 ms por workflow, reserva de 10.000 ms de cleanup dentro desse limite e intervalo mínimo de 10.000 ms entre inícios. Qualquer mudança de freeze, identidade/rota/preço inesperados, evidência incompleta, uso desconhecido, falha de infraestrutura, interrupção, cleanup não provado ou orçamento esgotado impede continuação conforme os gates do motor.

A fonte do motor conserva observação de eventos antes da sessão vazia, fechamento com barreira de evidências, ordem de encerramento e supervisão dos descendentes. Os controles retidos demonstram o caminho qualificado e a rejeição de encerramento forçado. O teste de mutação retido demonstra que a remoção do stop gate seria detectada. Esses resultados não transformam uma interrupção externa futura em cleanup comprovado; ela deve permanecer uma parada não qualificada se os recibos nativos faltarem.

Revalidei a identidade do Node oficial 24.22.3, SHA-256 `a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01`; do OpenCode 1.18.17, SHA-256 `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`; e da árvore completa de dependências nativas, SHA-256 `dcfee6d3907ff6ca8737997b0b11fddbe4fec498b86bdafe86f74eed668882db`. O Node genérico não foi usado para essa validação.

## Novo launcher e qualificação específica

O launcher P12 é código novo e está ligado por hash ao plano, à entrada de revisão, aos recibos e à admissão prevista. A CI histórica qualifica o motor idêntico; não é apresentada como teste deste launcher.

Examinei a ordem dos guardas. Antes de pedir credencial, o launcher exige HEAD fornecido, plano resolvido com digest, autorização e campanha corretas, output e diretório do launcher ausentes, admissão nova, ambos os recibos reais com os vínculos P12, runtime e dependências. Ele compara os arquivos autoritativos com os blobs no HEAD fornecido; arquivos não publicados não satisfazem essa verificação. O caminho `--check` usa ambiente mínimo sem credencial, não cria os diretórios de execução e não inicia o host.

O caminho de execução reserva o diretório do launcher exclusivamente, revalida HEAD e fingerprints após obter a credencial e cria um único filho nativo. Não existe loop de relançamento. O tratamento de exceção e sinais solicita encerramento do filho, espera até 15 segundos e, se necessário, força o grupo pertencente a esse filho com mais cinco segundos de observação. O registro declara esse procedimento não qualificado; a observação de saída do filho não substitui prova nativa de cleanup.

Executei independentemente os seis testes de `test_launch.py`, em modo Python isolado e sem gerar bytecode. Todos passaram. Exercitaram rejeição antes de credencial/spawn, `--check` sem efeitos de execução, rejeição de bytes não publicados ou alterados, exceção após spawn, parada forçada e tratamento limitado de sinais. Os únicos filhos desses testes foram programas Python sintéticos locais, sem OpenCode ou acesso ao provedor. A credencial de teste era um valor fictício fixo; nenhuma credencial real foi lida.

O teste de guarda em `main` injeta uma falha do validador e o teste de `--check` injeta um resultado sintético. Eles comprovam a ordem/ausência de efeitos nessas ramificações; não substituem a futura verificação integral da admissão real. Por isso o protocolo continua exigindo o `--check` do launcher publicado com os dois recibos efetivos e o digest real da admissão.

## Limites da aprovação e fechamento

No fim da validação, os diretórios reservados de P12 e a nova admissão ainda não existiam. Esta revisão não leu o conteúdo da avaliação final independente do outro revisor, não alterou fonte ou corpus, não iniciou OpenCode, não chamou modelo/provedor e não acessou segredos.

A avaliação semântica futura deve usar a pergunta/rubrica comum e o contexto efetivamente entregue. Slots sem resposta permanecem desconhecidos; falta de evidência não vira acerto. As comparações de tokens permanecem dentro do mesmo contrato público, com diferenças de contrato examinadas separadamente. O critério de adoção de Lean continua exigindo preservação integral, todos os pontos críticos em ambos os trials, correção geral não inferior à baseline correspondente e redução de pelo menos 20% dos tokens totais, sem usar falha Native para justificar falha Lean.

Não encontrei bloqueador material no pacote final examinado. O recibo aprovado é específico para estes bindings. Se qualquer binding material mudar, ele deixa de descrever o pacote proposto; a execução deve parar antes da inferência. Nenhuma aprovação nesta revisão autoriza uma terceira campanha, alteração de rota, retry, liberação npm/tag ou ativação padrão.

