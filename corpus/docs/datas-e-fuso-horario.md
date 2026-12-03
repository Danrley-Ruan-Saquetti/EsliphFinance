---
id: datas-e-fuso-horario
title: Datas e fuso horário no EsliphFinance - qual é o dia de hoje
type: concept
surface: app
tags: [data, datas, fuso horário, horário, hoje, dia de hoje, data da transação, data do estorno, America/Sao_Paulo]
entities: [Fuso horário do Usuário, Data de calendário, Usuário, Transação, Estorno]
language: pt-BR
---

# Datas e fuso horário no EsliphFinance: qual é o dia de hoje

## Data da Transação e do estorno

A data de uma Transação e a data de um estorno são dias do calendário, sem horário. Elas não mudam com o fuso horário.

## O dia de hoje

Quando uma regra do EsliphFinance depende do dia de hoje, vale o dia no fuso horário da conta de usuário. Por exemplo: uma Transação com data futura é criada como "Prevista", e uma Transação com data de hoje ou anterior é criada como "Efetivada".

## Fuso horário da conta de usuário

O fuso horário é informado no cadastro da conta de usuário. Quando não é informado, é "America/Sao_Paulo".
