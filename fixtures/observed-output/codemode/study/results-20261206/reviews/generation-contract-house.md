# Independent House finding — frozen generation contract

Reviewer: `/root/dr_house_continuation_review`, the Dr. House adversarial review agent. This is an attributed agent assessment, not human grading or an endorsement by the named real person.

Scope: the frozen generation prompt/parser and the generation shapes described by the root. No final answers or costs were read for this assessment. The JSON snippets below illustrate the schema ambiguity; they are not transcriptions of model answers inspected by this reviewer.

Frozen study manifest: `3f34fe7cecbe843d3550879c931b2ef6807d84401f07719b0f9c5c718c68f497`.

Frozen pins: `cd5d77087b00930c72bf264d974b3f4599e8636bc223e747469ff6e4a9efc85f`.

Execution harness SHA-256: `217d632d272a90611e78cd89e3bf5b65b230cc0a38b6aafd2ac4694f63ad4a2a`.

Main protocol SHA-256: `0151b7ac86fb32d3114a5148c3583bae1eaa8a13e112b1f5f3d3f8b3c842bd9d`.

## Original assessment, preserved verbatim

**Sim, o contrato do gerador está materialmente subespecificado. Concordo em completar a matriz congelada, sem reparos, retries ou mudança do parser, e limitar expressamente as conclusões sobre Code Mode.**

### O problema é de especificação

A frase:

> “answer containing only a nonempty code string”

admite naturalmente:

```json
{"answer":"async () => { ... }","limitations":[]}
```

O parser exige algo mais específico:

```json
{"answer":{"code":"async () => { ... }"},"limitations":[]}
```

O prompt não diz que `answer` deve ser um **objeto com a propriedade `code`**. O descriptor oficial descreve os argumentos da ferramenta, mas não resolve inequivocamente esse envelope externo criado pelo estudo. A gramática exata aparece no protocolo e no parser, porém não foi integralmente comunicada ao gerador.

Portanto, uma resposta rejeitada nesse formato pode ser compatível com uma interpretação razoável da instrução recebida. **Essa falha de especificação da interface de geração passou pela nossa revisão anterior.** O parser continua funcionando conforme congelado; isso não elimina o problema de método.

### Não vejo razão obrigatória para interromper agora

O protocolo já trata formato inválido como falha ordinária, com execução omitida e pedido final fixo. Pelo que foi descrito, não surgiu nenhum dos hard stops: mudança de identidade, custo desconhecido, violação de rota, perda de evidência ou problema de encerramento.

Completar o orçamento declarado preserva a observação integral desse workflow. Interromper apenas porque apareceram rejeições de formato introduziria uma nova decisão de parada após observar resultados. **Não reinterpretar strings, acrescentar o campo `code`, corrigir o prompt ou repetir esses slots durante esta matriz.**

### Como restringir as conclusões

Na publicação, separar explicitamente:

- **Rejeição pelo contrato do harness:** geração não admitida pelo parser; o programa não chegou ao executor nesses slots.
- **Execução oficial:** comportamento do Code Mode somente onde um programa foi efetivamente executado.
- **Resposta final e custo:** aplicar os critérios congelados e contabilizar todas as etapas previstas, inclusive as que receberam erros.

As rejeições podem demonstrar que **esta configuração de orquestração não completou a tarefa**. Não demonstram incapacidade do executor oficial, incapacidade de gerar um programa útil ou superioridade de Lean sobre uma integração Code Mode adequadamente especificada.

Os totais completos continuam sendo medições válidas do custo incorrido por esta configuração. Porém, economia ou desempenho comparativo contra um braço prejudicado por esse contrato não qualificam a diferenciação de produto. A comparação contemporânea **Lean versus original** continua separadamente avaliável; o braço Code Mode precisa carregar essa limitação material, sem exclusão retrospectiva dos slots rejeitados.

Minha recomendação é registrar a descoberta agora como nota datada de interpretação, preservar os bytes congelados e concluir a matriz sob as regras existentes. Esta avaliação usa o texto do contrato e a descrição dos receipts fornecida pelo root; não examinei respostas finais nem custos.

## Subsequent event reported by the root

After the assessment above, and before this document was sealed, the root reported an independent hard stop at the 16th planned native submission: the final Code Mode request for case 4 had native-backend cleanup/unqualified-observation failure. The root reported that the remaining 16 planned submissions were unattempted, that there was no format-driven operator stop, and that the matrix would not be resumed.

This is a root-reported chronology note, not an independently diagnosed cleanup cause or a semantic grade. It supersedes the earlier assumption that no hard stop had yet occurred. The recommendation to complete the fixed matrix was explicitly subject to its existing hard-stop rules; it did not authorize continuing after an unqualified observation or cleanup failure. Any complete-cost or complete-matrix statement now requires the final evidence and cannot be inferred from that earlier conditional recommendation.

No final answer or cost was inspected while writing or sealing this artifact. Independent final grading remains a separate subsequent task. No source, prompt, parser, model request or historical result was changed by this assessment.
