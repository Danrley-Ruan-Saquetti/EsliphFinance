# Faturas

> **Cobre** `server/src/domain/invoice` · **Requisitos** RF-0009 · RNF-0008 · RN-0010 · RN-0011 · RN-0020 · RN-0021 · RN-0023 · RN-0052 · RN-0053 · RN-0054 · RN-0055 · RN-0056 · RN-0057 · RN-0058 · RN-0090 · RN-0091 · RN-0092 · RN-0093 · RN-0094 · RN-0129 · RN-0181 · RN-0182 · RN-0195 · RN-0196 · RN-0204 · RN-0213 · RN-0214 · **Decisões** ADR-0013 · ADR-0016 · ADR-0017 · ADR-0018 · DA-0018 · DA-0019 · DA-0020 · DA-0023 · DA-0024

A _Fatura_ junta os lançamentos de uma _Conta_ de cartão num período de fechamento. Este contexto cobre o cálculo do **período** e da **data de vencimento**, a atribuição do lançamento à _Fatura_, o **pagamento**, a consulta, com o **saldo anterior**, o **valor total**, o **saldo devedor** e a **situação**, e o **limite disponível** da _Conta_.

## Modelo

A entidade `Invoice` guarda o dono, a **conta**, o **período** (`InvoicePeriod`) e a **data de vencimento**. `Invoice.create` lança `InvariantError` quando o vencimento não é posterior à data de fechamento (RN-0181).

O value object `InvoicePeriod` tem o início e a data de fechamento, os dois inclusive, e lança `InvariantError` quando o início é posterior ao fechamento. `contains(date)` responde se a data está no período.

A _Fatura_ não guarda o **valor total**: ele é a soma dos lançamentos atribuídos com o **saldo anterior**, e é calculado na consulta (ADR-0013). A **situação** também não é gravada: `statusOn(today, amountDue, paidAmount)` a deriva do período, do **saldo devedor** e do valor pago.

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

O _Estorno_ segue a mesma regra, com a data dele: ele pertence à _Fatura_ cujo período contém a **data** do _Estorno_, e não à da compra (RN-0058). Por isso o registro de um _Estorno_ também abre a _Fatura_ que faltar.

| Caso de uso | Quando abre a _Fatura_ |
| ----------- | ---------------------- |
| `CreateTransactionUseCase` | Em toda criação, pela **data** da _Transação_, uma vez por parcela quando ela é parcelada (RN-0064) |
| `EditTransactionUseCase` | Quando a edição traz `accountId` ou `date`, pela **data** resultante; com `accountId`, também pela **data** de cada _Estorno_, que acompanha a _Conta_ da despesa (RN-0095). Na edição da série, uma vez por _Transação_ alterada |
| `EditOccurrenceUseCase` | Quando a edição grava a _Ocorrência_ (RN-0063), pela **data** resultante |
| `SettleTransactionUseCase` | Quando a efetivação traz `date` (RN-0088) |
| `SettleOccurrenceUseCase` | Quando a efetivação grava a _Ocorrência_ (RN-0063), pela **data** resultante |
| `RegisterRefundUseCase` | Em todo registro, pela **data** do _Estorno_ (RN-0058) |

A criação já tem a _Conta_ em mãos e chama `findOrOpenInvoice`. Os outros usam `openInvoiceForEntry`, que lê a _Conta_ antes. Todos gravam a _Fatura_ e o lançamento na mesma `UnitOfWork`, então a recusa do lançamento não deixa _Fatura_ gravada.

### Depois de alterar o dia de fechamento ou de vencimento

A alteração vale a partir da _Fatura_ seguinte à "Aberta" (RN-0182), e a "Aberta" é a que contém a data atual no fuso do _Usuário_ (RN-0090, RN-0129). Quando um dos dois dias muda, o `UpdateAccountUseCase` encontra a "Aberta", ou a grava com os dias anteriores, e chama `rescheduleInvoicesAfter`, que apaga as _Faturas_ posteriores e as abre de novo, com os dias novos, para as datas dos lançamentos que existem nelas e para os [pagamentos antecipados](#a-qual-fatura-o-pagamento-pertence). A "Aberta" e as fechadas não mudam. Tudo é gravado na mesma `UnitOfWork` da _Conta_. O porquê está no ADR-0016.

O total das _Faturas_ refeitas acompanha os lançamentos, porque sai da **data** de cada um. O id delas muda, e consultar o id antigo responde `404`. Os _Estornos_ não entram na busca das datas porque a data deles não passa da atual (RN-0215), então caem na "Aberta" ou antes dela. A exceção é o _Usuário_ que registra o _Estorno_, passa para um fuso em que ainda é o dia anterior e altera os dias da _Conta_ justamente na virada do fechamento: a _Fatura_ desse _Estorno_ só volta a existir com outro lançamento no período.

Com compra em 12 parcelas em 28/12/2026 e fechamento alterado do dia 10 para o 20 no mesmo dia, a "Aberta" continua de 11/12 a 10/01, e a parcela de 28/01 passa para a _Fatura_ de 21/01 a 20/02. Um lançamento em 15/01 ficaria na de 11/01 a 20/01 (RN-0213).

Quando o período calculado com o dia atual invade uma _Fatura_ gravada vizinha, ele é recortado por `InvoicePeriod.clampedBetween`: começa no dia seguinte ao fechamento da anterior (RN-0213), ou fecha no dia anterior ao início da seguinte (RN-0214). Com fechamento alterado do dia 10 para o 20 e a _Fatura_ de 11/11 a 10/12 gravada, uma compra em 15/12 abre a _Fatura_ de 11/12 a 20/12.

## Valor total

O **valor total** é a soma dos lançamentos atribuídos à _Fatura_ com o **saldo anterior**:

| Lançamento | Efeito |
| ---------- | ------ |
| "Despesa" com **data** no período | soma |
| "Receita" com **data** no período | abate (RN-0196) |
| _Estorno_ com **data** no período | abate, mesmo que a compra seja de outra _Fatura_ (RN-0058) |
| _Ocorrência_ não gravada da _Repetição_ "Padrão" com **data** no período | como a _Transação_ "Prevista" do mesmo tipo (RN-0204) |
| [**Saldo anterior**](#saldo-anterior) | soma quando é dívida, abate quando é crédito (RN-0094) |

As _Transações_ "Previstas" entram junto com as "Efetivadas": a atribuição da RN-0053 depende só da **data**, e a restrição às "Efetivadas" é do **saldo** (RN-0050), que o cartão não tem. O total pode ser negativo, quando os abatimentos superam as despesas, e é zero na _Fatura_ sem lançamentos nem **saldo anterior**.

Nada é gravado, então incluir, alterar ou excluir um lançamento de uma _Fatura_ fechada já aparece na consulta seguinte (RN-0093).

A soma dos lançamentos é feita no banco pela porta `InvoiceTotalsRepository.sumByInvoiceIds(invoiceIds)`, que devolve um mapa de id para `Money`. A _Fatura_ sem lançamentos fica fora do mapa, e `summarizeInvoices` a trata como zero. São duas consultas, uma para as _Transações_ e outra para os _Estornos_, qualquer que seja o número de _Faturas_: juntar as duas tabelas numa só repetiria o valor da compra a cada _Estorno_ dela. As _Ocorrências_ não gravadas não estão no banco: `summarizeInvoices` busca as séries da **conta** com `RecurrencesRepository.findManyStandard` e as soma em cada período com `Recurrence.sumOccurrencesFor`. A listagem e o detalhe usam a mesma função, para que o total seja calculado num lugar só.

### Saldo anterior

O **saldo devedor** da _Fatura_ vencida, positivo ou negativo, entra no **valor total** da seguinte como **saldo anterior** (RN-0094). A _Fatura_ está vencida a partir do dia seguinte à **data de vencimento**, no fuso do _Usuário_ (`Invoice.isOverdueOn`, RN-0129): no próprio dia ela ainda pode ser paga, e nada passa adiante.

`summarizeInvoices` percorre as _Faturas_ da _Conta_ da mais antiga para a mais recente e leva o **saldo devedor** de uma para a outra. Como ele já inclui o **saldo anterior** recebido, a dívida atravessa quantas _Faturas_ vencidas houver, contada uma vez em cada. As _Ocorrências_ não gravadas que caem no período de uma _Fatura_ vencida também compõem o saldo que ela transfere (RN-0204). Com três _Faturas_, as duas primeiras vencidas:

| _Fatura_ | Lançamentos | **Saldo anterior** | **Valor total** | **Pagamentos** | **Saldo devedor** |
| -------- | ----------- | ------------------ | --------------- | -------------- | ----------------- |
| Janeiro | 100,00 | 0,00 | 100,00 | 40,00 | 60,00 |
| Fevereiro | 20,00 | 60,00 | 80,00 | 90,00 | −10,00 |
| Março | 35,00 | −10,00 | 25,00 | 5,00 | 20,00 |

O **saldo devedor** de março é a soma dos lançamentos (155,00) menos a dos **pagamentos** (135,00). A soma dos **saldos devedores** das três não tem significado: a dívida transferida aparece na vencida e na seguinte.

Nada é gravado. Pagar a _Fatura_ antiga depois do vencimento, ou mudar um lançamento dela, já corrige as seguintes na próxima consulta (RN-0093, RN-0195). O **saldo anterior** também não é um lançamento: ele vem só em `previousBalance`, e não em `transactions` (RN-0094).

A _Fatura_ vencida conserva o seu **saldo devedor** e a sua situação depois da transferência (RN-0091, RN-0092): quitar a dívida pela _Fatura_ seguinte não torna a antiga `paid`.

A _Fatura_ seguinte é a próxima gravada da mesma _Conta_, e pode não ser a do mês seguinte, porque o mês sem lançamentos não tem _Fatura_. Enquanto não houver uma posterior, a dívida ou o crédito aparece só na vencida. Esse destino é provisório, porque nenhuma RN o define (DA-0023). A _Ocorrência_ que cai num período sem _Fatura_ não entra em nenhum **saldo anterior** até outro lançamento a abrir (DA-0020).

## Situação

`Invoice.statusOn(today, amountDue, paidAmount)` devolve:

| Data atual | **Saldo devedor** | **Pagamento** | Situação |
| ---------- | ----------------- | ------------- | -------- |
| até o dia de fechamento, inclusive | qualquer | com ou sem | `open` (RN-0090) |
| depois do fechamento | positivo | sem | `closed` (RN-0090) |
| depois do fechamento | positivo | com | `partially_paid` (RN-0092) |
| depois do fechamento | zero ou negativo | com ou sem | `paid` (RN-0092) |

`today` é a data no fuso do _Usuário_ (RN-0129), então a _Fatura_ fecha à meia-noite dele, e não na de UTC. Uma _Fatura_ de período futuro, aberta por um lançamento "Previsto", também é `open`.

O **saldo devedor** é o **valor total** menos os **pagamentos** (RN-0091). `summarizeInvoices` faz a conta para a listagem e para o detalhe, com a soma que a porta `InvoicePaymentsRepository.sumAmountsByInvoiceIds` traz numa consulta só, qualquer que seja o número de _Faturas_. A RN-0092 não exige pagamento para a "Paga": a _Fatura_ fechada sem lançamentos, ou com abatimentos que cobrem as despesas, já é `paid` quando não recebe **saldo anterior** devedor, e volta a `closed` se uma despesa incluída depois deixar saldo devedor (RN-0093). Com **pagamento**, a despesa incluída depois leva a "Paga" a `partially_paid`.

## Pagamento

O **pagamento** é a entidade `InvoicePayment`: uma operação própria, e não uma _Transação_ "Transferência" (RN-0056). Ele guarda o dono, a _Conta_ pagadora (`accountId`), o **valor** (`Money`, maior que zero), a **data** e a _Fatura_ que paga, por uma data de referência explicada abaixo. Ele não aparece em `/transactions`.

| Rota | Efeito |
| ---- | ------ |
| `POST /invoices/:invoiceId/payments` | registra, com `accountId`, `amount` e `date` obrigatórios |
| `PATCH /invoice-payments/:paymentId` | altera um ou mais dos três; o ausente fica como está (RN-0195) |
| `DELETE /invoice-payments/:paymentId` | exclui a linha e responde `204` (RN-0195) |

A alteração e a exclusão não passam pela _Fatura_ na rota porque o id dela pode mudar (ADR-0016), e o do **pagamento**, não. A edição não troca a _Fatura_: para isso, o _Usuário_ exclui o **pagamento** e registra outro.

A _Fatura_ aceita vários **pagamentos**, de qualquer valor, em qualquer situação: parcial, antecipado na "Aberta" ou numa futura (RN-0057), e acima do **saldo devedor**, que fica negativo (RN-0091, RN-0092).

| Situação | Resposta |
| -------- | -------- |
| _Fatura_, **pagamento** ou _Conta_ pagadora inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| _Conta_ pagadora de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0056) |
| `date` posterior à data atual no fuso do _Usuário_ (RN-0129) | `422 INVOICE_PAYMENT_WITH_FUTURE_DATE`, provisório (DA-0019) |
| `amount` zero ou negativo | `422 INVARIANT_VIOLATION` |

Nada do que depende do **pagamento** é gravado: o **saldo devedor**, a situação da _Fatura_ e o **saldo** da _Conta_ pagadora (RN-0021) saem da linha dele na consulta seguinte. Por isso o registro, a alteração e a exclusão são uma escrita só, e a RNF-0008 fica atendida sem coordenar dois saldos. O **ajuste de saldo** da _Conta_ pagadora usa o mesmo cálculo e já desconta os **pagamentos** (RN-0132). Quais dessas operações esperam por um ajuste simultâneo está em [Persistência](../persistence.md#transação-entre-repositórios).

### A qual Fatura o pagamento pertence

O **pagamento** não guarda o id da _Fatura_. Ele guarda a _Conta_ de cartão e a `invoiceReferenceDate`, o dia do meio do período da _Fatura_ no momento do registro (`InvoicePeriod.middleDate`), e pertence à _Fatura_ cujo período contém esse dia. A data do próprio **pagamento** não serve para isso, porque a _Fatura_ costuma ser paga depois de fechar.

Quando a alteração dos dias da _Conta_ refaz as _Faturas_ posteriores à "Aberta", o **pagamento** antecipado passa à _Fatura_ nova que contém a data de referência, e ela é aberta mesmo que não tenha lançamentos. Nenhum **pagamento** é alterado, e o **saldo** da _Conta_ pagadora não muda. Se os dias voltarem antes de ela ficar "Aberta", cada **pagamento** volta à _Fatura_ original. Esse destino é provisório, porque nenhuma RN o define (DA-0018). As alternativas e a trava que protege o registro simultâneo estão no ADR-0017.

## Consulta

`GET /invoices?accountId=` lista as _Faturas_ de uma _Conta_ de cartão, da mais recente para a mais antiga, sem os lançamentos. `accountId` é obrigatório. Só aparecem as _Faturas_ gravadas: o mês sem nenhum lançamento não tem _Fatura_ (ADR-0013), salvo a "Aberta" que a alteração dos dias grava (ADR-0016). As das parcelas futuras também aparecem, como `open`. A _Ocorrência_ não gravada não abre _Fatura_: o mês em que só ela cai não aparece na listagem, e ela entra na _Fatura_ quando outro lançamento a abrir. Isso é provisório, e não regra: falta decidir como e até quando mostrar essas _Faturas_ (DA-0020).

`GET /invoices/:invoiceId` devolve `{ invoice, transactions, refunds, payments }`. Os itens de `transactions` têm o formato da [listagem de _Transações_](transaction.md#listagem), com as _Ocorrências_ calculadas em `id: null` e `isCalculatedOccurrence: true`. A parcela vem em `transactions` com o seu `installment`, e só ela, e não a compra inteira, entra no total. Os _Estornos_ vêm à parte porque não são _Transações_ e porque a compra estornada pode estar em outra _Fatura_; sem eles e sem o `previousBalance`, a soma das _Transações_ não bateria com o total. Para calcular o **saldo anterior**, o detalhe resume também as _Faturas_ anteriores da _Conta_. Os **pagamentos** da _Fatura_ vêm em `payments`, com o id que a alteração e a exclusão usam. As três listas vêm em ordem de data.

O `InvoicePresenter` expõe `id`, `accountId`, `periodStart`, `closingDate`, `dueDate`, `previousBalance`, `totalAmount`, `paidAmount`, `amountDue` (os quatro como `{ amountInCents, formatted }`) e `status`, sem o dono.

| Situação | Resposta |
| -------- | -------- |
| _Conta_ de grupo "Padrão" na listagem | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0022) |
| _Conta_ ou _Fatura_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| `accountId` ausente, ou id que não é UUID | `422 VALIDATION_FAILED` |

## Limite disponível

`GET /accounts/:accountId/available-limit` devolve `{ availableLimit }`, no formato do `MoneyPresenter`. A rota fica no `AccountController`, como a do **saldo**, e o `GetAvailableLimitUseCase` mora neste contexto, porque o valor sai das _Faturas_. Ele é o **limite** da _Conta_ menos o que cada _Fatura_ compromete (RN-0023):

| _Fatura_ na data atual do _Usuário_ | Subtrai do **limite** |
| ----------------------------------- | --------------------- |
| vencida | nada: a dívida já está no **saldo anterior** da seguinte (RN-0094) |
| fechada não vencida, até o dia do vencimento, inclusive | o **saldo devedor** |
| "Aberta", cujo período contém a data atual | o **saldo devedor** |
| futura, cujo período ainda não começou (`Invoice.isFutureOn`) | as parcelas mais o **saldo anterior**, menos os **pagamentos** |

O cálculo mora em `calculateAvailableLimit`, que o [arquivamento da _Conta_](account.md#arquivamento-da-conta) também usa (RN-0108). Os valores vêm de `summarizeInvoices`, a mesma função da consulta. A vencida é a única que transfere **saldo devedor**, então a soma das não vencidas conta cada dívida uma vez. As parcelas das _Faturas_ futuras são somadas no banco, por `InvoiceTotalsRepository.sumInstallmentsByInvoiceIds`, com a "Receita" parcelada abatendo (RN-0196).

A compra de R$ 1.000,00 em 10 vezes reduz o **limite disponível** em R$ 1.000,00 já na criação, porque cada parcela abre a sua _Fatura_. O **pagamento** devolve o valor a ele em qualquer _Fatura_, inclusive na vencida que tem uma seguinte gravada, porque diminui o **saldo anterior** dela. Quando a seguinte gravada é futura, o **saldo anterior** entra junto das parcelas: sem isso a dívida sumiria do cálculo, e pagá-la elevaria o **limite disponível** acima do **limite**. O valor pode passar do **limite**, quando há crédito, e ficar negativo, quando as compras o superam: nenhuma regra recusa a compra acima do **limite**.

Nada é gravado, então mudar o **limite**, um lançamento ou um **pagamento** já aparece na consulta seguinte.

Há dívidas que o cálculo ainda não vê:

- a da _Fatura_ vencida sem nenhuma _Fatura_ posterior gravada, cujo **pagamento** também não muda o valor (DA-0023);
- a _Ocorrência_ que cai num período sem _Fatura_ gravada (DA-0020).

Dos lançamentos das _Faturas_ futuras, a RN-0023 cita só as parcelas. A despesa "Prevista" avulsa e a _Ocorrência_ de uma _Repetição_ "Padrão" não reduzem o **limite disponível** até a _Fatura_ delas ficar "Aberta", e o **pagamento** antecipado é devolvido inteiro, mesmo que cubra esses lançamentos. O tratamento do **pagamento** e o do **saldo anterior** na _Fatura_ futura são provisórios (DA-0024).

| Situação | Resposta |
| -------- | -------- |
| _Conta_ de grupo "Padrão" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0022) |
| _Conta_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| id que não é UUID | `422 VALIDATION_FAILED` |

## Saldo

O lançamento em _Conta_ de cartão não afeta **saldo** (RN-0052): a _Conta_ de cartão não tem saldo (RN-0022), e `GET /accounts/:accountId/balance` responde `422 ACCOUNT_WITHOUT_BALANCE` para ela. O **pagamento** diminui o **saldo** da _Conta_ "Padrão" que o fez, e só dela (RN-0021). Ver [Transações](transaction.md#saldo-da-conta).

## Persistência

A tabela `invoices` tem `account_id`, `period_start`, `closing_date` e `due_date`, as três datas do tipo `date`, sem horário (ADR-0012). As chaves estrangeiras apontam para `users` e `accounts`. O índice único `invoices_account_id_closing_date_unique`, em `(account_id, closing_date)`, impede duas _Faturas_ da mesma **conta** com o mesmo fechamento e atende às buscas por **conta** e data.

A tabela `invoice_payments` tem `credit_card_account_id`, `invoice_reference_date`, `account_id` (a _Conta_ pagadora), `amount` em `moneyAmount` e `date`. As chaves estrangeiras apontam para `users` e, duas vezes, para `accounts`: o banco recusa a exclusão de uma _Conta_ com **pagamentos**, e o `DeleteAccountUseCase` a recusa antes, com a mensagem (RN-0024). O índice em `(credit_card_account_id, invoice_reference_date)` atende à busca pela _Fatura_, e o em `account_id`, à soma do **saldo**.

A porta `InvoicesRepository` tem `create`, `deleteManyStartingAfter` (as _Faturas_ que começam depois da data, para a alteração dos dias), `lockManyByAccountId` e `deleteManyByAccountId` (a trava e a remoção das _Faturas_ da _Conta_, para a [exclusão dela](account.md#exclusão-da-conta)), `findById`, `findByIdForUpdate` (com trava na linha, para o registro do **pagamento**), `findManyByAccountId` (da mais recente para a mais antiga), `findByAccountIdAndDate` (a _Fatura_ que contém a data), `findLastClosingBefore` (a última que fecha antes da data) e `findFirstStartingAfter` (a primeira que começa depois dela). `findLastClosingBefore` e `findFirstStartingAfter` servem ao recorte. O **valor total** fica em outra porta, `InvoiceTotalsRepository`, porque lê as tabelas `transactions` e `refunds`.

Dois lançamentos simultâneos num período sem _Fatura_, _Transações_ ou _Estornos_, tentam gravar a mesma _Fatura_, e o segundo responde 500 pelo índice único.

A _Fatura_ só é aberta na gravação do lançamento ou na alteração dos dias da _Conta_, e a consulta não abre nenhuma. O _Estorno_, a efetivação com `date` e a troca de _Conta_ de despesa com _Estornos_ só passaram a abri-la na LIPH-81: o que foi gravado antes disso num período sem _Fatura_ fica fora da consulta até que outro lançamento abra a _Fatura_ desse período. Não há migration que as crie retroativamente.

## O que ainda não existe

- A recusa de _Conta_ arquivada como pagadora: nenhuma RN a define, e o **pagamento** debitado nela é aceito de forma provisória (DA-0030).
- O **pagamento** importado (RN-0172, RN-0173).
