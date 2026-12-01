# Como se contribui

## O ciclo

1. **A regra antes do código.** Comportamento novo começa por um requisito com
   ID em `docs/requirements/`. Se a regra não existe e ninguém sabe qual é,
   registre uma `DA-nnnn` em `docs/open-decisions.md` e siga com o que tem
   regra, sem chutar a resposta da DA.
2. **Teste citando o ID** do requisito que ele cobre — é a citação que liga a
   regra à prova.
3. **Implementação mínima.** O que não tem requisito não é escopo.
4. **Commit citando o ID afetado.**
5. **A Definition of Done** (`docs/definition-of-done.md`) diz quando acabou.

## Onde a verdade mora

| Pergunta                                  | Artefato                     |
| ----------------------------------------- | ---------------------------- |
| O que é inviolável; para quem é o produto | `docs/charter/`              |
| O que um termo do domínio significa       | `docs/glossary.md`           |
| Qual é a regra de X                       | `docs/requirements/`         |
| Por que foi feito assim                   | `docs/adr/`                  |
| O que ainda não foi decidido              | `docs/open-decisions.md`     |
| O que se aceitou dever                    | `docs/decisions/debt/`       |
| O que está construído                     | `docs/reference/`, `docs/explanation/` |
| Como se faz X no código                   | `docs/how-to/`, `docs/tutorials/` |
| Quando está pronto                        | `docs/definition-of-done.md` |

Nenhuma dessas respostas é copiada para outro lugar. O plugin `kanon` decide em
qual desses artefatos um fato novo entra e o escreve no formato que o arquivo já
usa; ele orienta e relata o que conferiu, e não bloqueia nada.

## Quando alguém erra por falta de contexto

Falta uma linha em algum destes documentos. A correção é acrescentá-la — no
`CLAUDE.md` se for política de trabalho ou índice, no artefato onde o fato mora
se for regra.
