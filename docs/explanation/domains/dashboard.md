# Painel

> **Cobre** `server/src/domain/dashboard` · **Requisitos** RF-0014 · RN-0010 · RN-0011 · RN-0021 · RN-0022 · RN-0025 · RN-0035 · RN-0047 · RN-0050 · RN-0077 · RN-0078 · RN-0079 · RN-0094 · RN-0099 · RN-0129 · RN-0134 · RN-0142 · RN-0143 · RN-0144 · RN-0204 · RN-0206 · RN-0207 · RN-0208 · RN-0209 · RN-0210 · RN-0211 · **Decisões** ADR-0012 · ADR-0018

O painel junta indicadores calculados sobre os registros dos outros contextos. Ele não tem entidade nem tabela: cada indicador é um caso de uso de leitura, com a sua rota em `/dashboard`. Hoje existem cinco: o **saldo consolidado**, o de receitas e despesas do mês, o da evolução mensal, o de gastos por _Categoria_ e a projeção de fluxo de caixa.

## Saldo consolidado

`GET /dashboard/consolidated-balance` devolve quanto o _Usuário_ tem hoje (RN-0078). `GetConsolidatedBalanceUseCase` soma os **saldos** das _Contas_ "Padrão" não arquivadas (RN-0077):

- **_Conta_ de cartão.** Fica fora, porque não tem **saldo** (RN-0022). O que se deve no cartão só diminui o consolidado quando a _Fatura_ é paga por uma _Conta_ somada.
- **_Conta_ arquivada.** Fica fora, mesmo que o **saldo** dela não seja zero. Na _Transferência_ entre ela e uma _Conta_ somada, conta só o lado da _Conta_ somada.
- **"Previstas".** Ficam fora, como no **saldo** de cada _Conta_ (RN-0050).

Quem não tem nenhuma _Conta_ que entre na soma recebe zero.

O cálculo é o `calculateSettledBalance` do contexto de transações, o mesmo do progresso da _Meta_, chamado uma vez com todas as _Contas_ da soma. Ele compõe as mesmas parcelas que o `balance` de `GET /accounts/:accountId/balance`, então o consolidado é igual à soma dos **saldos** que o app mostra. Ver [Saldo da Conta](transaction.md#saldo-da-conta).

São cinco consultas, qualquer que seja o número de _Contas_: a lista das _Contas_ e uma soma para cada parcela do **saldo**. Chamar o cálculo uma vez por _Conta_ custaria quatro consultas para cada uma. Nenhuma medição foi feita.

## Receitas e despesas do mês

`GetMonthlyTotalsUseCase` devolve quatro valores do mês selecionado (RN-0142):

| Total | Efetivado (`settled`) | Previsto (`planned`) |
| ----- | --------------------- | -------------------- |
| Receitas (`income`) | _Transações_ "Receita" "Efetivadas" | _Transações_ "Receita" "Previstas" e _Ocorrências_ não gravadas |
| Despesas (`expenses`) | _Transações_ "Despesa" "Efetivadas", menos os _Estornos_ | _Transações_ "Despesa" "Previstas" e _Ocorrências_ não gravadas |

O que decide o mês é a **data** de cada lançamento, do primeiro ao último dia, inclusive. Na _Conta_ de cartão também: a compra conta no mês dela, e não no da _Fatura_.

- **_Ocorrência_ não gravada.** Ela é "Prevista" em todas as regras (RN-0204), e por isso entra no previsto, mesmo num mês passado. A _Transação_ que deu origem à _Repetição_ está gravada e não é contada de novo.
- **_Estorno_.** Abate as despesas no mês da **data** dele, que pode ser outro que o da compra, e nunca entra em receitas (RN-0099). Só a despesa "Efetivada" tem _Estorno_, então ele sai do efetivado. O mês que só tem o _Estorno_ de uma compra anterior fica com o total de despesas negativo.
- **_Conta_ arquivada.** Os lançamentos dela continuam nos totais, porque o arquivamento preserva o histórico (RN-0025). É o contrário do **saldo consolidado**, que a deixa fora (RN-0077).
- **_Transferência_ e ajuste de saldo.** Ficam fora (RN-0047, RN-0134). A _Transferência_ não é "Receita" nem "Despesa", e o **ajuste de saldo** mora em outra tabela, que o caso de uso não lê.

## Evolução mensal

`GET /dashboard/monthly-evolution` devolve as receitas e as despesas do mês corrente e dos 5 anteriores (RN-0144, RN-0210), do mais antigo ao corrente. O mês corrente é o do fuso do _Usuário_ (RN-0129), e a rota não recebe parâmetro. O mês sem lançamento aparece zerado, então a série tem sempre seis itens, cada um no formato das [receitas e despesas do mês](#receitas-e-despesas-do-mês).

`GetMonthlyEvolutionUseCase` usa os mesmos critérios de soma, e a composição do _Estorno_ e das _Ocorrências_ com o que está gravado é a mesma função, `composeMonthlyTotals`. O mês corrente entra inteiro, até o último dia.

## Gastos por Categoria

`GET /dashboard/category-spending` devolve as despesas do mês selecionado agrupadas por _Categoria_, separando o efetivado (`settled`) do previsto (`planned`) (RN-0143). `GetCategorySpendingUseCase` segue os mesmos critérios das [receitas e despesas do mês](#receitas-e-despesas-do-mês): a mesma **data** decide o mês, as mesmas _Ocorrências_ entram no previsto (RN-0204), e a _Transferência_, o **ajuste de saldo** e as receitas ficam fora. Por isso a soma dos gastos de todas as _Categorias_ é igual ao total de despesas do mês, no efetivado e no previsto.

- **Subcategoria.** A lista traz só as _Categorias_ raiz. O gasto de cada uma já inclui o das subcategorias, que vêm detalhadas em `subcategories` (RN-0211). O que foi lançado direto na raiz é a diferença entre os dois, e somar `subcategories` ao gasto da raiz contaria o mesmo valor duas vezes.
- **_Estorno_.** Abate a _Categoria_ da _Transação_ estornada, no mês da **data** do _Estorno_ (RN-0099). Se a _Categoria_ da _Transação_ mudar, o _Estorno_ a acompanha. O mês que só tem o _Estorno_ de uma compra anterior fica com o gasto da _Categoria_ negativo.
- **_Categoria_ sem movimento.** Não aparece. A que teve a despesa toda estornada no mês aparece com zero.
- **Itens arquivados.** O gasto da _Categoria_, da subcategoria e da _Conta_ arquivadas continua aparecendo, porque o arquivamento preserva o histórico (RN-0035, RN-0025). Cada _Categoria_ sai com o `archivedAt`.

A ordem é a de `GET /categories`, a de criação. Nenhuma regra pede outra, e o app pode reordenar.

## O mês selecionado

As rotas de receitas e despesas e de gastos por _Categoria_ recebem `month` em `AAAA-MM`. Sem ele, vale o mês corrente no fuso do _Usuário_ (RN-0129): às 23h59 de 31/12 em Brasília ainda é dezembro, embora em UTC já seja janeiro. A resposta traz o mês usado, para o app não ter de o deduzir.

Com o mês informado, o fuso não muda nada: a **data** do lançamento é de calendário, sem horário (ADR-0012).

## Onde a soma acontece

Nas receitas e despesas do mês, as _Transações_ e os _Estornos_ são somados no banco, por `TransactionsRepository.sumIncomeAndExpensesByOwnerId` e `RefundsRepository.sumAmountsByOwnerId`, e o caso de uso não carrega os lançamentos do mês. As _Ocorrências_ não estão no banco (ADR-0018): o caso de uso as calcula a partir das _Repetições_ e soma o resultado ao previsto.

Na evolução mensal, o banco soma a janela inteira agrupada por mês, por `TransactionsRepository.sumIncomeAndExpensesPerMonthByOwnerId` e `RefundsRepository.sumAmountsPerMonthByOwnerId`, e as _Repetições_ são lidas uma vez. O número de consultas não cresce com o número de meses. Nenhuma medição foi feita.

Nos gastos por _Categoria_, o banco também soma, agrupando pela **categoria** da _Transação_: `TransactionsRepository.sumExpensesPerCategoryByOwnerId` e `RefundsRepository.sumAmountsPerCategoryByOwnerId`. A função `sumExpensesByCategory`, do contexto de transações, junta as duas somas às _Ocorrências_, e é a mesma do [consumo do _Orçamento_](budget.md#consumo-do-mês). O caso de uso sobe o gasto das subcategorias para a raiz, com as _Categorias_ do _Usuário_ carregadas uma vez. O número de consultas não cresce com o número de _Categorias_. Nenhuma medição foi feita.

As somas ficam nas portas do contexto de transações, que é o dono das tabelas. O painel não tem porta própria.

## Projeção de fluxo de caixa

`GET /dashboard/cash-flow-projection` devolve o `consolidatedBalance` de hoje e, em `months`, o `projectedBalance` ao fim de cada um dos 6 meses que começam no corrente, no fuso do _Usuário_ (RN-0206, RN-0129). Cada saldo acumula os anteriores e parte do **saldo consolidado** (RN-0207), calculado por `calculateConsolidatedBalance`, o mesmo da rota dele.

| O que entra | Quando | Regra |
| ----------- | ------ | ----- |
| _Transações_ "Previstas" das _Contas_ somadas no consolidado | no mês da **data** | RN-0079 |
| _Ocorrências_ não gravadas dessas _Contas_ | no mês da data de cada uma | RN-0079, RN-0204 |
| **Saldo devedor** positivo de cada _Fatura_, como saída | no mês da **data de vencimento** | RN-0208 |

- **Data passada.** A "Prevista" e a _Ocorrência_ com data anterior ao mês corrente entram nele, como no **saldo projetado** da _Conta_: continuam "Previstas" até a efetivação.
- **_Contas_ somadas.** Só o que muda o consolidado muda a projeção. A _Transferência_ entre duas _Contas_ somadas se anula, e na que tem uma _Conta_ arquivada numa ponta conta só o lado da somada (RN-0077).
- **Cartão.** Os lançamentos não entram um a um (RN-0209), só pelo **saldo devedor** da _Fatura_, inclusive o da _Conta_ de cartão arquivada. O valor sai de `summarizeInvoices`, a mesma função da consulta de _Faturas_.
- **_Fatura_ vencida.** Se há uma seguinte, a dívida já está no **saldo anterior** dela (RN-0094) e a vencida não conta. Sem seguinte, ela conta quando o vencimento é do mês corrente; a de mês anterior fica fora, de forma provisória (DA-0045).
- **Crédito na _Fatura_.** O **saldo devedor** negativo não vira entrada (DA-0046).
- **_Ocorrência_ de cartão sem _Fatura_.** Não entra: a _Fatura_ do período só existe quando um lançamento gravado cai nela (DA-0020).

As "Previstas" vêm de `TransactionsRepository.findPlannedByAccountIds` numa consulta, e as _Ocorrências_ são contadas por `Recurrence.sumOccurrencesFor`, sem materializar nenhuma. As _Faturas_ custam consultas para cada _Conta_ de cartão. Nenhuma medição foi feita.

## O que ainda não existe

- As _Transações_ "A classificar" à parte nos gastos por _Categoria_ (RN-0165). Elas nascem da importação, que ainda não existe; hoje toda despesa tem **categoria** (RN-0042).
