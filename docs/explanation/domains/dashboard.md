# Painel

> **Cobre** `server/src/domain/dashboard` · **Requisitos** RF-0014 · RN-0010 · RN-0011 · RN-0047 · RN-0099 · RN-0129 · RN-0134 · RN-0142 · RN-0204 · **Decisões** ADR-0012 · ADR-0018

O painel junta indicadores calculados sobre os registros dos outros contextos. Ele não tem entidade nem tabela: cada indicador é um caso de uso de leitura, com a sua rota em `/dashboard`. Hoje existe um, o de receitas e despesas do mês.

## Receitas e despesas do mês

`GetMonthlyTotalsUseCase` devolve quatro valores do mês selecionado (RN-0142):

| Total | Efetivado (`settled`) | Previsto (`planned`) |
| ----- | --------------------- | -------------------- |
| Receitas (`income`) | _Transações_ "Receita" "Efetivadas" | _Transações_ "Receita" "Previstas" e _Ocorrências_ não gravadas |
| Despesas (`expenses`) | _Transações_ "Despesa" "Efetivadas", menos os _Estornos_ | _Transações_ "Despesa" "Previstas" e _Ocorrências_ não gravadas |

O que decide o mês é a **data** de cada lançamento, do primeiro ao último dia, inclusive. Na _Conta_ de cartão também: a compra conta no mês dela, e não no da _Fatura_.

- **_Ocorrência_ não gravada.** Ela é "Prevista" em todas as regras (RN-0204), e por isso entra no previsto, mesmo num mês passado. A _Transação_ que deu origem à _Repetição_ está gravada e não é contada de novo.
- **_Estorno_.** Abate as despesas no mês da **data** dele, que pode ser outro que o da compra, e nunca entra em receitas (RN-0099). Só a despesa "Efetivada" tem _Estorno_, então ele sai do efetivado. O mês que só tem o _Estorno_ de uma compra anterior fica com o total de despesas negativo.
- **_Transferência_ e ajuste de saldo.** Ficam fora (RN-0047, RN-0134). A _Transferência_ não é "Receita" nem "Despesa", e o **ajuste de saldo** mora em outra tabela, que o caso de uso não lê.

## O mês selecionado

A rota recebe `month` em `AAAA-MM`. Sem ele, vale o mês corrente no fuso do _Usuário_ (RN-0129): às 23h59 de 31/12 em Brasília ainda é dezembro, embora em UTC já seja janeiro. A resposta traz o mês usado, para o app não ter de o deduzir.

Com o mês informado, o fuso não muda nada: a **data** do lançamento é de calendário, sem horário (ADR-0012).

## Onde a soma acontece

As _Transações_ e os _Estornos_ são somados no banco, por `TransactionsRepository.sumIncomeAndExpensesByOwnerId` e `RefundsRepository.sumAmountsByOwnerId`, e o caso de uso não carrega os lançamentos do mês. As _Ocorrências_ não estão no banco (ADR-0018): o caso de uso as calcula a partir das _Repetições_ e soma o resultado ao previsto.

As somas ficam nas portas do contexto de transações, que é o dono das tabelas. O painel não tem porta própria.

## O que ainda não existe

- O **saldo consolidado** (RN-0077, RN-0078).
- Os gastos por _Categoria_ (RN-0143).
- A evolução mensal (RN-0144).
