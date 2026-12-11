# Provas locais de preservação

Os [recibos e hashes](index.json) registram testes determinísticos com mutações
deliberadas, seguidos pela restauração exata das fontes. Não são chamadas de
modelo nem provas de economia. Os hashes dos fontes restaurados correspondem à
implementação inicial deste candidato; o CI e a inferência têm recibos próprios.

| Mudança | Mutação rejeitada | Prova retida |
| --- | --- | --- |
| Eventos | Reintroduzir o marcador `=` da versão publicada | [Recibo](events-mutation.json), [falha esperada](events-mutation.log), [restauração](events-restored.log) |
| Colisão JSON | Desativar o guard sobre as referências efetivamente emitidas | [Recibo](json-mutation.json), [falha esperada](json-mutation.log), [restauração](json-restored.log) |
| ESLint foreground | Voltar a remover o newline final | [Recibo com stdout dos dois processos](eslint-mutation.json) |
| Busca no recall | Remover o limite de bytes, normalizar CRLF ou ignorar diferenças de caixa | [Três mutações e restauração](recall-find-mutations.json) |

O recibo JSON original cita `mutation.log` e `restored.log`; aqui esses arquivos
foram preservados como `json-mutation.log` e `json-restored.log` para evitar colisão
de nomes. Os conteúdos dos recibos e logs foram mantidos. A mutação de eventos
foi executada novamente para gerar arquivos duráveis; a primeira execução havia
sido observada apenas no stdout da sessão.
