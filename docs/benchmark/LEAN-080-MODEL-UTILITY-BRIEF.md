# Validação da compactação em tarefas reais do HuGR-Lean 0.8.0

## Missão

Fechar a cobertura do produto já entregue. Em cada rota que compacta, determine se o agente consegue resolver a mesma tarefa, com a mesma qualidade e menos tokens totais, usando Lean ligado. Conte tudo até a conclusão, inclusive raciocínio, recuperação do original, novas leituras e tentativas adicionais. Registre quando entradas menores resultarem em respostas mais caras, mais chamadas ou perda de qualidade.

O primeiro trabalho é recuperar a evidência existente. A matriz é uma fila inicial de investigação. Os estados podem mudar assim que aparecer prova suficiente, inclusive se a maior parte já tiver passado. Reaproveite todo caso comprovado. Execute somente as combinações ou os componentes da prova que continuarem descobertos.

## Base imutável

| Item | Identidade |
| --- | --- |
| Repositório e branch principal | `gustavomhss/HuGR-Lean`, `delivery/github-ready` |
| Fonte de referência | `624da70d48e601b9e602790db987ecf7e57284d3` |
| Versão e tag | `hugr-lean@0.8.0`, `v0.8.0` no mesmo SHA |
| Artefato publicado | `hugr-lean-0.8.0.tgz` |
| SHA-256 do pacote | `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687` |
| Registros | [Comparação entre tag e main](https://github.com/gustavomhss/HuGR-Lean/compare/v0.8.0...delivery/github-ready) · [Release com pacote](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.8.0) · [Qualificação prévia #235](https://github.com/gustavomhss/HuGR-Lean/pull/235) · [Verificação publicada](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48164875898) |

Instale o pacote publicado em ambiente descartável e verifique o digest. O commit do handoff contém apenas documentação. Se a principal avançar durante a campanha, preserve esta base e registre a diferença antes de alterar o escopo.

Use o [inventário de funcionalidades](../FEATURES.md), o [contrato de cobertura](../COVERAGE.md) e os registries e entradas do pacote para reconciliar todas as rotas. A [matriz inicial](LEAN-080-MODEL-UTILITY-MATRIX.md) inclui a API, a CLI, o plug-in explícito do OpenCode e os caminhos nativos. Conte rotas com a mesma apresentação uma vez somente se demonstrar a equivalência no ponto que o modelo recebe e documentar quais entradas o caso cobre. A ativação nativa tem a fronteira descrita no [contrato de processo](../NATIVE-PROCESS-CONTRACT.md).

As representações estruturais experimentais de Docker/Turbo dos PRs #237, #246 e #247, o Git guardado do #218, Kafka em HOLD, compactação de requisição e eventos contínuos ficam fora do escopo do produto ativo. O Docker da tabela nativa e o Turbo publicado entram normalmente. Registre passagens nativas obrigatórias como controles das rotas ativas. Famílias presentes somente no corpus de identidade, opções que deliberadamente passam o original e decodificadores sem produtor ativo ficam com a disposição fora do crivo de economia. [Inventário de pesquisa](../RESEARCH.md)

## 1. Procurar e validar a evidência existente

1. Reconstitua a superfície real pelo manifesto do pacote e pela fonte fixada. Enumere comando ou ferramenta, modo, pré-condições, versão do produtor, shell, sistema e harness quando alterarem o caminho de captura ou a apresentação. Justifique equivalências e registre exclusões. Confira documentação pública e claims do pacote para saber quais combinações precisam de prova. Compatibilidade nativa comprovada, entrega ao modelo e economia de tarefa são três resultados que podem divergir.
2. Pesquise o histórico além dos arquivos presentes na main. Use tags, commits e refs mescladas, PRs abertos, fechados e históricos para localizar recibos, descrições, comentários e revisões, issues, workflows, logs, inventários e arquivos de artifacts. Procure também evidência downstream com o mesmo pacote ou código executável demonstravelmente equivalente. Registros de outros chats ou worktrees podem servir de pista conforme a disponibilidade. O resultado precisa ser legível a partir de GitHub e dos artefatos acessíveis ao revisor.
3. Busque por nomes antigos de perfil, aliases, comandos literais, rota e produtor, nome do harness e provedor, `prompt_tokens`, `completion_tokens`, `input_tokens`, `output_tokens`, `reasoning`, `cache`, `usage`, `A/B`, `baseline`, `off/on/off`, `recall` e `retry`. Confira o #236 como índice da medição por funcionalidade e coordene sobreposição antes de criar outro lote. Distinga contagens locais dos campos de uso do provedor.
4. Abra o recibo primário. Vincule commit, pacote ou manifestos, workflow e tentativa, artifact e digest, parâmetros, dados/produtor, caminho de entrada, modelo, configuração de raciocínio e cache, prompts e gabarito, ambas as respostas e contabilidade por chamada. Recalcule os totais e verifique a correção; procure também falhas, abandonos e novas tentativas. Um ZIP expirado ou inacessível continua registrado com os identificadores conhecidos e a lacuna exata. Procure cópia retida ou recibo derivado verificável antes de propor reexecução.
5. Para transferir prova antiga, compare a rota realmente executada. Verifique a cadeia relevante de produtor, renderizador, seleção/admissão, entrada, enquadramento do resultado entregue ao modelo e recuperação. Identidade de tarball resolve a identidade da compilação. Quando os tarballs divergem, compare hashes dos arquivos executados/empacotados e as configurações aplicadas à rota; confirme, quando necessário, o payload visível por replay determinístico. Anote diferenças em pontos que possam mudar o resultado. Mantenha a validade restrita à combinação e aos casos que o teste cobriu. Testes com mocks, replays sem inferência e verificações de instalação continuam válidos para seus próprios objetivos.
6. Feche uma tabela assinável antes de rodar mais modelos. Em cada linha, liste origens consultadas, evidência aprovada, evidência parcial ou refutada, vínculo com `0.8.0`, exatamente o que sobra e opção de execução. Se encontrou prova suficiente de um resultado positivo ou negativo, feche aquele recorte com o resultado observado. Se uma parte factual puder ser recuperada dos recibos ou completada por verificação offline, faça isso. Repetições que só reproduzem o mesmo resultado conhecido ficam fora do lote.

### Estados

| Estado | Como atribuir |
| --- | --- |
| **PASS** | Identidade e escopo rastreáveis, respostas e evidência preservadas, critério predeclarado de economia total com qualidade atendido para o recorte. |
| **FAIL** | Evidência válida para o recorte demonstrou degradação de qualidade ou falha no critério de economia. Anote o eixo, magnitude e caso. |
| **PARCIAL** | Há teste útil, mas resta um elo. Exemplos incluem recebimento pelo modelo, uma rodada exploratória, uso por turno incompleto, versão antiga sem equivalência ou falta da outra condição. |
| **INCONCLUSIVO** | A/B válido executado, porém amostra, variação ou resultado impediu a conclusão no escopo declarado. |
| **PENDENTE** | Busca feita com base e fontes registradas; ainda falta prova direta para um caminho ativo. |
| **BLOQUEADO** | Dependência concreta indisponível, por exemplo recibo expirado sem alternativa, host, provedor ou acesso. Registre se é a auditoria do passado ou a execução futura que ficou bloqueada. |
| **FORA DO ESCOPO** | Passthrough obrigatório, utilitário de suporte contabilizado por outra rota ou experimento sem caminho ativo no pacote. |

Cada linha pode ter resultados distintos em identidade da entrega, qualidade e economia. Um resultado histórico delimitado continua valendo onde foi demonstrado. Use rótulos precisos para o que sobra na versão e no harness alvo.

## 2. Medir somente as lacunas fecháveis

### Desenho e execução

- Use o mesmo estado inicial, tarefa, evidência, pergunta, gabarito, ferramentas, versão/configuração do modelo, política de cache e limites nos dois braços. Use sessões novas e ambientes isolados. Quando estado ou idade mudarem, congele a observação ou justifique equivalência factual. Declare a diferença entre replay da mesma saída, execução nativa controlada e tarefa real inteira. Em teste de ponta a ponta, use os pontos de entrada instalados do pacote e o caminho normal do harness.
- Predeclare os casos, ordem contrabalanceada, amostragem, repetições, limites, hipóteses, margens de qualidade e economia, regra de interrupção, política de retry e gabarito antes das corridas. Dimensione a amostra ao grau de variação e ao risco da afirmação. Um par é diagnóstico. Reuse casos com evidência completa, inclua casos típicos e casos novos relevantes e cubra condições pequenas, ruidosas, falhas, truncadas ou desconhecidas conforme o contrato. Fixe uma janela de saída sem truncamento que esconda diferenças.
- Para a rota ativa, demonstre que a observação realmente chegou ao modelo. Registre a tool call e o resultado consumido sem inserir hooks, instruções de produto ou um proxy para fabricar suporte nativo. Quando não houver transportador verificável, reporte a limitação e use replay apenas para o teste semântico que ele consegue responder. Para recuperação, use o mecanismo disponível na rota real, quando o agente precisar dele.
- Pontue a resposta com gabarito independente e critérios objetivos. Inclua, conforme o caso, caminho e linha, mensagem e causa, estado atual, campos ausentes, ordem, contagens, justificativa, ação correta ou teste funcional do patch. Grade sem identificar o braço quando possível. Separe erros críticos, forma do output, evidência, abstenções corretas e recuperação. Adote tolerância zero para perda de evidência crítica em qualquer controle aplicável. Registre a taxa de conclusão e o tempo até uma resposta correta.
- Use provedores e caminhos autorizados, limites de chamadas e orçamento existentes. Reutilize o executor revisado quando servir. Antes de gastar, registre rota, versões, orçamento, número máximo de tentativas e onde os recibos serão retidos. Se faltar uma configuração ou permissão indispensável, conclua as demais linhas e documente exatamente o que falta para aquela execução.

### Contabilidade e decisão

| Nível | Registre |
| --- | --- |
| Observação | Bytes UTF-8 nativos e compactos, hash, tokenizer local quando pertinente, tamanho do envelope e instrução/rodapé de recuperação, decisão de compactar, passagem nativa e motivo. |
| Cada chamada | IDs de par, tentativa e geração, modelo/provedor, input, output e total oficial, subcontagens de cache e raciocínio, custo reportado, status, chamada de ferramenta e tempo. Guarde a semântica dos campos do provedor. |
| Tarefa completa | Some uma vez cada chamada até o limite de conclusão, inclusive tentativas falhas com uso conhecido, nova leitura, recall, continuação e retry. Registre ausência de campo como desconhecida. Raciocínio já incluído na saída e cache já incluído na entrada são subcontagens. Valide a identidade do uso antes de somar totais de export ou contadores de sessão. |
| Comparação | Calcule delta absoluto e relativo de entrada, saída e total, mediana e dispersão por par, taxa de pares regressivos, tempo, chamadas extras, custo e qualidade. Apresente valores por rota/tarefa/harness/modelo antes do agregado. Inclua controles e resultado de todas as tentativas conforme a regra fixada. |

Use `delta_% = 100 × (Lean − Native) / Native` quando o denominador for válido. Para uma afirmação de economia, exija economia no total com qualidade preservada conforme os critérios predeclarados e uso verificável. Entrada menor com total maior é falha econômica observada no recorte, mesmo com resposta correta. Quando há variação suficiente para reverter a conclusão, preserve o resultado como inconclusivo. Exponha casos com menos chamadas mas mais raciocínio, mais recuperação, menos acertos ou interpretação incorreta. Tokens e preço são métricas diferentes.

## 3. Entregáveis e conclusão

No PR de validação ou em artifacts vinculados a ele, entregue:

1. **Matriz final da main** com toda família ativa mapeada, subdivisões necessárias por modo e ponto de entrada, controles de passthrough e os recortes que cada prova cobre. Para cada linha, deixe claro o que já estava provado, o que foi recuperado nesta auditoria e o que exigiu trabalho novo.
2. **Índice de evidência** com links e hashes. Separe busca concluída, reaproveitamento aprovado, prova parcial, falha observada, inconclusão e bloqueio. Registre o motivo de validade ou limitação, para que outra pessoa reproduza a decisão.
3. **Protocolo e recibos dos casos novos**, com fontes/capturas fixadas, gabarito, dados por par e tentativa, métricas reconciliadas, CI e artefatos acessíveis ao revisor. Mantenha dados privados em localização autorizada e publique apenas recibos e agregados adequados ao repositório.
4. **Resumo para o go-live** em português simples. Liste o que passou, o que falhou, o que ficou sem evidência suficiente e qual decisão depende disso. Inclua preço somente quando observado. Preserve os resultados negativos e não mude o escopo de uma promessa depois de ver os resultados.

Formato mínimo de uma linha de reconciliação:

```text
rota | entrada/modo | comando/versão | OS/shell/harness/modelo
| origem da prova (SHA, pacote, run/attempt, artifact, digest)
| casos/pares | acerto nativo/Lean | input nativo/Lean | output nativo/Lean
| total nativo/Lean | chamadas/recall/retry | resultado | limite | lacuna exata
```

Use CI focada e provas hospedadas quando necessário. Trabalhe numa branch isolada, respeite `AGENTS.md` e pare para review no PR. O escopo aqui é evidência do runtime entregue. Achados de produto devem permanecer reproduzíveis e vinculados ao caso que falhou. Merge, tag, publicação, alteração de comportamento da main e promoção de pesquisa ficam para decisão posterior.

[Matriz inicial e fontes](LEAN-080-MODEL-UTILITY-MATRIX.md) · [Prompt para o Astra](LEAN-080-ASTRA-PROMPT.md)
