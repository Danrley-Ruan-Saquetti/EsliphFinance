---
id: transacao-prevista-e-efetivada
title: Transação Prevista e Efetivada - efetivar e reverter
type: concept
surface: app
tags: [prevista, efetivada, situação, efetivar, confirmar pagamento, reverter, efetivação automática, cartão de crédito, lançamento futuro, saldo projetado, agendado]
entities: [Transação, Situação da Transação, Efetivação, Reversão, Saldo, Saldo projetado]
language: pt-BR
---

# Transação Prevista e Efetivada: efetivar e reverter

No EsliphFinance, toda Transação tem uma situação: "Prevista" ou "Efetivada".

## Situação ao criar a Transação

- Uma Transação com data futura é criada como "Prevista".
- Uma Transação com data de hoje ou anterior é criada como "Efetivada".

A pessoa pode configurar que as Transações com data de hoje ou anterior também sejam criadas como "Prevista".

Uma Transação com data futura não pode estar "Efetivada".

O dia de hoje é o do fuso horário da conta de usuário.

## Saldo e saldo projetado

Só as Transações "Efetivadas" entram no saldo da Conta. As Transações "Previstas" com data até o fim do mês corrente entram no saldo projetado.

## Efetivar uma Transação

Efetivar é passar uma Transação de "Prevista" para "Efetivada".

- Só uma Transação "Prevista" pode ser efetivada. Uma Transação que já está "Efetivada" não pode ser efetivada de novo.
- Ao efetivar, é possível informar a data em que a Transação de fato aconteceu, e a data da Transação passa a ser essa.
- Numa Conta de cartão de crédito que não está conectada ao banco, a Transação "Prevista" é efetivada automaticamente quando chega a data dela.
- Numa Conta de grupo "Padrão" que não está conectada ao banco, a Transação não é efetivada automaticamente: é a pessoa que a efetiva.

## Reverter uma Transação

Reverter é voltar uma Transação de "Efetivada" para "Prevista".

- Só uma Transação "Efetivada" pode ser revertida. Uma Transação que já está "Prevista" não pode ser revertida.
- Uma Transação que tem estornos não pode ser revertida.
