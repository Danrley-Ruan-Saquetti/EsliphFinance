# Datas e fuso horário

> **Cobre** `server/src/core/value-objects/local-date.ts`, `time-zone.ts`, `server/src/core/clock.ts` e as suas bordas · **Requisitos** RN-0001 · RN-0128 · RN-0129 · **Decisão** ADR-0012

Uma compra às 22h de 31/01 em Brasília já é 01/02 em UTC. Se o sistema decidir o mês pela data em UTC, a compra cai no _Orçamento_ e na _Fatura_ errados, e o extrato do app deixa de bater com o do banco. Esta página explica como o EsliphFinance evita isso. Os contratos exatos estão em [Blocos de `core/`](../reference/core.md#datas-e-fuso-horário).

## Dois tipos de tempo

O ADR-0012 separa o tempo em dois tipos que não se convertem um no outro:

- **Instante**: um momento exato, como a criação de um registro ou a expiração de um token. É um `Date`, guardado e devolvido em UTC.
- **Data de negócio**: um dia do calendário, como a data da _Transação_ (RN-0128). É uma `LocalDate`, sem horário e sem fuso.

A data de negócio não vira instante porque ela não tem horário. Guardar `31/01` como `31/01 00:00Z` faz a data aparecer como `30/01` em qualquer fuso negativo.

## Por que `LocalDate` guarda ano, mês e dia

`LocalDate` guarda três inteiros, não um `Date`. Assim nenhuma operação passa por um fuso sem querer. A aritmética usa um `Date` em UTC só como calculadora e devolve logo os três números.

`parse` aceita só `AAAA-MM-DD`. Entrada com horário é recusada, mesmo `T00:00`, porque aceitá-la obrigaria a escolher um fuso para descartar o horário. Data que não existe, como `2026-02-30`, também é recusada, em vez de virar `2026-03-02` como faria um `Date`.

## Somar meses

Somar um mês a 31/01 não tem resposta exata, porque fevereiro não tem dia 31. `addMonths` ajusta para o último dia do mês de destino: `2026-01-31 + 1 mês = 2026-02-28`. É o mesmo ajuste que RN-0020 define para os dias de fechamento e de vencimento.

O ajuste não se acumula quando cada mês parte da data original. Quem gera uma série mensal (fechamentos de _Fatura_, ocorrências de _Repetição_) deve somar `n` meses à data inicial, e não um mês ao resultado anterior. Do contrário, a série que começa em 31/01 fica presa no dia 28 depois de fevereiro.

## A data atual tem um ponto só

"Hoje" depende do fuso do _Usuário_ (RN-0129). Para o mesmo instante, `2026-12-04T01:30Z`, hoje é `2026-12-03` em `America/Sao_Paulo` e `2026-12-04` em `UTC`.

Por isso nenhuma regra lê `new Date()`. O caso de uso recebe a porta `Clock` e pede `clock.today(timeZone)`. A derivação mora em `TimeZone.localDateAt`, e `Clock.today` é concreto na classe abstrata: o `SystemClock` e o `FakeClock` só dizem qual é o instante, e não podem derivar a data de outro jeito.

O teste congela o instante com o `FakeClock` e cobre o horário perto da meia-noite, em que o dia do _Usuário_ e o dia em UTC divergem.

## Fuso IANA

`TimeZone` aceita só identificadores IANA, como `America/Sao_Paulo`. A validação usa a base de fusos do próprio Node (`Intl`), então um fuso novo da base IANA passa a valer quando o runtime é atualizado. Deslocamento fixo, como `+03:00`, é recusado mesmo que o `Intl` o aceite: ele não acompanha mudanças de horário de verão.

O `TimeZone` guarda o formatador do `Intl` que a validação criou e o reusa em cada `localDateAt`, em vez de criar um formatador por consulta. O ganho não foi medido; é a escolha de não repetir trabalho que a validação já fez.

## As bordas

- **Entrada HTTP:** `localDateSchema` e `timeZoneSchema` validam o texto e entregam `LocalDate` e `TimeZone` ao controller.
- **Saída HTTP:** a data sai como `toString()`, `AAAA-MM-DD`.
- **Banco:** a data de negócio é coluna `date`, sem horário, conforme o ADR-0012, como `transactions.date`. O Drizzle a lê e grava como texto `AAAA-MM-DD`, e o mapper a converte com `LocalDate.parse` e `toString()`.

## O que se aceitou perder

O ADR-0012 registra o custo: dois tipos de tempo convivem, e só a revisão impede alguém de usar um instante onde cabe uma data. O que acontece "à meia-noite" passa a acontecer por fuso de _Usuário_, e trocar o fuso muda a data atual de imediato.
