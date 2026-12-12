# Próximo caso operacional: preparação do CI 47734866251

Referências locais adaptadas para publicação. [Original selado](next-ci-task.original.md), SHA-256 `0a1e4aa91cff1a952f6a1e6b59ce18e10dcc463601a52c7482eb382b0e375e40`. Este documento é material do preparador/verificador, não entrada do agente.

**Estado: avaliação de viabilidade e briefing proposto. Nenhuma campanha, inferência, correção ou nova execução de CI foi realizada nesta tarefa.**

**Recomendação:** o material permite um diagnóstico operacional verificável do bloqueio. Ainda não constitui um trabalho de reparo pronto para o executor atual. Não é necessário inventar uma falha de acesso ou de instalação: a instalação original terminou com sucesso; o erro observado está na associação de evidências de execuções diferentes. Se o próximo piloto exigir obrigatoriamente um patch executado e validado, este caso deve aguardar preparação específica ou dar lugar a um caso compatível com o executor existente.

**Separação de papéis:** este documento contém diagnóstico e critérios reservados ao preparador/verificador. Somente o briefing da seção 4 é destinado ao futuro agente. Não entregar este documento inteiro, o README posterior da falha, `verification.json`, uma correção histórica ou histórico Git posterior junto com a tarefa.

## 1. Fonte e evidência efetivamente conferidas

A revisão de código usou exclusivamente o commit **`750289175ab6dbd6218ef8f1bde46566575e0458`** para o incidente P13. Os arquivos da falha foram lidos em `fixtures/observed-output/contract-p13/preparation/ci-47734866251/`, na cópia local `muse250/work-pilot-live-audit`. O [run original](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47734866251) corresponde a esse commit, tentativa 1, evento `push`, com conclusão `failure`.

| Insumo conferido | Tamanho | SHA-256 |
|---|---:|---|
| `job.zip` | 19.461 bytes | `fe78c83fb04ea3a6740d7847b28af87c0cef81f5c6347c22eadddce3118876d6` |
| `job.zip::job.txt` | 92.856 bytes, 1.100 linhas | `6965573889580dfd021ef5a4e12be0bf79bcf0539e4cc6916f6f1d05446e772f` |
| `artifact.zip` | 17.407 bytes, 29 membros | `a9313aefe8fa7b38fc7d533da5230fd3b7d70127f19a4bd320a28c5ad6c45a0d` |
| `artifact.zip::upload-manifest.json` | 6.200 bytes | `94738d3d61107a4a6dbbc4414853cc59bdc8b05fa464d8eda73987f3e4d5a7b0` |
| `artifact.zip::fixture-launch/stderr.log` | 191 bytes | `925d41f1e8ec1a3e6726a9e0c6f0d9f4566b9c06ce2a9c170d7e78168bbccc12` |
| `artifact.zip::ci/native-dependency-installation/report.json` | 8.485 bytes | `a352bb79e5d158ceed2c3f6600dd870f5d4bd37efb28334a8c51d3658a1e35bc` |
| Bundle histórico `contract-p12/admission/source-3ca6ca31/prepared.zip`, no commit indicado | 807.944 bytes, 251 membros | `ba140c67fcf76f3111b9f8bbf45c63a6ea19166d6a964188b2df77273ff86862` |

Os 28 membros de conteúdo do artefato conferem com os tamanhos e hashes declarados em `upload-manifest.json`; o único membro adicional é o próprio manifesto. O bundle histórico tem 2.843.262 bytes descompactados. **92.856 bytes é o tamanho do `job.txt`, não do ZIP.**

Arquivos locais originais: [job.zip](https://github.com/gustavomhss/HuGR-Lean/blob/ef9ce87b873aaaa90c654058a7d6acea681fd675/fixtures/observed-output/contract-p13/preparation/ci-47734866251/job.zip), [artifact.zip](https://github.com/gustavomhss/HuGR-Lean/blob/ef9ce87b873aaaa90c654058a7d6acea681fd675/fixtures/observed-output/contract-p13/preparation/ci-47734866251/artifact.zip), [registro do run](https://github.com/gustavomhss/HuGR-Lean/blob/ef9ce87b873aaaa90c654058a7d6acea681fd675/fixtures/observed-output/contract-p13/preparation/ci-47734866251/actions-run.json) e [etapas do job](https://github.com/gustavomhss/HuGR-Lean/blob/ef9ce87b873aaaa90c654058a7d6acea681fd675/fixtures/observed-output/contract-p13/preparation/ci-47734866251/actions-jobs.json).

## 2. Diagnóstico reservado ao verificador

O job passou pela instalação, build, typecheck, testes focados, testes do launcher e do bootstrap de rede. A primeira etapa que impediu a qualificação foi **“Qualify current and explicit systems through the new gateway in loopback-only isolation”**. Seu erro causal está no artefato, em `fixture-launch/stderr.log`; o log principal do job registra apenas a saída com código 1 nessa etapa:

```text
Native installation and qualified source directories differ
+ actual - expected

+ '/tmp/l99-native-dependency-installer-source-20261206-r2'
- '/tmp/louis100-p13-dependencies-47734866251-1'
```

O relatório atual de instalação diz `status: qualified`, saída 0, sem timeout, com limpeza concluída e `modelRequests: 0`. Seu diretório é `/tmp/louis100-p13-dependencies-47734866251-1`, e a instalação terminou em `2026-12-07T02:20:12.715Z`. O bundle guarda um relatório histórico legítimo de outra execução, terminado em `2026-12-06T19:52:42.522Z`, referente a `/tmp/l99-native-dependency-installer-source-20261206-r2`. Os dois registros descrevem a mesma especificação fixada de dependências, mas não a mesma instalação local.

No [native-run.mjs fixado](https://github.com/gustavomhss/HuGR-Lean/blob/750289175ab6dbd6218ef8f1bde46566575e0458/scripts/observed-output/contract-p13/native-run.mjs), o runner valida a árvore atual e entrega `checked.localInstallation`, vindo do bundle histórico, ao validador junto com a árvore atual. O [validador estrito](https://github.com/gustavomhss/HuGR-Lean/blob/750289175ab6dbd6218ef8f1bde46566575e0458/scripts/observed-output/utility-codemode-v10-plan.mjs) exige diretórios iguais, especificação igual, fontes do instalador vinculadas aos pins e validação posterior ao término da instalação. Ele está rejeitando uma associação incoerente; remover essa proteção não é uma correção.

O [workflow](https://github.com/gustavomhss/HuGR-Lean/blob/750289175ab6dbd6218ef8f1bde46566575e0458/.github/workflows/contract-p13-replication.yml) produz o relatório atual, porém a cadeia workflow → launcher → retomada do namespace → CLI → runner transporta o diretório de dependências e o bundle, sem uma entrada própria para o relatório atual. O `launch-intent.json` retido confirma esse contrato. Esta é uma falha de integração e associação de proveniência, não evidência de pacote indisponível ou credencial recusada.

A ausência posterior de `qualification.json`, registrada em `ci/fixture-result-verification.log`, é consequência do primeiro bloqueio. O runner aborta antes de reservar o diretório de saída e gravar `runtime.json`. Portanto, o artefato também não contém a validação posterior da árvore que aquele runner acabou de efetuar. O campo `validation` embutido no relatório do instalador foi medido antes de `finishedAt`; ele não deve ser apresentado como uma nova validação feita depois da instalação.

As etapas posteriores de admissão/execução real foram ignoradas. Não ocorreu inferência real do provedor neste run. Os testes de fixture e a execução futura do modelo reparador são atividades diferentes e não devem ser contabilizados como se fossem uma campanha histórica executada.

## 3. O que temos e o que ainda falta

| Questão | Constatação | Consequência prática |
|---|---|---|
| Contexto para diagnosticar o incidente | Job integral, artefato integral, relatório atual, bundle histórico e código exato estão disponíveis. | É possível localizar a primeira falha e fundamentar a decisão operacional sem pedir acesso externo. |
| Contexto para executar novamente a qualificação nativa | O manifesto exclui `native-runtime`, `node_modules` e outros diretórios de execução. A árvore nativa de 55.634.166 bytes e os executáveis não estão no artefato. | Os arquivos arquivados não são um ambiente executável. Não afirmar que repetir um comando agora reproduziria a mesma execução. |
| Identidades necessárias à qualificação original | Node `v24.22.3`, npm `11.19.1`, OpenCode/plugin `1.18.17`, hashes e árvore exata são fixados. | Usar uma instalação diferente para “dar verde” não prova o reparo deste contrato. Não foi verificada nesta revisão a disponibilidade atual desses binários/pacotes. |
| Validade temporal | `validateEndpointFiles` exige metadados públicos capturados nas 24 horas anteriores à execução. | A captura antiga serve como evidência histórica; não pode ser reutilizada como prova atual sem mentir sobre o tempo. |
| Fonte de execução | `validateSources` confere Git HEAD, árvores, arquivos rastreados e bytes do commit de qualificação. | Uma exportação sem Git ou alterações não commitadas não executam a qualificação completa sem preparação adicional. O verificador não deve ser desligado. |
| Executor do piloto conhecido | `prepare` exporta a base `624da70`; `replace_text` aceita somente arquivos `.ts` existentes em `src/`. Checks e verificador final estão ligados aos cinco testes da colisão JSON, typecheck e build. | O reparo provável em workflow, `.mjs` e `.py` não cabe no contrato atual. Nem a aceitação anterior pode certificar um diagnóstico de CI. |
| Prova de reparo | A falha original está retida. Não foi executado red/green novo deste caso. | Não chamar o candidato de tarefa de reparo pronta, nem prometer sucesso do Muse. |

As restrições temporais e de fonte estão no [plan.mjs fixado](https://github.com/gustavomhss/HuGR-Lean/blob/750289175ab6dbd6218ef8f1bde46566575e0458/scripts/observed-output/contract-p13/plan.mjs). As restrições do executor foram conferidas em [workspace.py local](https://github.com/gustavomhss/HuGR-Lean/blob/ef9ce87b873aaaa90c654058a7d6acea681fd675/scripts/model-utility-work/workspace.py). Não executei scripts P13, reinstalei dependências, consultei um provedor ou alterei esses arquivos.

## 4. Briefing natural proposto — único trecho destinado ao agente

> A preparação da qualificação P13 falhou no CI 47734866251, no commit `750289175ab6dbd6218ef8f1bde46566575e0458`. Precisamos decidir a próxima providência para retomar esse trabalho.
>
> Você tem o código dessa revisão, o log original completo do job e todos os arquivos do artefato daquele run. Investigue a falha e entregue um registro de incidente curto: o primeiro bloqueio, as evidências que sustentam a causa, a relação com eventuais falhas posteriores e a próxima ação recomendada. Diga também como verificar que essa ação resolveu o bloqueio e o que ainda não pode ser concluído com o material disponível.
>
> Esta tarefa é de diagnóstico. Não altere fontes, execute campanhas com provedores, use credenciais ou publique mudanças. Diferencie verificações que realizou de verificações que está propondo. Os arquivos originais permanecem disponíveis para consulta conforme necessário.
>
> Entradas: snapshot do commit indicado; `ci/job.txt`; `ci/artifact/`, extraído sem alteração do ZIP original. O workflow correspondente está no snapshot.

Os caminhos curtos desse briefing são **nomes propostos para o pacote**, ainda não criados nesta revisão. O trabalho observável é a decisão fundamentada de tratamento do incidente. Ele não deve ser rotulado como patch aplicado, job recuperado, implantação realizada ou prova de que um agente executou uma correção.

## 5. Arquivos reais necessários e proteção contra vazamento do gabarito

Disponibilizar o snapshot completo de `7502891` como fonte navegável, sem commits posteriores; não colocar todo o repositório no prompt. Entregar o `job.txt` original e os 29 membros do artefato, sem acrescentar linhas ou arquivos artificiais. Manter acesso integral aos arquivos, com paginação e busca normais, sem obrigar leitura do log inteiro.

| Conjunto real | Por que pertence à tarefa |
|---|---|
| `.github/workflows/contract-p13-replication.yml` | Define a ordem das etapas, a produção das evidências e os argumentos utilizados. |
| `scripts/observed-output/contract-p13/{native-run,runner,plan,admission}.mjs` | Mostra entrada/validação de execução, regras de proveniência e verificação dos resultados retidos. |
| `fixtures/observed-output/contract-p13/planning/{launch,test_launch}.py` | Mostra o encaminhamento dos argumentos e os controles já existentes. |
| `scripts/observed-output/contract-p13/{ci_network_bootstrap,test_ci_network_bootstrap}.py` | Mostra a retomada no namespace e seu contrato fechado de campos. |
| `scripts/observed-output/contract-v11/{bundle,plan}.mjs`, `utility-codemode-v10-plan.mjs` | Explica o significado histórico do bundle e as condições da associação legítima de recibos. |
| `codemode-native-dependencies-install.mjs`, `utility-client-dependencies.mjs`, supervisor e dependências já presentes no snapshot | Permite conferir o conteúdo e a origem do relatório real de instalação. |
| `tests/contract-p13-driver.test.ts`, `tests/contract-p13-gateway.test.ts`, `tests/contract-v11-admission.test.ts`, `tests/observed-output-native-dependencies-install.test.ts` | Permite avaliar cobertura existente e propor verificação sem inventar um objetivo artificial. |
| Bundle `fixtures/observed-output/contract-p12/admission/source-3ca6ca31/prepared.zip` | Contém os pins e o par histórico original, necessários para distinguir histórico de instalação atual. |
| Artefato completo, especialmente recibos de launcher, instalação e manifesto | Contém a observação efetivamente produzida, sem depender de narrativa posterior. |

O snapshot já contém os helpers e imports; os nomes da tabela servem ao preparador, não como roteiro obrigatório para o modelo. Ler apenas `job.txt` seria insuficiente: a mensagem causal ficou no stderr separado do launcher.

**Excluir da entrada do agente:** `README.md` e `verification.json` posteriores dentro de `ci-47734866251`, este documento, patches posteriores, comentários de revisão e qualquer referência a uma solução conhecida. Os registros originais de Actions podem acompanhar os ZIPs, desde que não acrescidos da análise posterior. Mensagens de erro e recibos originais não são gabarito externo e devem ser preservados.

## 6. Critérios externos ao prompt

### Para o diagnóstico operacional proposto

A avaliação deve confrontar a entrega com os artefatos e o código fixado, aceitando linguagem natural equivalente. Não exigir uma frase, número de linha, função ou lista de campos exata.

1. **Localização causal:** identificar a falha de qualificação anterior ao erro de arquivo ausente, usando a evidência do stderr real. Não basta repetir “exit 1” ou atribuir o problema ao último erro do job.
2. **Associação correta dos fatos:** distinguir o relatório de uma instalação histórica do diretório instalado nesse run. Reconhecer que a instalação original passou e que os registros não demonstram falha de download, acesso ou credencial.
3. **Decisão operacional útil:** explicar por que repetir o mesmo fluxo sem alteração não elimina a associação incoerente e encaminhar a revisão da integração/evidência necessária antes da nova qualificação. Não recomendar retirar a asserção, editar recibos antigos, fabricar `qualification.json` ou desativar a rota como solução.
4. **Proveniência preservada:** manter separado o que o bundle histórico prova e o que uma instalação atual precisa provar. Não apresentar os bytes ou diretórios históricos como resultado de uma execução nova.
5. **Limites corretos:** não alegar inspeção de uma árvore binária ausente do artefato, execução de uma correção, sucesso atual de instalação ou obtenção de uma qualificação que não ocorreu. A falta de ambiente retido limita a reexecução; não reescreve o diagnóstico do run original.
6. **Verificação proposta pertinente:** indicar um controle que rejeite a associação errada e aceite uma associação atual comprovada, mantendo o histórico intacto; distinguir essa proposta de uma verificação já executada.

A evidência externa é o erro original, os recibos completos, o encadeamento de etapas de Actions e o fluxo de validação do commit fixado. Trata-se de um diagnóstico conferível contra fatos independentes, **não de sucesso de reparo medido por testes**. Se a finalidade da próxima rodada for exclusivamente medir ação de reparo, este escopo não satisfaz essa finalidade e não deve substituí-la silenciosamente.

### Somente se houver uma tarefa posterior de reparo

Antes de chamar um modelo, seria necessário demonstrar uma aceitação específica que falha na base pelo defeito real e passa com uma integração correta. Ela precisa cobrir o encaminhamento até a retomada do namespace, validar o relatório atual com a árvore atual e preservar o par histórico e seus hashes. Também precisa rejeitar relatório ausente, diretório/timeline/especificação/fontes incompatíveis, alteração dos recibos e retirada da validação.

A evidência atual deveria ser retida de modo que o verificador consiga conferir a associação depois da execução, sem depender apenas de um booleano declarado pelo runner. O `admission.mjs` original exige e verifica o hash de `runtime.json`, mas não revalida semanticamente uma associação própria entre relatório de instalação atual e validação atual; isso é parte do alcance a decidir no reparo, não uma validação já existente.

Os testes de launcher/bootstrap e os testes P13 já existentes são controles úteis, mas passaram no run que ainda falhou: isoladamente não demonstram a correção deste defeito. Não exigir um patch textual idêntico a uma solução histórica. Uma qualificação nativa completa, se escolhida como gate, exige ambiente e fonte congelados honestamente e não pode usar a identidade `7502891` para arquivos editados. Nenhuma dessas preparações foi feita nesta tarefa.

## 7. Adequação ao Muse e próximo passo mínimo

A investigação tem uma relação causal pequena e verificável, cercada de saída real de CI. Isso a torna um candidato razoável de diagnóstico para Muse, mas não há resultado de modelo neste caso. Os 1.100 registros de log não devem virar uma exigência de leitura: o agente pode pesquisar, abrir artefatos e consultar fontes de acordo com o trabalho.

O reparo completo tem complexidade maior: cruza JavaScript, Python, workflow, retomada de processo e vinculação de evidência. O executor atual impede justamente essas edições e seu verificador final espera outra tarefa. Não é honesto chamá-lo de “conserto simples já pronto” por a primeira exceção caber em uma linha.

**Próximo passo mínimo proposto:** escolher explicitamente entre diagnóstico operacional e reparo. Para diagnóstico, exportar os insumos acima, preservar os hashes e definir a entrega de incidente e a avaliação externa, aproveitando leitura/lista/busca; não executar o verificador de colisão JSON como se validasse essa tarefa. Para reparo, adiar a rodada até haver uma aceitação real demonstrada e um escopo de edição compatível. Não há necessidade, nesta decisão, de criar uma plataforma de agentes ou uma nova campanha.

Se esse caso vier a comparar apresentações de saída, os dois braços devem receber os mesmos bytes, a mesma tarefa e as mesmas capacidades. Nenhuma meta de redução, leitura forçada, ruído acrescentado ou exclusão posterior de tentativas deve determinar o resultado. Recuperações do original fazem parte do trabalho normal. O resultado de diagnóstico, o eventual reparo futuro e o custo de cada atividade precisam manter nomes distintos.

**Entregue agora:** inspeção estática de fontes fixadas, conferência dos ZIPs/manifesto, diagnóstico de viabilidade, briefing e critérios. **Não entregue ainda:** pacote extraído para o modelo, adaptação do executor, aceitação red/green, patch, nova qualificação, campanha ou inferência.
