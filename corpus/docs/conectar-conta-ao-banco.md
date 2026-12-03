---
id: conectar-conta-ao-banco
title: Conectar uma Conta ao banco pelo Open Finance
type: concept
surface: app
tags: [open finance, conectar banco, conectar conta, conexão, integração com o banco, importar transações, trazer do banco, sincronizar, sincronização, consentimento, renovar consentimento, desconectar, senha do banco, lançamento automático]
entities: [Conexão, Conta, Transação, Origem da Transação, Situação da Transação, Ajuste de saldo, Saldo]
language: pt-BR
---

# Conectar uma Conta ao banco pelo Open Finance

No EsliphFinance, uma Conta pode ser conectada à conta correspondente numa instituição financeira pelo Open Finance. Com a conexão, as movimentações da conta no banco são trazidas para o app como Transações, sem que você precise lançá-las.

## Como a conexão funciona

- A conexão precisa do seu consentimento, dado na própria instituição financeira.
- O app não guarda a senha nem outras credenciais do seu banco.
- Ao conectar, você escolhe a partir de que data as movimentações são trazidas. Se não escolher, elas são trazidas a partir do dia da conexão.
- O app sincroniza as Contas conectadas automaticamente, pelo menos uma vez por dia.
- As movimentações chegam como Transações "Efetivadas", com a origem "Open Finance".
- Ao terminar a primeira importação, o app registra um ajuste de saldo com a diferença entre o saldo que o banco informa e o saldo calculado pelo app.

## Validade do consentimento

- Quando a validade do consentimento acaba, a Conta deixa de trazer Transações do banco até você renovar o consentimento.
- O app avisa 7 dias antes do fim da validade do consentimento.

## Desconectar

Você pode desconectar uma Conta a qualquer momento. As Transações que já foram trazidas do banco continuam no app.
