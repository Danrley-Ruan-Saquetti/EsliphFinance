# Faturas

> **Cobre** `server/src/domain/invoice` · **Requisitos** RF-0009 · RN-0020 · RN-0052 · RN-0053 · RN-0054 · RN-0093 · RN-0181 · RN-0182 · RN-0213 · RN-0214 · **Decisões** ADR-0013 · ADR-0016

A _Fatura_ junta os lançamentos de uma _Conta_ de cartão num período de fechamento. Este contexto cobre, por enquanto, o cálculo do **período** e da **data de vencimento** e a atribuição do lançamento à _Fatura_. A consulta, o **valor total** e a **situação** entram na T29, e o **pagamento**, na T30.

## Modelo

A entidade `Invoice` guarda o dono, a **conta**, o **período** (`InvoicePeriod`) e a **data de vencimento**. `Invoice.create` lança `InvariantError` quando o vencimento não é posterior à data de fechamento (RN-0181).

O value object `InvoicePeriod` tem o início e a data de fechamento, os dois inclusive, e lança `InvariantError` quando o início é posterior ao fechamento. `contains(date)` responde se a data está no período.

A _Fatura_ não guarda o **valor total**: ele é a soma dos lançamentos atribuídos e é calculado na consulta (ADR-0013).

## Período

`InvoicePeriod.containing(date, closingDay)` devolve o período que contém a data (RN-0053):

- o fechamento é o **dia de fechamento** do mês da data; se a data é posterior a ele, é o do mês seguinte. A data igual ao dia de fechamento fica na _Fatura_ corrente, e o dia seguinte vai para a próxima;
- o início é o dia seguinte ao fechamento do mês anterior.

O dia que o mês não tem vira o último dia do mês (RN-0020). Com fechamento no dia 31:

| Data | Período |
| ---- | ------- |
| 31/01/2027 | 01/01/2027 a 31/01/2027 |
| 28/02/2027 | 01/02/2027 a 28/02/2027 |
| 01/03/2027 | 01/03/2027 a 31/03/2027 |
| 29/02/2028 | 01/02/2028 a 29/02/2028 |

## Vencimento

`InvoicePeriod.dueDateFor(dueDay)` devolve a primeira ocorrência do **dia de vencimento** posterior à data de fechamento (RN-0181), com o mesmo ajuste ao último dia do mês (RN-0020). Quando o **dia de vencimento** é menor ou igual ao de fechamento, o vencimento cai no mês seguinte ao fechamento.

| Fechamento | Dia de vencimento | Vencimento |
| ---------- | ----------------- | ---------- |
| 03/12/2026 | 10 | 10/12/2026 |
| 10/12/2026 | 5 ou 10 | 05/01/2027 ou 10/01/2027 |
| 10/02/2027 | 31 | 28/02/2027 |
| 28/02/2027 | 30 | 30/03/2027 |

No último caso, o dia 30 em fevereiro vira 28/02, que não é posterior ao fechamento, e o vencimento passa para março.

## Atribuição do lançamento

O lançamento pertence à _Fatura_ da sua **conta** cujo período contém a sua **data** (RN-0052, RN-0053). A _Transação_ não guarda referência para a _Fatura_: trocar a **data** ou a **conta** já a põe na _Fatura_ certa (RN-0093).

A _Fatura_ é gravada quando o primeiro lançamento cai no seu período. `findOrOpenInvoice(invoicesRepository, account, date)`:

1. devolve `null` para a _Conta_ de grupo "Padrão", que não tem _Fatura_ (RN-0052);
2. devolve a _Fatura_ gravada cujo período contém a data, se houver. O período gravado da "Aberta" e das fechadas vale mesmo que o **dia de fechamento** da _Conta_ tenha mudado depois (RN-0182), e as posteriores são refeitas na alteração, como descrito abaixo;
3. senão, abre uma _Fatura_ com o período dos dias atuais da _Conta_ e o vencimento da RN-0181, e a grava.

O `CreateTransactionUseCase` chama `findOrOpenInvoice` em toda criação, uma vez por parcela quando a _Transação_ é parcelada (RN-0064), e o `EditTransactionUseCase`, quando a edição traz `accountId` ou `date`. Os dois gravam a _Fatura_ e a _Transação_ na mesma `UnitOfWork`, então a recusa da _Transação_ não deixa _Fatura_ gravada.

### Depois de alterar o dia de fechamento ou de vencimento

A alteração vale a partir da _Fatura_ seguinte à "Aberta" (RN-0182), e a "Aberta" é a que contém a data atual no fuso do _Usuário_ (RN-0090, RN-0129). Quando um dos dois dias muda, o `UpdateAccountUseCase` encontra a "Aberta", ou a grava com os dias anteriores, e chama `rescheduleInvoicesAfter`, que apaga as _Faturas_ posteriores e as abre de novo, com os dias novos, para as datas dos lançamentos que existem nelas. A "Aberta" e as fechadas não mudam. Tudo é gravado na mesma `UnitOfWork` da _Conta_. O porquê está no ADR-0016.

Com compra em 12 parcelas em 28/12/2026 e fechamento alterado do dia 10 para o 20 no mesmo dia, a "Aberta" continua de 11/12 a 10/01, e a parcela de 28/01 passa para a _Fatura_ de 21/01 a 20/02. Um lançamento em 15/01 ficaria na de 11/01 a 20/01 (RN-0213).

Quando o período calculado com o dia atual invade uma _Fatura_ gravada vizinha, ele é recortado por `InvoicePeriod.clampedBetween`: começa no dia seguinte ao fechamento da anterior (RN-0213), ou fecha no dia anterior ao início da seguinte (RN-0214). Com fechamento alterado do dia 10 para o 20 e a _Fatura_ de 11/11 a 10/12 gravada, uma compra em 15/12 abre a _Fatura_ de 11/12 a 20/12.

## Saldo

O lançamento em _Conta_ de cartão não afeta **saldo** (RN-0052): a _Conta_ de cartão não tem saldo (RN-0022), e `GET /accounts/:accountId/balance` responde `422 ACCOUNT_WITHOUT_BALANCE` para ela. Ver [Transações](transaction.md#saldo-da-conta).

## Persistência

A tabela `invoices` tem `account_id`, `period_start`, `closing_date` e `due_date`, as três datas do tipo `date`, sem horário (ADR-0012). As chaves estrangeiras apontam para `users` e `accounts`. O índice único `invoices_account_id_closing_date_unique`, em `(account_id, closing_date)`, impede duas _Faturas_ da mesma **conta** com o mesmo fechamento e atende às buscas por **conta** e data.

A porta `InvoicesRepository` tem `create`, `deleteManyStartingAfter` (as _Faturas_ que começam depois da data, para a alteração dos dias), `findByAccountIdAndDate` (a _Fatura_ que contém a data), `findLastClosingBefore` (a última que fecha antes da data) e `findFirstStartingAfter` (a primeira que começa depois dela). `findLastClosingBefore` e `findFirstStartingAfter` servem ao recorte.

Dois lançamentos simultâneos num período sem _Fatura_ tentam gravar a mesma _Fatura_, e o segundo responde 500 pelo índice único.

## O que ainda não existe

- A consulta e a listagem de _Faturas_, o **valor total** e a **situação** (RN-0054, RN-0055, RN-0090, RN-0093, RN-0196, RN-0058), que entram na T29.
- O **pagamento**, o **saldo devedor** e o **saldo anterior** (T30, T31).
