# Correções de utilidade após a validação da versão 0.8.0

## Escopo e identidade

Este candidato parte de `624da70d48e601b9e602790db987ecf7e57284d3`. É uma alteração
posterior à versão publicada, sem nova versão, tag ou publicação automática.
O [diagnóstico do PR #248](https://github.com/gustavomhss/HuGR-Lean/pull/248), fixado
em `fc19ab2459ccaf0d40ac6f663a9174f25298563b`, permanece a referência imutável.
Nenhuma implementação dos PRs de pesquisa entra neste candidato.

As quatro mudanças são: emitir todos os eventos como linhas completas; preservar
o JSON original quando um literal coincide com uma referência emitida; preservar
o newline de ESLint foreground; permitir busca literal limitada no original
recuperável. A busca é uma opção do recall existente. Não muda a captura, a
ativação nativa, o armazenamento ou a política de autorização do chamador.

## Casos congelados antes da inferência

| Ordem | Caso | Objetivo |
| ---: | --- | --- |
| 1 | `structured-events` | Verificar a contagem e ordem de todas as ocorrências na nova apresentação. |
| 2 | `native-curl-json-lexemes` | Verificar a contenção da colisão, com passagem original exata. |
| 3 | `native-eslint-foreground` | Verificar passagem original exata quando a única redução anterior era um newline. |
| 4 | `summarize-shell-recall` | Medir recuperação limitada de evidência omitida. |
| 5 | `summarize-read-recall` | Medir recuperação limitada de evidência omitida. |
| 6 | `summarize-webfetch-recall` | Medir recuperação limitada de evidência omitida. |
| 7 | `profile-eslint` | Controle do perfil explícito, que deve continuar intacto. |
| 8 | `structured-table` | Controle de outra apresentação estruturada. |
| 9 | `native-curl-json-no-collision` | Controle novo derivado do mesmo JSON, trocando somente o literal de item `@1` por `@99`, que não coincide com uma referência emitida. |
| 10 | `structured-events-published` | Diagnóstico com Muse da apresentação publicada; o FAIL anterior foi observado com Nemotron. |
| 11 | `native-curl-json-lexemes-published` | Mesmo diagnóstico para a apresentação publicada de curl. |

Os casos 1–8 e 10–11 conservam as perguntas e os gabaritos da auditoria. O caso 9
conserva a pergunta e muda somente o literal correspondente no original e no
gabarito, registrando essa derivação antes da coleta. O renderizador recebe
somente a observação, nunca a pergunta ou o gabarito. O termo de busca é escolhido
pelo modelo a partir da tarefa e da observação; o executor não escolhe uma faixa
a partir da resposta esperada.

O gerador registra hashes de originais, apresentações, perguntas, gabaritos,
arquivos executados e pacotes instalados. As apresentações publicadas são
reproduzidas pelo tarball npm cujo SHA-256 é
`e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.
As apresentações candidatas saem do pacote construído e instalado pelo CI.
Recibos de recuperação retidos só são reutilizados enquanto válidos. Caso seja
necessário um novo recibo, o RawStore real armazena o mesmo texto, e a nova
identidade é declarada no manifesto antes da inferência.

## Comparação e limites

Cada caso tem três pares desligado/ligado em sessões novas. A ordem dos braços
alterna e os casos giram sete posições a cada repetição, como no protocolo
anterior. Mesmo modelo, provider, pergunta, gabarito, ferramentas, limites e
configuração nos dois braços. Não se misturam os recibos de Nemotron, Muse
anterior e Muse deste candidato.

- Modelo: `meta/muse-ember-1.1:free`, provider Meta, sem fallback.
- Temperatura zero, `max_tokens=4096`; `seed` e `reasoning` omitidos, usando o
  raciocínio obrigatório do provider. Contar o uso efetivo, inclusive quando
  exceder a janela pedida.
- Preço máximo zero por entrada, saída e requisição; custo reportado não zero ou
  desconhecido interrompe a coleta e preserva os recibos.
- Uma requisição simultânea, intervalo mínimo de 3,1 segundos, timeout de 90
  segundos por chamada e nenhum retry HTTP automático.
- No máximo três gerações por tarefa, incluindo pedidos de recuperação e novas
  tentativas de resposta. São 66 tarefas e no máximo 198 requisições.
- Limite de 750.000 tokens conhecidos e 2.700 segundos para a coleta. Qualquer
  interrupção é registrada; uso ausente continua desconhecido.

O executor reutiliza as funções auditadas de requisição, avaliação e execução de
tarefa do commit fixado. A extensão de ferramenta adiciona `find` literal ao
recall; `find` e `lines` são mutuamente exclusivos. Ela chama a CLI instalada sem
shell e registra argumentos, stdout/stderr, hashes e status. O protocolo e os
hashes do wrapper e do executor delegado identificam explicitamente essa
extensão. Não se afirma que o harness é idêntico ao da campanha anterior.

O A/B continua sendo inferência real sobre observações congeladas, incluindo
fixtures controladas. Não é uma nova campanha de ativação nativa nem prova de
economia da sessão inteira de todos os hosts. O smoke Linux separado verifica
preservação de ESLint na fronteira nativa instalada.

## Aceitação predeclarada

1. **Preservação:** testes de regressão, controles de passagem original e probes
   de mutação devem detectar a reintrodução dos defeitos. Contagem, ordem,
   lexemas, comandos, sinais e recuperação continuam sujeitos aos contratos
   existentes.
2. **Qualidade candidata:** três pares completos, ambos corretos, sem mudança
   de pergunta ou gabarito após observar respostas. Falhas de forma e falhas
   factuais são relatadas separadamente, sem reclassificar o avaliador depois.
3. **Economia:** só afirmar ganho quando o total de todas as chamadas até a
   conclusão for menor nas três repetições corretas. Sinais mistos são
   inconclusivos; qualidade perdida ou custo maior continuam explícitos.
4. **Contenção por identidade:** curl com colisão e ESLint foreground devem
   emitir exatamente o original. Essa é uma correção de comportamento, com
   redução de entrada zero. Variação de uso do modelo sobre prompts idênticos
   não vira uma alegação de economia do Lean.
5. **Controles:** comparar as apresentações não alteradas byte a byte. O controle
   curl sem colisão deve continuar preservando todos os lexemas. Os casos
   publicados 10–11 são diagnósticos separados, não resultados do candidato.

Somar uma vez o input e o output oficial de cada geração, incluindo erros,
recuperações e retries. Reasoning já incluído no output e cache já incluído no
input são subcontagens. Conservar todas as respostas, terminações por limite,
custos desconhecidos e tentativas incompletas. O avaliador não consulta o nome
do braço. CI verde prova a integridade e execução dos checks; o parecer de
qualidade/economia é apresentado separadamente, incluindo resultados negativos.

Depois da coleta, recontar os recibos brutos offline e publicar o resultado neste
PR de correção. O PR #248 e seus arquivos brutos permanecem inalterados.
