---
status: proposed
date: 2026-12-03
scope: [server/src/core, server/src/infra/http, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0001, RN-0128, RN-0129, RN-0053, RN-0070, RN-0081, RN-0090]
revisit-when: O produto passar a receber lançamentos com horário de uma fonte externa (importação, Open Finance), cuja data de negócio precisará ser derivada do instante e do fuso do Usuário.
---

# ADR-0012 — Instante em UTC, data de negócio sem fuso

## Contexto

RN-0128 define que a **data** da _Transação_ e a do _Estorno_ são datas de calendário, sem horário, e RN-0129 que a data atual das regras de negócio é a do **fuso horário** do _Usuário_ (RN-0001). O requisito separa dois tipos de tempo; sobra decidir como cada um atravessa a aplicação. O risco é concreto: uma compra às 22h de 31/01 em Brasília é 01/02 em UTC, e um cálculo feito em UTC a põe no _Orçamento_ de fevereiro (RN-0070) e, com fechamento no dia 31, na _Fatura_ seguinte (RN-0053), divergindo do banco do usuário. E uma data sem horário gravada como meia-noite UTC é exibida como o dia anterior em qualquer fuso negativo.

## Alternativas consideradas

1. **Tudo como instante UTC, inclusive a data de negócio.** Padroniza um único tipo de tempo e a conversão fica toda na exibição. Descartada porque dá horário a um valor que não tem: "31/01" vira 31/01 00:00Z e é exibido como 30/01 em Brasília, e todo recorte por mês, fechamento ou "hoje" feito em UTC desloca as compras noturnas de mês, de _Orçamento_ e de _Fatura_.
2. **Tudo no horário local do servidor (Brasília).** Elimina a conversão no caso mais comum. Descartada porque amarra a regra a uma configuração de infraestrutura e torna impossível o fuso por _Usuário_ que RN-0129 exige.
3. **Data de negócio como instante com offset, guardando o fuso de origem.** Preserva toda a informação. Descartada porque a data de negócio é escolhida pelo usuário como dia, não como momento: guardar um horário que ninguém informou cria uma ambiguidade a resolver em cada leitura.

## Decisão

Há dois tipos de tempo e eles não se convertem um no outro. **Instantes** — criação, alteração, exclusão lógica, expiração de token, envio de notificação — são armazenados em UTC; a API aceita instantes em ISO-8601 com qualquer offset, converte para UTC na borda e responde sempre em UTC (`Z`), cabendo ao cliente converter na exibição. **Datas de negócio** — a **data** da _Transação_ e a do _Estorno_, e os dias e meses derivados delas — trafegam e são persistidas como data de calendário (`YYYY-MM-DD`), sem horário e sem conversão. A **data atual** é derivada em um único ponto do domínio, a partir do instante atual e do fuso IANA do _Usuário_; nenhuma regra lê o relógio diretamente.

## Consequências

### O que se ganha

- A data escolhida pelo usuário é a data exibida, em qualquer fuso, e o recorte de mês, de _Fatura_ e de _Orçamento_ coincide com o do banco dele.
- O instante técnico segue a padronização em UTC, sem ambiguidade de horário de verão nem de offset na borda.
- A derivação da data atual é testável sem depender do relógio da máquina.

### O que se aceita perder

- Dois tipos de tempo convivem no código e no banco, e nada além da revisão impede alguém de usar um instante onde cabe uma data de negócio.
- O que acontece "à meia-noite" — notificação das _Transações_ "Previstas" do dia (RN-0081), passagem da _Fatura_ a "Fechada" (RN-0090) — deixa de ser um evento global e passa a ocorrer por fuso de _Usuário_.
- A troca do fuso pelo _Usuário_ muda a sua data atual de imediato, o que pode antecipar ou adiar em um dia a situação inicial de um lançamento feito perto da meia-noite.
