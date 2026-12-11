# Protocolo das lacunas 0.8.0 — congelado antes da inferência

## Base, busca e decisão

Autorização: pedido do usuário de 11 de dezembro de 2026 no PR draft #248.
Produto: `delivery/github-ready` / `v0.8.0`, commit
`624da70d48e601b9e602790db987ecf7e57284d3`. O tarball npm tem SHA-256
`e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.
Os 266 arquivos de `dist` do pacote são byte-idênticos ao build da fonte fixada.
Nenhuma implementação dos PRs de desenvolvimento entra na campanha.

A busca precedeu a criação deste lote. Os pareceres e dados em
[`docs/evidence/model-utility-080/reused`](../evidence/model-utility-080/reused)
registram PRs/discussões, tags, commits, logs, artifacts, recibos primários,
tentativas negativas e evidência downstream efetivamente consultados.

| Recorte encontrado | Decisão anterior ao lote novo |
| --- | --- |
| Corpus do pacote exato, #236 | Reaproveitar: 856 observações, todos os hashes, bytes, resultados e goldens reproduzidos; nenhuma nova campanha de preservação ou latência. |
| Kubernetes JSON R2 | Reaproveitar dez pares corretos, 473.010 → 147.960 tokens; oito replays e entrega do pacote publicado vinculam as apresentações. Não repetir cart/dispatch. Economia é do harness de observação sem ferramentas, não o total de uma sessão OpenCode. |
| Kubernetes R1 | Preservar erro semântico e aumento de output; não promover a economia de uma tarefa que não foi resolvida. |
| Docker #189 | Reaproveitar três respostas corretas sobre cabeçalhos/IDs, seis chamadas e payload publicado equivalente. Economia inconclusiva; testar somente a interpretação de estados/portas/ausência ainda sem prova. |
| OpenCode #163 | Preservar 12 pares agregados e regressões; não transferir PASS a 0.8.0. Faltam respostas e uso das tentativas descartadas, e summarize/adapter mudou. |
| GH/OpenHands | Reaproveitar entrega, respostas e totais Lean conhecidos; faltam braços off. Não contar como recall do modelo a recuperação executada pelo verificador. |
| Automáticos/estruturados/downstream | Reaproveitar preservação e transporte. Modelo determinístico local, bytes e tokenizer não fecham qualidade ou consumo total de uma inferência real. |

## O que o experimento mede

Harness **`frozen-observation-080-v1`**, Linux no GitHub Actions. É replay
semântico controlado da observação completa fixada. O pacote instalado produz
o texto do braço Lean; o braço native recebe os bytes originais. Os mesmos
system prompt, pergunta, configuração, ferramentas, seed e gabarito se aplicam
aos dois braços. Apenas a observação difere. Cada tarefa começa em conversa
nova. O modelo não recebe rótulo do braço nem gabarito.

Isto mede resolução dessas tarefas sobre essas apresentações. Não substitui
execução de um produtor, intervenção em um projeto real, transporte do OpenCode,
admissão de processo nativo ou economia total desses outros harnesses. As provas
de entrega reaproveitadas são declaradas separadamente. Nenhum hook ou proxy
novo é instalado como parte do produto.

O arquivo [`cases.json`](../evidence/model-utility-080/cases.json) fixa os casos,
os textos de ambos os braços, origem e hashes, replay instalado, pergunta,
gabarito e limitações. As funções públicas `filter`, `filterAutomatic`,
`filterStructured`, `summarize`, os renderizadores publicados e o CLI são
verificados antes da inferência. Uma representação diferente exige linha
própria; uma equivalência só cobre os bytes explicitamente comparados.

## Modelo, orçamento e calendário de execução

- Modelo: `nvidia/nemotron-3-ultra-550b-a55b:free`, provider `Nvidia`, endpoint
  oficial OpenRouter `/api/v1/chat/completions`, sem streaming ou fallback.
- Catálogo oficial retido em `endpoint-catalog.json`: uma rota gratuita Nvidia,
  ferramentas admitidas e cache implícito declarado indisponível.
- Temperatura 0, raciocínio solicitado desabilitado (`enabled:false`,
  `effort:none`), seed `1729 + repetição`, até 4.096 tokens gerados por chamada.
  O uso efetivamente devolvido é retido, inclusive reasoning e cache quando
  presentes. Campos ausentes permanecem desconhecidos.
- Três repetições por caso. AB/BA alterna pelo índice original do caso e pela
  repetição; a rotação da lista não altera a alternância. Os dois braços de um
  par são adjacentes. A lista gira sete posições entre repetições.
- Até três chamadas por tarefa, incluindo chamadas após recall e até duas novas
  tentativas dentro desse teto. Resposta errada recebe apenas pedido genérico de conferência;
  nenhum campo do gabarito é enviado ao modelo. Parada na primeira resposta
  integralmente correta. Após três chamadas, a tarefa continua falha/censurada.
- Sem retry HTTP. Qualquer rejeição do provedor, identidade trocada, consumo
  incompleto, preço não confirmado como zero ou prazo excedido interrompe o
  lote e preserva a tentativa. Nunca substituir erro por consumo zero.
- Espaçamento mínimo de 3,1 segundos entre inícios de requisições, uma chamada
  em voo, prazo de 90 segundos por chamada, teto de 600 chamadas e de 4 milhões
  de tokens conhecidos. Prazo de campanha: 6.200 segundos. O limite de tokens é
  checado depois de cada resposta; a última chamada pode excedê-lo e continua
  contabilizada. Preço máximo permitido no roteamento: zero.
- A credencial já usada pelo CI (`LEAN_OPENROUTER_NATIVE_TEST_KEY`) é acessível
  apenas à etapa de inferência. Ferramentas de recuperação recebem ambiente sem
  essa credencial. Nenhum segredo entra nos requests retidos ou artifacts.

O `plan.json` fixa os digests dos casos e do executor. O workflow executa o lote
somente no push marcado `[lean080-utility-live]`, nessa branch e na primeira
tentativa do run. Atualizar documentação/resultados não repete inferência.

## Recuperação e qualidade

As tarefas de summarize com informação além do cap incluem o registro RawStore
original e o footer real do pacote. A ferramenta de avaliação `recall` executa
o CLI instalado com o ID e, se solicitado, intervalo de linhas. Não entrega o
gabarito. Ambos os braços dispõem do mesmo esquema de ferramenta. Todas as
respostas da ferramenta e chamadas subsequentes ficam no recibo.

O juiz recebe apenas a resposta e o gabarito, sem braço. Exige o objeto JSON
completo, igualdade dos valores e tipos, ordem de arrays quando declarada e
ausência de chaves duplicadas. Admite um único fence JSON, sem texto externo.
Não há tolerância a perda de campo crítico. São reportados acerto inicial,
acerto ao limite, chamadas, recalls, novas tentativas e tempo.

## Contabilidade e critérios predeclarados

Cada tentativa preserva o request, response e receipt, com hash e generation ID.
Somar `prompt_tokens + completion_tokens = total_tokens` uma única vez por
chamada. Reasoning pertence ao output e cache ao input nesse recibo OpenRouter;
subcontagens não são somadas novamente. Esta regra não é aplicada cegamente aos
exports OpenCode históricos, cuja semântica foi verificada separadamente.
Uso conhecido de tentativa falha entra no subtotal; uso não informado torna a
contabilidade incompleta. Resultados após recall e retries nunca substituem o
custo das chamadas anteriores.

Para cada par, calcular `100 * (Lean - native) / native` para input, output e
total. Exibir primeiro input, input acumulado, output acumulado, total,
conclusão, chamadas e recuperação. Entrada inicial menor com total maior deve
aparecer explicitamente, inclusive quando a entrada acumulada aumenta depois
de recuperar o original.

| Estado do caso novo | Regra |
| --- | --- |
| PASS delimitado | Três pares completos, todos os braços resolvidos, contabilidade íntegra e total Lean estritamente menor em todos os pares. |
| FAIL de qualidade | Há par com native correto e Lean incorreto ao limite. Preservar todas as tentativas; não inferir causa sem análise. |
| FAIL econômico | Três pares íntegros/corretos e Lean sem economia em todos. Cada par regressivo também é apontado individualmente. |
| INCONCLUSIVO | Ganho muda de sinal, apenas alguns pares fecham, ambos os braços falham, ou a amostra não sustenta a regra acima. |
| BLOQUEADO/PARCIAL | Execução impedida, identidade/uso incompleto ou prova limitada a parte da cadeia. Dizer precisamente o que foi executado. |

Os resultados são por tarefa/representação/modelo/harness. Três repetições são
um recorte diagnóstico delimitado, sem inferência de prevalência, intervalo
populacional ou garantia universal. Mediana, mínimo/máximo e taxa de regressão
descrevem os pares; não se promove uma média agregada a aprovação de rotas que
falharam. Nenhum requisito muda depois de observar respostas.
