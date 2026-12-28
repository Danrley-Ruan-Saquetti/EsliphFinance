---
status: proposed
date: 2026-12-28
scope: [server/src/domain/transaction, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0021, RN-0039, RN-0043, RN-0044, RN-0045, RN-0046, RN-0047, RN-0050, RN-0089, RNF-0008, ADR-0009, ADR-0011]
revisit-when: Uma regra passar a permitir que a saída e a entrada da Transferência tenham valor, data ou situação diferentes (tarifa, câmbio, compensação em dias distintos), ou a soma do saldo por Conta aparecer como gargalo medido por causa da condição sobre as duas colunas.
---

# ADR-0014 — Transferência gravada como uma linha só, com a conta de origem e a de destino

## Contexto

A RN-0039 põe a "Transferência" entre os **tipos** de _Transação_, ao lado da "Receita" e da "Despesa", e a RN-0044 diz que ela tem **conta de origem** e **conta de destino**. A RN-0043 a dispensa de categoria, a RN-0045 exige as duas _Contas_ de grupo "Padrão" e a RN-0046 proíbe que sejam a mesma. A RN-0089 proíbe trocar o tipo de ou para "Transferência".

O efeito no dinheiro é o que pesa. A _Transferência_ tira o valor do **saldo** da conta de origem e o põe no da conta de destino (RN-0021), com a mesma **data** e a mesma **situação**, então ela entra no saldo e no saldo projetado das duas ao mesmo tempo (RN-0050). A RNF-0008 exige que essa operação seja atômica: nenhuma _Conta_ pode ficar com o saldo alterado se a outra não ficar.

Também pesa o que já existe. A efetivação, a reversão, a edição e a exclusão operam sobre uma _Transação_ por id. O saldo é somado no banco, filtrando por `account_id` (ver [Transações](../explanation/domains/transaction.md#saldo-da-conta)). A RN-0047, que tira a _Transferência_ dos totais de receita e despesa, vale para os relatórios, que ainda não existem.

## Alternativas consideradas

1. **Duas linhas espelhadas, ligadas por um id de par.** Uma linha de saída na conta de origem e uma de entrada na de destino, cada uma com `account_id` próprio e um `transfer_pair_id` em comum. Na melhor versão dela, o saldo e a listagem por _Conta_ continuam filtrando uma coluna só, e toda agregação futura por _Conta_ sai certa sem saber que a _Transferência_ existe. A atomicidade da gravação já está disponível pela `UnitOfWork` (ADR-0011). Descartada porque o par vira um invariante que o banco não garante. A edição, a exclusão, a efetivação e a reversão precisam mexer nas duas linhas juntas, e uma rota que esqueça a segunda deixa o valor, a data ou a situação divergentes entre a saída e a entrada, o que cria ou destrói dinheiro sem nada perceber. A API também passa a ter dois ids para uma _Transação_ só, e o cliente precisa saber qual deles efetivar ou excluir.
2. **Tabela própria de transferências.** `transfers` com origem, destino, valor, data e situação, e `transactions` fica só com "Receita" e "Despesa". A RN-0047 seria atendida sem filtro, e `transactions` não ganharia coluna nula. Descartada porque contradiz a RN-0039, que trata a _Transferência_ como um tipo de _Transação_. O saldo e a listagem por _Conta_ passariam a unir duas tabelas, e a efetivação, a reversão, a edição e a exclusão teriam de existir em dobro, com rotas e casos de uso paralelos.
3. **Uma linha com a conta de origem e a de destino.** Escolhida.

## Decisão

A _Transferência_ é uma linha de `transactions` com `type = 'transfer'`. `account_id` é a conta de origem, e a coluna `destination_account_id`, nula e com chave estrangeira para `accounts`, é a de destino. A entidade `Transaction` garante que `destination_account_id` é preenchido se, e somente se, o tipo é `transfer` (RN-0044), e que ele difere de `account_id` (RN-0046).

O sinal do valor depende da _Conta_ que se olha: `Transaction.signedAmountFor(accountId)` é negativo na origem e positivo no destino. Toda consulta por _Conta_ procura a _Conta_ nas duas colunas: a soma do saldo usa `account_id = X or destination_account_id = X`, com uma expressão `case` para o sinal, e o filtro por _Conta_ da listagem faz o mesmo. O índice `transactions_destination_account_id_index` atende à metade nova da condição.

A gravação é um `INSERT` só, e por isso a RNF-0008 vem do próprio banco: ou as duas _Contas_ veem a _Transferência_, ou nenhuma vê. O caso de uso grava pela `UnitOfWork` mesmo assim, para que a garantia não dependa de a escrita continuar sendo uma só. É o que acontece na _Transferência_ parcelada (RN-0064, ADR-0015), que grava uma linha por parcela.

## Consequências

### O que se ganha

- A saída e a entrada não podem divergir: o valor, a data e a situação são uma coluna cada, e a soma dos saldos das duas _Contas_ não muda com a _Transferência_ (RN-0021).
- A efetivação, a reversão, a exclusão e a consulta valem para a _Transferência_ sem código novo, e a _Transferência_ tem um id só.
- A atomicidade da RNF-0008 entre as duas _Contas_ não depende de nenhuma coordenação entre gravações.
- A RN-0089 já se cumpre na entidade, que recusa a troca de tipo de ou para "Transferência".

### O que se aceita perder

- Toda consulta por _Conta_ precisa lembrar das duas colunas. Uma agregação nova que filtre só por `account_id` deixa as entradas por _Transferência_ de fora, sem erro nenhum. A proteção está nos testes do saldo e da listagem, que cobrem a conta de destino, e não no esquema.
- A condição `or` sobre duas colunas é mais cara que a igualdade numa só, e o Postgres a resolve combinando os dois índices. Esse custo é uma hipótese ainda não medida, e é o que reabre a decisão se a soma do saldo virar gargalo.
- O invariante "destino se, e somente se, `transfer`" vive na entidade, não numa restrição `check` do banco. Uma linha gravada por fora do domínio pode violá-lo.
- `category_id` e `destination_account_id` são nulos conforme o tipo, e a tabela carrega colunas que só servem a parte das linhas.
- Os relatórios futuros precisam filtrar `type <> 'transfer'` nos totais de receita e despesa (RN-0047), e os relatórios por _Conta_ precisam das duas colunas, como o saldo.
- A edição precisa conferir de novo as duas _Contas_ (RN-0045, RN-0046) quando a origem ou o destino muda, e recusar a conta de destino na "Receita" e na "Despesa".
