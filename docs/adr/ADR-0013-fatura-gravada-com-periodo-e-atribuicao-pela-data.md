---
status: implemented
date: 2026-12-18
scope: [server/src/domain/invoice, server/src/domain/transaction, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0020, RN-0052, RN-0053, RN-0054, RN-0093, RN-0181, RN-0182, RN-0213, RN-0214, ADR-0009, ADR-0011, ADR-0012, DA-0012]
revisit-when: O cálculo do valor total da Fatura a partir das Transações ficar caro demais para a consulta de Faturas (T29), ou uma regra nova exigir guardar na Fatura algo que não sai do período, como um valor fechado que não muda mais.
---

# ADR-0013 — Fatura gravada com o período, e o lançamento atribuído a ela pela data

## Contexto

A RN-0053 atribui a _Transação_ de cartão à _Fatura_ cujo período contém a sua **data**, e a RN-0054 diz que a _Fatura_ tem **período**, **valor total** e **data de vencimento**. O período sai do **dia de fechamento** da _Conta_ (RN-0020) e o vencimento, do **dia de vencimento** (RN-0181), e os dois dias podem ser alterados depois (`Account.changeCreditCardTerms`).

A RN-0182 é o que pesa: a alteração dos dias vale a partir da _Fatura_ seguinte à "Aberta", e o **período** e o vencimento da "Aberta" e das fechadas ficam como estavam. Um período calculado na hora a partir dos dias atuais da _Conta_ muda junto com eles e não consegue preservar nada.

Também pesa a RN-0093: o lançamento de uma _Fatura_ fechada pode ser incluído, alterado ou excluído, e o **valor total** é recalculado. A atribuição precisa acompanhar a edição da **data** e da **conta** da _Transação_.

## Alternativas consideradas

1. **Fatura calculada, sem tabela.** O período e o vencimento saem dos dias atuais da _Conta_ a cada consulta. Não exige migration nem sincronização. Descartada porque não atende a RN-0182: depois de alterado o **dia de fechamento**, o período das _Faturas_ passadas mudaria sem que ninguém as tivesse editado. Guardar o histórico dos dias na _Conta_ resolveria, mas obriga toda consulta a reconstituir qual dia valia em cada mês, o que é a mesma informação da tabela de _Faturas_, escrita de forma mais difícil de consultar.
2. **Fatura gravada, e a _Transação_ com a chave da Fatura (`invoice_id`).** A atribuição fica explícita na linha. Descartada porque duplica um fato que já sai da **data**: toda edição de **data** ou de **conta** precisa reatribuir a chave, e uma chave desatualizada põe o lançamento numa _Fatura_ cujo período não contém a sua **data**, contrariando a RN-0053 sem que nada perceba. A coluna nova na tabela `transactions` também alcança todo trabalho em curso sobre a _Transação_.
3. **Fatura gravada com o período, e a atribuição pela data.** Escolhida.

## Decisão

A _Fatura_ é gravada na tabela `invoices` com a **conta**, o início do período, a data de fechamento e a **data de vencimento**. O lançamento pertence à _Fatura_ da sua **conta** cujo período contém a sua **data**; a _Transação_ não guarda referência para a _Fatura_.

A _Fatura_ nasce quando um lançamento cai num período que ainda não tem _Fatura_ gravada: `findOrOpenInvoice` procura a _Fatura_ que contém a **data** e, sem ela, abre uma com o período dos dias atuais da _Conta_ (`InvoicePeriod.containing`) e o vencimento da RN-0181. A criação e a edição da _Transação_ fazem isso dentro da mesma `UnitOfWork` (ADR-0011), para que a _Fatura_ e o lançamento sejam gravados juntos.

O **valor total** não é gravado: ele é a soma dos lançamentos atribuídos, calculada na consulta de _Faturas_ (T29). Gravar o total exigiria recalculá-lo em toda inclusão, edição e exclusão de lançamento (RN-0093), e uma soma desatualizada é um erro de dinheiro que só aparece quando o usuário confere a fatura do banco.

Os períodos de uma mesma **conta** não se sobrepõem. O índice único `(account_id, closing_date)` impede duas _Faturas_ com o mesmo fechamento, e o período aberto ao lado de uma _Fatura_ gravada é recortado para começar depois dela ou terminar antes dela (RN-0213, RN-0214).

## Consequências

### O que se ganha

- A RN-0182 fica atendida pela própria gravação: uma _Fatura_ que já existe guarda o período e o vencimento com que nasceu, qualquer que seja o dia atual da _Conta_.
- A edição de **data** ou de **conta** não precisa reatribuir nada: a _Transação_ passa a pertencer à _Fatura_ da data nova, que é aberta se ainda não existir (RN-0093).
- A tabela `transactions` não muda.

### O que se aceita perder

- A _Fatura_ só existe a partir do primeiro lançamento no seu período: um mês sem compras não tem linha. A consulta de _Faturas_ (T29) decide se mostra ou não esse mês.
- A _Fatura_ que fica sem lançamentos, depois de uma exclusão ou de uma troca de data, continua gravada, com o período preservado.
- A _Transação_ é ligada à _Fatura_ por uma faixa de datas, não por chave estrangeira: o banco não impede um período sobreposto inserido por fora do caso de uso. A proteção é o índice único e o recorte de `findOrOpenInvoice`.
- Dois lançamentos simultâneos num período sem _Fatura_ tentam abrir a mesma _Fatura_, e o segundo esbarra no índice único e responde 500, como o e-mail repetido do _Usuário_.
- O período das _Faturas_ que nunca foram gravadas, depois de uma alteração dos dias, sai dos dias atuais e do recorte (RN-0213, RN-0214), e não dos dias que valiam na época.
