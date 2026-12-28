---
status: proposed
date: 2026-12-28
scope: [server/src/domain/invoice, server/src/domain/account, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0021, RN-0056, RN-0057, RN-0091, RN-0182, RN-0195, RN-0213, RNF-0008, DA-0018, ADR-0011, ADR-0013, ADR-0016]
revisit-when: A DA-0018 for resolvida com outra alternativa, ou uma regra passar a apagar Faturas fora da alteração dos dias da Conta.
---

# ADR-0017 — Pagamento ligado à Fatura por uma data de referência

## Contexto

O **pagamento** abate o **saldo devedor** de uma _Fatura_ (RN-0056) e pode ser antecipado (RN-0057), então ele pode ser de uma _Fatura_ posterior à "Aberta". Pelo ADR-0016, a alteração dos dias da _Conta_ apaga essas _Faturas_ e as abre de novo, com outro id e outro período. O ADR-0016 deixou esse caso para ser revisto aqui.

A data do próprio **pagamento** não serve para achar a _Fatura_, como serve a do lançamento (ADR-0013): a _Fatura_ que fecha em 03/12 costuma ser paga em 10/12, dentro do período da seguinte.

Nenhuma RN diz a qual _Fatura_ o **pagamento** passa depois da alteração (DA-0018). Até a resposta, ele não pode se perder, ficar sem _Fatura_ nem mudar o **saldo** da _Conta_ pagadora.

## Alternativas consideradas

1. **Chave estrangeira para a _Fatura_ (`invoice_id`).** É a forma mais direta, e o banco impede o **pagamento** órfão. Descartada porque a alteração dos dias teria de reapontar cada **pagamento**, e reapontar perde a informação de qual _Fatura_ foi paga: quando dois períodos se juntam e os dias voltam ao que eram, não há como separar os **pagamentos** de novo. A chave também impede apagar a _Fatura_ antes de criar a nova, que é a ordem do ADR-0016.
2. **Não refazer a _Fatura_ que tem pagamento.** Descartada porque contraria a RN-0182 e a RN-0213, que mandam o período dela mudar.
3. **Data de referência: a _Conta_ de cartão e um dia do período da _Fatura_ paga.** Escolhida.

## Decisão

O `InvoicePayment` guarda a _Conta_ de cartão (`creditCardAccountId`) e a `invoiceReferenceDate`, o dia do meio do período da _Fatura_ no registro (`InvoicePeriod.middleDate`). Ele pertence à _Fatura_ da _Conta_ cujo período contém essa data, a mesma regra do lançamento no ADR-0013. A data de referência nunca muda, nem na edição do **pagamento**.

O meio do período foi escolhido porque uma mudança pequena do **dia de fechamento** o mantém na _Fatura_ correspondente. O primeiro dia cairia na anterior quando o fechamento avança, e o último, na seguinte quando ele recua.

O `rescheduleInvoicesAfter` abre uma _Fatura_ também para cada data de referência posterior à "Aberta", mesmo sem lançamento no período.

O registro do **pagamento** lê a _Fatura_ com `findByIdForUpdate`, dentro da `UnitOfWork`. A alteração dos dias apaga as _Faturas_ **antes** de ler as datas de referência. Assim, se o registro vem primeiro, a exclusão espera por ele e depois enxerga o **pagamento**; se a exclusão vem primeiro, o registro não acha a _Fatura_ e responde `404`.

## Consequências

### O que se ganha

- A alteração dos dias não toca em nenhum **pagamento**. O **saldo** da _Conta_ pagadora sai da linha do **pagamento** e não depende da _Fatura_.
- Desfazer a alteração dos dias, enquanto as _Faturas_ ainda são posteriores à "Aberta", devolve cada **pagamento** à _Fatura_ em que foi registrado.
- Outra resposta à DA-0018 pode ser aplicada depois, porque a _Fatura_ originalmente paga continua identificável.

### O que se aceita perder

- O banco não impede um **pagamento** sem _Fatura_. A proteção é o `rescheduleInvoicesAfter`, o único lugar que apaga _Faturas_.
- O **pagamento** e a compra podem ficar em _Faturas_ vizinhas depois da alteração (DA-0018).
- A _Fatura_ que só tem **pagamento** é reaberta com **valor total** zero e **saldo devedor** negativo.
