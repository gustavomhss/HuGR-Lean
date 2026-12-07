# Errata da declaração de preparação

O campo `liveOutcomeKnownToAuditor: false` de `preparation.json` **não é uma declaração válida de cegamento ao resultado agregado**. O resumo do resultado fornecido pelo lead já estava disponível. O timestamp de preparação, `2026-12-07T16:14:31.843732+00:00`, também é posterior ao término da campanha, `2026-12-07T16:11:49.505Z`.

A afirmação sustentada é: **as fontes e o algoritmo ficaram estáveis antes de abrir o ZIP live; o parser SSE é independente do runner; não houve avaliação semântica das respostas**. O auditor calcula contagens/STOP a partir dos arquivos, sem fixar o resultado observado no código. Os hashes da preparação permanecem iguais após a execução.

O arquivo original, seus pins e o recibo final são preservados sem alteração. Esta errata limita a alegação metodológica de preparação; não altera os bytes observados, a reconciliação contábil nem a qualificação CI realizada antes da inferência. A revisão semântica é uma atribuição separada e não está incluída neste parecer.
