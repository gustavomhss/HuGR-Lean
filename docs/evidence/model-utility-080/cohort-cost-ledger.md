# Contabilidade de todas as coortes

Cada linha mantém um modelo e uma configuração de inferência. A seleção primária é congelada antes do Muse; todos os custos anteriores continuam aqui. Não se combinam repetições, comparações ou percentuais entre linhas.

| Coorte | Modelo / provedor | Configuração | Casos primários / casos do plano | Chamadas / gerações | Entrada conhecida | Saída conhecida | Total conhecido | Uso desconhecido | Pares válidos |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| nemotron | nvidia/nemotron-3-ultra-550b-a55b:free / Nvidia | nemotron-nvidia-disabled-reasoning-seeded-v1 | 2 / 62 | 241 / 238 | 254.681 + ? | 21.974 + ? | 276.655 + ? | 3 | 75 |
| muse-rejected | meta/muse-ember-1.1:free / Meta | muse-meta-disabled-reasoning-v1 | 0 / 62 | 1 / 0 | 0 + ? | 0 + ? | 0 + ? | 1 | 0 |
| muse | meta/muse-ember-1.1:free / Meta | muse-meta-mandatory-reasoning-default-v1 | 62 / 62 | 414 / 414 | 573.549 | 388.447 | 961.996 | 0 | 186 |

Uso desconhecido não é zero. Em particular, o HTTP400 da configuração Muse rejeitada não pode ser somado ao efeito pareado da configuração Muse válida como se fossem a mesma tarefa. O total completo da campanha continua desconhecido enquanto essas tentativas não tiverem usage.

O JSON guarda raciocínio e cache como subcontagens, além do custo monetário informado. Raciocínio já incluído em completion_tokens não é somado novamente. Não há percentual global de economia entre modelos.
