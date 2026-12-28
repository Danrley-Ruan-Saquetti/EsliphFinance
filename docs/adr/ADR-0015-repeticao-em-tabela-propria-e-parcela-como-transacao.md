---
status: proposed
date: 2026-12-28
scope: [server/src/domain/transaction, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0059, RN-0060, RN-0063, RN-0064, RN-0065, RN-0066, RN-0101, RN-0197, RNF-0008, ADR-0009, ADR-0011, ADR-0014]
revisit-when: Uma regra passar a permitir que a quantidade de parcelas mude depois da criação, ou o join com a repetição aparecer como gargalo medido na listagem de Transações.
---

# ADR-0015 — Repetição em tabela própria, com cada parcela gravada como Transação

## Contexto

A RN-0060 dá à repetição da _Transação_ dois **tipos**. O "Parcelas" gera todas as _Transações_ na criação, vinculadas e identificadas pelo número da parcela e pelo total (RN-0064). O "Padrão" é indefinido, e as ocorrências só são gravadas quando editadas ou efetivadas (RN-0063), então ele precisa de um lugar para a configuração que não seja uma _Transação_.

Esta decisão nasceu com o "Parcelas" (LIPH-84). O "Padrão" (LIPH-87), o escopo de edição e de exclusão da série (RN-0066), a antecipação (RN-0068) e o encerramento das repetições da _Conta_ (RN-0110) vêm depois, e todos partem de "quais _Transações_ são desta repetição".

A parcela é uma _Transação_ como as outras: tem **data**, **valor** e **situação** próprios, compõe o saldo, entra na _Fatura_ e recebe _Estorno_. A parcela pode ser excluída, e as que ficam continuam identificadas pelo total original.

## Alternativas consideradas

1. **Só colunas em `transactions`.** Um id de grupo, o número e o total em cada parcela, sem tabela de repetição. É a mais simples para o parcelamento: nenhum `join`, e a exclusão da última parcela não deixa nada para trás. Descartada porque o id do grupo não teria chave estrangeira nem dono, o total ficaria repetido em cada linha, e a repetição "Padrão" criaria a tabela de qualquer forma, deixando dois vínculos diferentes para a mesma pergunta.
2. **Uma linha só com a compra, e as parcelas calculadas na leitura.** Não grava N linhas. Descartada porque contradiz a RN-0064, que gera _Transações_: o saldo, a _Fatura_, a efetivação, a edição e o _Estorno_ teriam de tratar uma parcela que não existe no banco.
3. **Tabela `recurrences`, e cada parcela como linha de `transactions` que a referencia.** Escolhida.

## Decisão

A repetição é a entidade `Recurrence`, gravada em `recurrences` com o dono, o tipo (`standard` ou `installments`) e `installment_count`, nulo no tipo "Padrão". A parcela é uma linha de `transactions` com `recurrence_id`, que tem chave estrangeira para `recurrences`, e `installment_number`. Um índice único sobre as duas colunas impede a parcela repetida e atende à busca das parcelas de uma repetição.

O total mora só em `recurrences.installment_count`. O `DrizzleTransactionsRepository` o traz por `left join`, e a entidade `Transaction` o recebe no Value Object `Installment` (`recurrenceId`, `number`, `total`), nulo na _Transação_ que não é parcela.

A repetição e as parcelas são gravadas na mesma `UnitOfWork` (RNF-0008).

O enum tem os dois tipos da RN-0060. A configuração da repetição "Padrão" e o cálculo das suas ocorrências estão no ADR-0018.

## Consequências

### O que se ganha

- O saldo, a _Fatura_, a efetivação, a edição, a exclusão e o _Estorno_ valem para a parcela sem código novo.
- O vínculo tem integridade no banco, e o total não pode divergir entre as parcelas.
- A repetição "Padrão" acrescenta colunas a `recurrences` e usa o mesmo `recurrence_id`, com `installment_number` nulo.

### O que se aceita perder

- Toda leitura de _Transação_ faz um `left join` pela chave primária de `recurrences`. O custo não foi medido.
- A exclusão de todas as parcelas, uma a uma, deixa a linha de `recurrences` sem nenhuma _Transação_. Ela não aparece em nenhuma rota. A exclusão com escopo (LIPH-89) é quem pode removê-la.
- `installment_count` é nulo conforme o tipo, e quem garante a combinação é a entidade, não uma restrição do banco.
