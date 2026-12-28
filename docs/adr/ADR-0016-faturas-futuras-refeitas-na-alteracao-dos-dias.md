---
status: proposed
date: 2026-12-28
scope: [server/src/domain/account, server/src/domain/invoice, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0023, RN-0053, RN-0064, RN-0090, RN-0181, RN-0182, RN-0213, RNF-0008, ADR-0011, ADR-0013, ADR-0017]
revisit-when: Algo passar a referenciar a Fatura pelo id antes de ela ficar "Aberta". O pagamento antecipado (RN-0057) não a referencia pelo id (ADR-0017).
---

# ADR-0016 — Faturas futuras refeitas quando os dias da Conta mudam

## Contexto

O ADR-0013 grava a _Fatura_ no primeiro lançamento do seu período e diz que a RN-0182 fica atendida pela própria gravação, porque a _Fatura_ gravada guarda o período com que nasceu. Isso vale para a "Aberta" e para as fechadas, que a RN-0182 manda preservar. Não vale para a _Fatura_ gravada **depois** da "Aberta": a RN-0182 manda que ela siga os dias novos, e a RN-0213 diz como o período dela se encaixa na "Aberta".

Com o parcelamento (RN-0064), a _Fatura_ futura gravada é o caso comum: uma compra em 12 vezes grava 12 _Faturas_. Sem correção, alterar o **dia de fechamento** do 10 para o 20 deixaria as 11 seguintes no dia 10.

A "Aberta" é a _Fatura_ cujo período contém a data atual do _Usuário_ (RN-0090, RN-0129). As posteriores são as "futuras" da RN-0023.

## Alternativas consideradas

1. **Não gravar a _Fatura_ futura.** O período dela sairia dos dias atuais até ela ficar "Aberta". Nada precisaria ser refeito. Descartada porque algo teria de gravá-la no dia em que ela fica "Aberta", e não há rotina agendada. Também mudaria o ADR-0013 e toda consulta de _Faturas_.
2. **Alterar no lugar o período das _Faturas_ futuras gravadas.** Preserva o id. Descartada porque a correspondência não é de um para um: com os períodos deslocados, um lançamento pode cair num período sem _Fatura_ gravada, e outra _Fatura_ pode ficar vazia.
3. **Apagar as _Faturas_ futuras e abri-las de novo com os dias novos.** Escolhida.

## Decisão

Quando a edição da _Conta_ muda o **dia de fechamento** ou o **dia de vencimento**, o `UpdateAccountUseCase`, numa única `UnitOfWork`:

1. encontra a "Aberta" ou a grava, com os dias **anteriores** à alteração;
2. grava a _Conta_ com os dias novos;
3. apaga as _Faturas_ que começam depois da "Aberta" e chama `findOrOpenInvoice` para a data de cada lançamento posterior a ela e para a data de referência de cada **pagamento** antecipado (ADR-0017).

O lançamento não é alterado: a atribuição continua saindo da **data** (ADR-0013), e por isso ele passa sozinho à _Fatura_ nova.

## Consequências

### O que se ganha

- A RN-0182 e a RN-0213 valem para as _Faturas_ já gravadas, no fechamento e no vencimento.
- Uma regra só calcula o período, `findOrOpenInvoice`, tanto na criação quanto na alteração.
- A "Aberta" de um mês sem lançamentos também mantém o período anterior, porque é gravada antes da alteração.

### O que se aceita perder

- O id da _Fatura_ futura muda. Nenhuma tabela o referencia, mas `GET /invoices` o expõe: o cliente que guardou o id antigo recebe `404` e precisa listar de novo. O **pagamento** antecipado de uma _Fatura_ futura não guarda esse id e passa à _Fatura_ refeita (ADR-0017).
- A alteração dos dias pode gravar uma "Aberta" sem lançamentos, exceção ao "nasce no primeiro lançamento" do ADR-0013.
- A alteração custa até três consultas e uma gravação por data de lançamento futuro ou de referência de **pagamento**. Não foi medido.
- Um lançamento criado ao mesmo tempo que a alteração pode abrir a sua _Fatura_ com os dias antigos. Não há trava na _Conta_.
