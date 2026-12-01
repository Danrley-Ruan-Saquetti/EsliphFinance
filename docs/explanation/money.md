# Dinheiro em centavos

> **Cobre** `server/src/core/value-objects/money.ts` e as suas bordas · **Requisitos** RNF-0004 · RN-0065

Um aplicativo de finanças que erra um centavo perde a confiança de quem o usa. Esta página explica por que todo valor monetário do EsliphFinance é um inteiro em centavos, por que ele circula dentro de um Value Object e não como `number`, e por que o arredondamento é o que é. Os contratos exatos estão em [Blocos de `core/`](../reference/core.md#money--value-objectsmoneyts).

## Por que inteiro

Ponto flutuante não representa a maioria dos valores decimais: `0.1 + 0.2` é `0.30000000000000004`. Somado centenas de vezes num extrato, o erro aparece na tela. Guardar `1234.56` como `123456` centavos troca o problema por aritmética inteira, que é exata (RNF-0004, ADR-0003). As duas casas decimais existem só na exibição.

`Money.fromCents` recusa qualquer coisa que não seja inteiro seguro: fracionário, `NaN`, infinito ou além de `Number.MAX_SAFE_INTEGER`. Um `number` fora disso perde precisão em silêncio, e o erro só apareceria no saldo.

## Por que um Value Object

Se dinheiro circulasse como `number`, nada impediria somar centavos com reais, ou passar uma porcentagem onde se esperava um valor. `Money` torna o tipo explícito: uma função que recebe `Money` não aceita `number` por engano. As operações (`add`, `subtract`, `multiply`, `allocate`) ficam num lugar só e devolvem um `Money` novo, sem alterar o original.

O ADR-0003 registra também o que se aceitou perder: `Money` não tem moeda. Multimoeda exigiria mudar o Value Object e a coluna.

## Arredondamento

Multiplicar por um fator fracionário (juros, desconto, rateio por porcentagem) produz meio centavo, e alguém precisa decidir para onde ele vai. `Money.multiply` arredonda o meio **para longe do zero**: `166.5 → 167` e `-166.5 → -167`. O `Math.round` do JavaScript arredonda o meio para cima (`-166.5 → -166`), o que trataria um estorno diferente da compra que ele desfaz. Com o arredondamento simétrico, o valor negativo é sempre o espelho do positivo.

Dividir um valor em parcelas é outro caso. `R$ 100,00` em 3 vezes não fecha em partes iguais. `allocate` dá a cada parte o quociente inteiro e põe a sobra na **primeira** (RN-0065): `3334 + 3333 + 3333`. A soma das partes é sempre o total, e nenhum centavo some nem aparece.

## As três bordas

O valor entra, é guardado e sai sempre como inteiro em centavos. Cada borda tem uma peça:

- **Entrada HTTP:** `moneySchema` valida que o cliente mandou um inteiro e já entrega um `Money` ao controller. Restrições do caso (positivo, limite) ficam no schema de quem o usa.
- **Banco:** `moneyAmount(name)` cria uma coluna `bigint`. Nenhuma coluna monetária usa `numeric`, `real` ou `double precision`, para que o banco também não arredonde.
- **Saída HTTP:** `MoneyPresenter` devolve `amountInCents` e `formatted` (`"1234.56"`). O cliente calcula sobre o primeiro e exibe o segundo. A formatação não leva símbolo nem separador de milhar, porque moeda e locale são decisão de quem exibe.
