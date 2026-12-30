---
status: proposed
date: 2026-12-29
scope: [server/src/domain/transaction, server/src/infra/database, server/src/infra/http]
supersedes:
superseded-by:
related: [RN-0059, RN-0063, RN-0066, RN-0067, RN-0101, RN-0110, RN-0200, RN-0201, RN-0204, RNF-0008, DA-0040, DA-0041, ADR-0011, ADR-0015, ADR-0018]
revisit-when: A edição de uma série com muitos trechos ou com centenas de parcelas aparecer como lenta em uma medição, ou uma consulta precisar mostrar a série inteira como um registro só.
---

# ADR-0019 — Série dividida em trechos na edição com escopo

## Contexto

A edição de uma _Ocorrência_ alcança "Somente esta", "Esta e as futuras" ou "Todas" (RN-0066), e a editada sozinha não é sobrescrita pelas edições da série (RN-0067). O ADR-0018 calcula as ocorrências a partir de uma configuração única por série. Com ela, "Esta e as futuras" mudaria também as anteriores que ainda não foram gravadas. Falta decidir onde ficam os dados novos e como o cálculo deixa de fora a ocorrência gravada.

## Alternativas consideradas

1. **Gravar as ocorrências anteriores antes de alterar a configuração.** Não muda o modelo. Descartada porque contradiz a RN-0063, que grava só a editada ou efetivada, e porque uma série diária antiga gravaria centenas de linhas.
2. **Guardar versões da configuração numa tabela filha de `recurrences`.** A série continua sendo um registro só. Descartada porque as consultas que já leem a configuração, como o saldo, a _Fatura_, o encerramento, o vínculo do cartão e a exclusão da _Tag_, teriam de percorrer as versões.
3. **Dividir a série em trechos, cada um numa linha de `recurrences`.** Escolhida.

Para tirar do cálculo a ocorrência gravada, a alternativa era procurar a data original entre as _Transações_ da série. Descartada porque excluir a _Transação_ (RN-0101) traria a ocorrência de volta.

## Decisão

"Esta e as futuras" encerra o trecho atual na última _Ocorrência_ anterior à data pedida que ainda não foi gravada, e cria outro com os dados novos. O trecho novo guarda a mesma data inicial, que ancora a frequência, a data em que passa a valer (`effective_from`) e o id do primeiro trecho (`origin_id`). As _Transações_ gravadas a partir da data passam para ele. "Todas" altera os trechos de mesma origem.

`recurrence_saved_dates` guarda as datas que a série não calcula mais. `transactions` guarda a data original da ocorrência (`occurrence_date`) e a marca de exceção (`is_exception`).

`origin_id` não tem chave estrangeira: o primeiro trecho pode ser excluído com a _Conta_, e os outros continuam agrupados pelo mesmo id.

## Consequências

### O que se ganha

- As consultas que somam ocorrências não mudaram: para elas, um trecho é uma série como as outras.
- O encerramento das repetições de uma _Conta_ alcança só os trechos que a usam.
- A exclusão com escopo (LIPH-89) pode anotar uma data sem gravar _Transação_, e a efetivação de ocorrência (LIPH-90) pode usar `saveOccurrence`.

### O que se aceita perder

- O `recurrenceId` da _Ocorrência_ muda depois de uma divisão. O cliente precisa ler a listagem de novo antes da edição seguinte.
- Cada edição "Esta e as futuras" numa data nova acrescenta uma linha, e trechos que voltam a ter dados iguais não são reunidos.
- A edição valida e grava item por item. "Todas" num parcelamento de 480 parcelas (DA-0015) faz algumas consultas por parcela. O custo não foi medido.
