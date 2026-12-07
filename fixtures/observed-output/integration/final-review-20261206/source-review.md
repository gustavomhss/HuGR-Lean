# louis100 — revisão independente do código de integração

## Veredito

**PASS-SOURCE: nenhum defeito bloqueador identificado no código ativo do candidato `91c2128f22e212081171eee88cad6e1180645b0b`.** O parecer aprova o código revisado dentro do escopo abaixo. Não constitui aprovação do futuro candidato com P11 nem certifica conclusão do CI de integração. A conclusão do gate Linux ainda estava pendente na consulta registrada nesta revisão.

Esta é uma revisão somente de leitura do repositório. Não alterei código, fixtures, workflows ou resultados; não executei modelos, produtores Kafka, instalação, publicação, tag, release ou merge. Os únicos arquivos produzidos pelo revisor são este parecer e a saída local dos testes focados em `/tmp`.

## Identidade e escopo

| Item | Identidade verificada |
| --- | --- |
| Candidato | `91c2128f22e212081171eee88cad6e1180645b0b` |
| Árvore completa | `8de408f4261ff7574a0db38da7104b91d7c09a42` |
| Árvore de produção `src` | `af7d9732e7d5cc8890c848cff57591f463bd7b37` |
| Entrega preservada | `0639699d0db929d31ba139e3785dfdab2b0237bf` |
| Ponta histórica da pesquisa preservada | `3b7c46bc3e785dbf5f3c92fb23ed390a6f41cfe3` |
| Merge de integração | `783a34c5b1ff3582d8add0aa7a7902b7ca1dc23c`, com os dois ancestrais acima como pais |
| CI consultado | [run 47711056899](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47711056899) |

Li `AGENTS.md`, `PLAN.md`, `src/types.ts`, `src/core/types.ts`, os manuais de core, OpenCode e profiles, os contratos de manutenção relevantes e o diff contra a entrega preservada. A autorização do usuário para chegar ao merge, informada pelo responsável pela integração, supera a antiga instrução local de nunca fazer merge. O presente revisor não realizou ações de escrita remota.

O escopo é a consolidação da pesquisa retida e sua fronteira com a entrega ativa: snapshot de argumentos MCP, vocabulário do renderer, isolamento dos reducers Kafka, pacote instalado e desenho dos gates. Não reavaliei a utilidade semântica dos estudos históricos e não li avaliações semânticas de P11. P11 ainda não integra este candidato.

## Produção ativa

### Snapshot MCP

`src/opencode/automatic-mcp.ts` substitui a cópia superficial por uma árvore JSON de propriedade do adapter. `snapshotArgs()` limita profundidade, quantidade de valores/chaves e bytes UTF-8 das chaves/strings, rejeita referências compartilhadas e ciclos, valores não JSON, propriedades não enumeráveis/símbolos e arrays incompatíveis. Os objetos copiados são congelados; os objetos do host continuam editáveis. O uso de objetos sem protótipo preserva uma chave própria `__proto__` como dado.

A comparação recursiva usa somente as duas cópias limitadas e sem getters. Após a persistência, mudanças em destino, offset, opções ou ordem dos itens invalidam o candidato. Valores iguais em novos objetos continuam permitidos. A revalidação preexistente de conteúdo, identidades dos blocos, erros/truncamento e campos binários permanece em vigor, seguida de uma única atribuição a `output.content`. As exceções continuam protegidas pelo fail-open externo do hook.

Não identifiquei regressão de preservação neste trecho. A recusa de argumentos fora do contrato pode diminuir a quantidade de resultados reduzidos; ela mantém o conteúdo original e está descrita no manual. O limite da árvore não promete limitar a memória já alocada pelo host.

### Renderer e default

Em `src/core/structured-render.ts`, o diff acrescenta cinco literais fixos de representação para os experimentos; não muda o algoritmo de validação de spans, limites UTF-16, cobertura de evidência ou aceitação por bytes. Esses literais não são emitidos espontaneamente pelo renderer.

`src/core/automatic-registry.ts` mantém a mesma sequência de cinco reducers da entrega: `auto-cli`, `auto-files`, `auto-snapshot`, `auto-cdp`, `auto-json`. Não há importação ou registro de `auto-kafka-search`/`auto-kafka-copy` nesse caminho. A pesquisa os seleciona explicitamente por `reducers`; isso conserva a pesquisa sem promovê-la. A revisão dos imports de produção não encontrou outra rota padrão que os habilite.

`tests/observed-output-default-isolation.test.ts` compara o core público com o fallback genérico nos oito casos retidos, verifica o plugin em summarize e lossless, protege argumentos/attachments/annotations/structuredContent e inclui controle JSON lexical com int64 e opt-out. `integration-package.mjs` repete essa fronteira no tarball instalado e verifica os arquivos instalados contra o build. O novo probe reativa cada reducer separadamente e exige falha tanto do core quanto do plugin, com restauração exata.

### Entrega e material histórico

Confirmei ancestralidade de ambas as pontas. O diff entre a entrega `0639699` e este candidato é vazio para `src/cli`, `package.json` e `package-lock.json`; portanto o curl já entregue e a configuração/dependências do pacote não foram alterados por esta integração. A versão continua `0.7.0`; não há nova release neste trabalho.

Também confirmei ausência de arquivos históricos modificados, removidos ou com tipo alterado, entre `3b7c46b` e este candidato, nos caminhos `fixtures/observed-output`, `docs/plans/observed-output`, `scripts/observed-output` e `.github/workflows`. As adições de integração são separadas. Os testes de corpus verificam os inventários e hashes dos captures Kafka/multihop/events e o HOLD de events. Os manuais de produção qualificam Kafka como pesquisa não promovida. Nenhum novo comportamento CLI de logs/kubectl aparece no diff de produção avaliado.

## Testes e desenho dos gates

Executei uma vez, sem mutações, os seguintes arquivos: `automatic-plugin.test.ts`, `automatic-core.test.ts`, `observed-output-default-isolation.test.ts`, `observed-output-corpus.test.ts`, `auto-kafka-search.test.ts` e `auto-kafka-copy.test.ts`. Resultado: **62 testes, 62 passes, zero falhas, zero cancelados, zero skips**. Saída: `/tmp/louis100-integration-focused.tap`.

A tentativa local de `npm run typecheck` foi encerrada com código 137. Não a considero evidência de aprovação local nem defeito do candidato. O gate remoto de estrutura/typecheck/testes/build/smoke do mesmo SHA já estava concluído com sucesso; a instrução do responsável foi não repetir essa execução local.

O workflow `observed-output-integration.yml` vincula checkout, SHA selecionado e SHA do workflow, valida ancestrais e preservação histórica, seleciona a distribuição oficial de Node pelo hash do arquivo e do executável, e prepara a árvore completa de dependências nativas usando o npm da distribuição. Os testes recebem os caminhos dessa árvore e do npm validado. Não há `continue-on-error` ou filtro de nomes que suprima os testes completos nessa etapa.

Os controles de terminal npm `10.9.2` e `11.21.3` têm instalações e variáveis distintas em `integration-linux-native.sh`; o provisionamento conserva o npm da distribuição. O gate executa estrutura, typecheck, todos os testes TypeScript, testes Python de grading, build, smoke, probes de isolamento/preservação, inspeção instalada e os controles Linux de entrega, incluindo curl. A coleta `if: always()` preserva evidência de falha. Os workflows históricos permanecem vinculados ao seu propósito original; a qualificação prospectiva desta integração é o workflow dedicado.

## Estado de CI observado

A API de Actions, consultada para o SHA revisado, retornou:

| Job/etapa | Estado na consulta |
| --- | --- |
| `Linux installed native MCP default isolation` — job `146276563682` | **success** |
| Identidade, prerequisites e dependências completas do job Linux | **success** |
| Estrutura/typecheck/testes completos/grading/build/smoke | **success** |
| Probes de isolamento e preservação | **success** |
| Pack e inspeção do pacote instalado | **success** |
| Controles de terminal e entrega Linux — job `146276563546` | **in_progress** |

Li o log do job MCP concluído. Ele identifica exatamente o SHA e a árvore `src` acima. O tarball instalado tem SHA-256 `e48402cb1737bc9864d9ed3a508acd584ad180513d42991bd0d1d114b78d1384`. Os oito casos nativos registram **uma chamada `tools/call` por caso** e bytes originais iguais aos bytes após o hook: search 5680/1542/154/5680; copy 31213/5447/1410/31213. O harness exige igualdade com a próxima requisição de modelo, além de igualdade com o fallback genérico e a verificação de trace do produtor. Os quatro controles genéricos verificam JSON, attachments, erro e desativação no host instalado. Isso prova a passagem de bytes e o isolamento; não é evidência de utilidade de modelo real.

Evidência remota: [job MCP](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47711056899/job/146276563682) e [artifact 16013227275](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47711056899/artifacts/16013227275).

## Blockers e próximo limite de aprovação

**Blockers de código concretos encontrados: nenhum.** Não exijo mudanças adicionais de produção nem novos testes opcionais a partir desta revisão.

O responsável pelo CI deve reconciliar o resultado final do run completo. Quando P11 for integrado, este parecer precisa de addendum sobre o novo SHA e seu delta, mantendo separadas a identidade histórica do estudo e a identidade de entrega. Isso é o limite explícito desta revisão de fonte, não uma reprovação preventiva de P11. O estado final de merge não pode ser inferido de um CI ainda em execução ou deste parecer anterior ao candidato final.
