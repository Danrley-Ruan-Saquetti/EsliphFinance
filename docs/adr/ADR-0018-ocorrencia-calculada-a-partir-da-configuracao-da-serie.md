---
status: proposed
date: 2026-12-28
scope: [server/src/domain/transaction, server/src/domain/account, server/src/domain/tag, server/src/infra/database]
supersedes:
superseded-by:
related: [RN-0059, RN-0060, RN-0062, RN-0053, RN-0063, RN-0066, RN-0067, RN-0103, RN-0115, RN-0204, RN-0205, RN-0212, DA-0014, DA-0020, DA-0021, ADR-0010, ADR-0015]
revisit-when: A edição com escopo (RN-0066) precisar de valores diferentes em trechos da mesma série, ou o cálculo das ocorrências aparecer como gargalo medido na listagem ou no saldo.
---

# ADR-0018 — Ocorrência calculada na leitura, a partir da configuração da série

## Contexto

A _Ocorrência_ da repetição "Padrão" só é gravada quando editada ou efetivada (RN-0063), e enquanto isso vale como _Transação_ "Prevista" em todas as regras (RN-0204). O ADR-0015 deu à repetição a tabela `recurrences`, mas não disse de onde saem a _Conta_, o **valor** e os outros dados da _Ocorrência_, nem como ela aparece para quem consulta.

A _Transação_ marcada para repetir está gravada e pode ser editada, efetivada em outra data ou excluída pelas rotas que já existem, que alcançam só ela.

## Alternativas consideradas

1. **Copiar os dados da _Transação_ marcada a cada leitura.** Não acrescenta colunas. Descartada porque editar a _Transação_ marcada mudaria todas as ocorrências, e excluí-la apagaria a série, quando a RN-0066 exige que o _Usuário_ escolha o escopo.
2. **Gravar as ocorrências até um horizonte e renovar por tarefa agendada.** As consultas existentes valeriam sem mudança. Descartada porque contradiz a RN-0063.
3. **Gerar as ocorrências no SQL, com `generate_series`.** O saldo sairia de uma consulta só. Descartada porque repetiria no banco as 13 frequências que `listOccurrenceDates` já calcula, e os testes unitários não provariam a versão do SQL.
4. **Guardar a configuração na repetição e calcular as ocorrências no domínio, na leitura.** Escolhida.

## Decisão

`recurrences` guarda a frequência, a data inicial, a **data final** e uma cópia dos dados da _Transação_ marcada. As _Tags_ ficam em `recurrence_tags`. As colunas novas são nulas no tipo "Parcelas".

`Recurrence.listOccurrences` devolve cada _Ocorrência_ como uma `Transaction` em memória, "Prevista", com o `recurrenceId` da série. A data inicial fica de fora, porque a _Transação_ marcada já a representa. O id dessa `Transaction` não identifica nada: a _Ocorrência_ é identificada pela repetição e pela data, e a API devolve `id: null`.

Toda consulta que considera _Transações_ "Previstas" soma as ocorrências às gravadas. Hoje são a listagem, o **saldo projetado** e o **valor total** e o detalhe da _Fatura_. O vínculo do _Cartão de Débito_ (RN-0103, RN-0212) e a exclusão da _Tag_ (RN-0115) também alcançam a configuração da série.

## Consequências

### O que se ganha

- Editar ou excluir a _Transação_ marcada não altera a série.
- Listar anos à frente não grava nada, e o sinal, a validação e a resposta da _Ocorrência_ são os da _Transação_.
- A edição e a efetivação de uma ocorrência podem partir da `Transaction` que o cálculo devolve.

### O que se aceita perder

- Os dados da série ficam duplicados na _Transação_ marcada, de propósito.
- Consulta nova sobre "Previstas" precisa lembrar das ocorrências. Nenhuma verificação automática acusa o esquecimento.
- A _Ocorrência_ não gravada não abre _Fatura_, porque a consulta não grava nada. O mês do cartão em que só ela cai não aparece na listagem de _Faturas_, até a resposta da DA-0020.
- O custo da listagem cresce com o número de séries e com o tamanho do intervalo. Por isso ela aceita no máximo 20 anos, de forma provisória (DA-0021). O **saldo projetado** e o **valor total** contam as datas por divisão, então o custo deles cresce só com o número de séries. Nenhum dos dois foi medido.
- Quando uma ocorrência passar a ser gravada (LIPH-88, LIPH-90), o cálculo precisa deixar de fora a data dela, e a _Transação_ precisa guardar a data original da ocorrência. Nada disso existe ainda, porque hoje só a _Transação_ marcada é gravada.
- A combinação de colunas nulas conforme o tipo é garantida pela entidade, como no ADR-0015.
