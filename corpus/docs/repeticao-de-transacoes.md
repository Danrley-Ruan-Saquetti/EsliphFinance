---
id: repeticao-de-transacoes
title: Repetir uma Transação - repetição Padrão, frequências e escopo de edição
type: concept
surface: app
tags: [repetir, repetição, recorrente, transação recorrente, frequência, mensal, semanal, data final, feriado, dia 31, editar ocorrência, somente esta, esta e as futuras, todas]
entities: [Repetição, Ocorrência, Escopo de edição da série, Transação, Parcelamento]
language: pt-BR
---

# Repetir uma Transação: repetição Padrão, frequências e escopo de edição

No EsliphFinance, uma Transação pode ser marcada para repetir. A repetição tem dois tipos:

- "Padrão": a Transação se repete numa frequência, sem quantidade definida.
- "Parcelas": o valor é dividido numa quantidade definida de parcelas.

## Repetição do tipo Padrão

A repetição "Padrão" não tem fim definido. Uma data final é opcional.

É preciso escolher uma frequência:

| Frequência |
| --- |
| Diária |
| Dias da Semana |
| Fim de Semana |
| Semanalmente |
| A cada 2 semanas |
| A cada 4 semanas |
| Mensalmente |
| Fim do mês |
| A cada 2 meses |
| A cada 3 meses |
| A cada 4 meses |
| A cada 6 meses |
| Anualmente |

- "Dias da Semana" repete de segunda a sexta-feira, inclusive nos feriados.
- "Fim de Semana" repete no sábado e no domingo.
- Quando o mês não tem o dia da repetição, a ocorrência cai no último dia daquele mês, e as seguintes mantêm o dia original. Por exemplo, uma repetição mensal no dia 31 cai no dia 30 em abril e volta ao dia 31 em maio.

As próximas ocorrências de uma repetição "Padrão" contam como Transações "Previstas" em todas as regras do app.

## Editar ou excluir uma ocorrência

Ao editar ou excluir uma ocorrência da repetição, a pessoa escolhe o alcance da mudança:

| Escopo | Alcance |
| --- | --- |
| Somente esta | Só a ocorrência escolhida. |
| Esta e as futuras | A ocorrência escolhida e as seguintes. |
| Todas | Todas as ocorrências da série. |

Uma ocorrência editada sozinha vira uma exceção: as mudanças feitas depois na série não sobrescrevem essa ocorrência.
