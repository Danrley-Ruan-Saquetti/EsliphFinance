# Transações

> **Cobre** `server/src/domain/transaction` · **Requisitos** RF-0004 · RF-0008 · RF-0016 · RF-0017 · RNF-0004 · RNF-0008 · RN-0010 · RN-0011 · RN-0021 · RN-0022 · RN-0028 · RN-0037 · RN-0038 · RN-0039 · RN-0040 · RN-0041 · RN-0042 · RN-0043 · RN-0044 · RN-0045 · RN-0046 · RN-0048 · RN-0049 · RN-0050 · RN-0052 · RN-0053 · RN-0059 · RN-0060 · RN-0061 · RN-0062 · RN-0063 · RN-0064 · RN-0065 · RN-0066 · RN-0067 · RN-0086 · RN-0087 · RN-0088 · RN-0089 · RN-0095 · RN-0096 · RN-0097 · RN-0098 · RN-0101 · RN-0102 · RN-0104 · RN-0110 · RN-0111 · RN-0112 · RN-0113 · RN-0114 · RN-0115 · RN-0128 · RN-0129 · RN-0130 · RN-0131 · RN-0132 · RN-0133 · RN-0134 · RN-0135 · RN-0136 · RN-0155 · RN-0156 · RN-0188 · RN-0189 · RN-0190 · RN-0191 · RN-0192 · RN-0194 · RN-0197 · RN-0198 · RN-0199 · RN-0200 · RN-0201 · RN-0204 · RN-0205 · RN-0215 · RN-0216

A _Transação_ é o lançamento que move o dinheiro de uma _Conta_. Este contexto cobre a criação, a consulta, a listagem, a edição, a exclusão, a efetivação e a reversão de _Transações_ de "Receita", "Despesa" e "Transferência", o parcelamento, a _Repetição_ "Padrão" com as suas _Ocorrências_, o registro de _Estornos_ da "Despesa", o **ajuste de saldo** da _Conta_, e o **saldo** e o **saldo projetado** que saem deles.

## Modelo

A entidade `Transaction` guarda o dono, a **conta** (na _Transferência_, a **conta de origem**), a **conta de destino** da _Transferência_ (RN-0044), a **categoria**, o **cartão de débito** opcional (RN-0102), o **tipo**, o **valor**, a **descrição** opcional, a **data**, a **situação**, a **origem** (RN-0040), as _Tags_ (RN-0037), a _Repetição_ a que pertence (`recurrenceId`, RN-0059) e, quando ela é uma parcela, o número e o total (RN-0064). Os três enums usam o valor em inglês na API e no banco:

| Na regra | Enum | Valores na API e no banco |
| -------- | ---- | ------------------------- |
| Tipo (RN-0039) | `TransactionType` | `income`, `expense`, `transfer` |
| Situação (RN-0048) | `TransactionStatus` | `planned` ("Prevista"), `settled` ("Efetivada") |
| Origem (RN-0155) | `TransactionOrigin` | `manual`, `assistant`, `open_finance` |

`Transaction.create` lança `InvariantError` quando:

- o valor não é maior que zero (RN-0041);
- a descrição informada é vazia ou só tem espaços;
- a "Receita" ou a "Despesa" não tem categoria (RN-0042), ou a _Transferência_ tem (RN-0043);
- a "Receita" ou a _Transferência_ tem cartão de débito (RN-0102);
- a _Transferência_ não tem conta de destino, ou a "Receita" ou a "Despesa" tem (RN-0044);
- a conta de destino é a própria conta de origem (RN-0046).

O valor é sempre positivo, em centavos (`Money`, RNF-0004), e o sinal vem do tipo (RN-0041). Nada no modelo guarda valor negativo. `signedAmountFor(accountId)` dá o valor com o sinal que ele tem para uma _Conta_: a "Receita" é positiva, a "Despesa" é negativa, e a _Transferência_ é negativa para a conta de origem e positiva para a de destino.

`Transaction.edit` recebe só os dados editáveis (`TransactionEditableProps`: conta, conta de destino, categoria, cartão de débito, tipo, valor, descrição e data) e repete as mesmas verificações de `create`, antes de alterar qualquer campo. Ele também lança `InvariantError` quando o tipo muda de ou para "Transferência" (RN-0089), o que `canChangeTypeTo` responde sem lançar.

A entidade não tem método que altere a origem ou o dono: a origem é fixada na criação (RN-0156). A situação muda só por `settle(date)` e `revert()`, que lançam `InvariantError` quando a transação já está na situação de destino (RN-0086, RN-0087); os casos de uso conferem isso antes e respondem `left`, então a exceção só protege a invariante.

## Criação

`POST /transactions` recebe `accountId`, `categoryId`, `type`, `amount`, `date` e, opcionalmente, `description`, `debitCardId`, `tagIds` e `recurrence`, que a [divide em parcelas](#parcelamento) ou a [repete numa frequência](#repetição-padrão). A resposta é `201 { transaction, installments }`, com `installments` vazio na _Transação_ que não é parcelada. A situação e a origem não vêm do cliente: o schema descarta os campos que não declara, então um `origin` enviado é ignorado.

| Situação | Resposta |
| -------- | -------- |
| `type` fora de `income` e `expense` | `422 VALIDATION_FAILED` |
| `amount` não inteiro | `422 VALIDATION_FAILED` |
| `amount` zero ou negativo | `422 INVARIANT_VIOLATION` (RN-0041) |
| `date` fora de `AAAA-MM-DD` ou inexistente | `422 VALIDATION_FAILED` (RN-0128) |
| Conta ou categoria inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Conta arquivada | `422 ARCHIVED_ACCOUNT` (RN-0188) |
| Natureza da categoria incompatível com o tipo | `422 INCOMPATIBLE_CATEGORY_NATURE` (RN-0042) |
| Categoria arquivada, ou subcategoria de uma arquivada | `422 ARCHIVED_CATEGORY` (RN-0188, RN-0189) |
| Cartão de débito inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Cartão de débito arquivado | `422 ARCHIVED_DEBIT_CARD` (RN-0104, RN-0188) |
| Cartão de débito numa "Receita", ou vinculado a outra _Conta_ | `422 INCOMPATIBLE_DEBIT_CARD` (RN-0102) |
| Cartão de débito numa _Conta_ de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0102) |

Esta rota recusa o tipo `transfer`: a _Transferência_ tem rota e corpo próprios, descritos em [Transferência](#transferência).

### Natureza compatível

`Transaction.isCategoryNatureCompatible` decide a RN-0042: a "Receita" aceita a categoria de natureza "Receita" ou "Ambas", e a "Despesa" aceita "Despesa" ou "Ambas". A subcategoria é uma _Categoria_ como outra, e a regra olha a natureza dela, não a da pai.

A exceção da RN-0042 para a _Transação_ importada "A classificar" não existe ainda: a importação é de outro épico.

### Conta arquivada

A _Transação_ não é criada numa _Conta_ arquivada, e a edição não a leva para uma (RN-0188). Na _Transferência_, a recusa vale para a origem e para o destino. A _Transação_ que já usa a _Conta_ arquivada continua editável: reenviar a mesma _Conta_ não é troca, nem inverter a origem e o destino de uma _Transferência_ que já usa as duas.

A conferência lê a _Conta_ com trava, na mesma `UnitOfWork` da gravação, e o arquivamento simultâneo espera por ela ou é visto por ela. Quem confere mais de uma _Conta_ é `lockActiveAccounts`, que as trava em ordem de id: sem a ordem, duas _Transferências_ simultâneas em sentidos opostos esperariam uma pela outra. A _Conta_ excluída enquanto o lançamento esperava pela trava responde `404`.

### Categoria arquivada

`isCategorySelectable`, no contexto de _Categorias_, decide a RN-0188 e a RN-0189: a _Categoria_ arquivada não serve, e a subcategoria também não serve quando a categoria pai está arquivada, ainda que ela mesma não esteja. A conferência vem depois da natureza, então uma categoria arquivada e de natureza incompatível responde `INCOMPATIBLE_CATEGORY_NATURE`. A _Categoria_ é lida com trava, e a que foi excluída enquanto o lançamento esperava responde `404`.

### Cartão de débito

`validateDebitCard`, neste contexto, decide a RN-0102 para a criação e a edição, nesta ordem: o tipo precisa ser "Despesa", o cartão precisa existir e ser do _Usuário_, não pode estar arquivado (RN-0104, RN-0188), a _Conta_ precisa ser de grupo "Padrão" e o cartão precisa estar vinculado a ela. A _Transação_ guarda a mesma _Conta_ do cartão, então a despesa com cartão entra no **saldo** da **conta vinculada** pela soma que já existe, sem cálculo à parte (RN-0028).

A conferência do grupo é redundante com a do vínculo, porque o _Cartão de Débito_ só se vincula a _Conta_ "Padrão" (RN-0026) e a _Conta_ não troca de tipo de grupo (DA-0007). Ela fica explícita para que a _Conta_ de cartão de crédito responda `INCOMPATIBLE_ACCOUNT_GROUP_TYPE`, que diz a causa, em vez de `INCOMPATIBLE_DEBIT_CARD`.

A "Despesa" com cartão de débito não exige nada do resto do lançamento: a categoria, o valor, a data e a situação seguem as mesmas regras da despesa sem cartão.

### Situação inicial

`Transaction.statusOnCreation` decide a situação com a data da _Transação_ e a data atual no fuso do _Usuário_ (RN-0129), obtida por `clock.today(user.timeZone)`:

| Data | Preferência `createPastTransactionsAsPlanned` | Situação |
| ---- | --------------------------------------------- | -------- |
| Futura | qualquer | `planned` (RN-0049, RN-0131) |
| Hoje ou passada | desligada | `settled` (RN-0049) |
| Hoje ou passada | ligada | `planned` (RN-0130) |

A data futura nunca nasce `settled`, com ou sem a preferência (RN-0131). Por isso o caso de uso lê o _Usuário_: ele dá o fuso e a preferência.

### Fatura

A criação em _Conta_ de cartão atribui a _Transação_ à _Fatura_ cujo período contém a **data**, gravando a _Fatura_ se ela ainda não existir (RN-0052, RN-0053). A _Fatura_ e a _Transação_ são gravadas na mesma `UnitOfWork`. A _Transação_ não guarda referência para a _Fatura_: a atribuição sai da **data** (ADR-0013). Ver [Faturas](invoice.md#atribuição-do-lançamento).

## Transferência

`POST /transactions/transfers` recebe `accountId` (a conta de origem), `destinationAccountId`, `amount`, `date` e, opcionalmente, `description`, `tagIds` e `recurrence`, e responde `201 { transaction, installments }`, como a criação. O tipo não vem do cliente: a rota só cria `transfer`. A situação inicial segue a mesma [regra da criação](#situação-inicial), e a origem é sempre "Manual".

| Situação | Resposta |
| -------- | -------- |
| `categoryId` ou `debitCardId` informado | `422 VALIDATION_FAILED` (RN-0043, RN-0102) |
| `amount` zero ou negativo | `422 INVARIANT_VIOLATION` (RN-0041) |
| Conta de origem ou de destino inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Conta de origem igual à de destino | `422 TRANSFER_SAME_ACCOUNT` (RN-0046) |
| Conta de origem ou de destino de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0045) |
| Conta de origem ou de destino arquivada | `422 ARCHIVED_ACCOUNT` (RN-0188) |

`validateTransferAccounts`, neste contexto, decide a RN-0045 e a RN-0046 para a criação e a edição, nesta ordem: as duas _Contas_ existem e são do _Usuário_, não são a mesma, e as duas são de grupo "Padrão". A mesma conta responde `TRANSFER_SAME_ACCOUNT` antes da conferência do grupo, porque é a causa mais direta.

A _Transferência_ é **uma linha** em `transactions`, e a parcelada, uma linha por parcela: `account_id` é a origem e `destination_account_id` é o destino. Por isso a efetivação, a reversão e a exclusão valem para ela sem código a mais. O débito e o crédito de cada linha são atômicos pelo próprio `INSERT`, e a gravação de todas as parcelas é atômica pela `UnitOfWork` (RNF-0008). O porquê, as alternativas descartadas e o custo aceito estão no ADR-0014.

A _Transferência_ não tem categoria (RN-0043) e não entra nos totais de receita e despesa do [painel](dashboard.md) (RN-0047).

## Parcelamento

A criação e a _Transferência_ aceitam `recurrence: { type: "installments", installmentCount }`, que faz a _Transação_ se repetir em parcelas (RN-0059, RN-0060). O `amount` é o valor total, e a `date`, a da primeira parcela. A resposta traz as parcelas em `installments`, em ordem, e `transaction` é a primeira delas.

| Situação | Resposta |
| -------- | -------- |
| `type` diferente de `installments` e de `standard` | `422 VALIDATION_FAILED` (RN-0060) |
| `installmentCount` ausente, não inteiro ou menor que 2 | `422 VALIDATION_FAILED` (RN-0064) |
| `installmentCount` maior que 480 | `422 VALIDATION_FAILED`: limite técnico, não regra (DA-0015) |
| `amount` menor que um centavo por parcela | `422 INVARIANT_VIOLATION` (RN-0041) |

`Recurrence.planInstallments(amount, firstDate)` decide o que muda de uma parcela para a outra:

- o **valor**, por `Money.allocate`, com a diferença de arredondamento na primeira (RN-0065): R$ 100,00 em 3 vezes dá 33,34 + 33,33 + 33,33;
- a **data**, no mesmo dia do mês subsequente (RN-0197). Cada data parte da primeira, e não da anterior, então a série de 31/01 passa por 28/02 e volta a 31/03;
- a identificação, no Value Object `Installment`: a repetição, o número e o total (RN-0064).

O resto é igual em todas: _Contas_, categoria, cartão de débito, descrição e _Tags_. A situação sai da data de cada parcela, pela mesma [regra da criação](#situação-inicial) (RN-0049). Na _Conta_ de cartão, cada parcela é atribuída à _Fatura_ do seu período, que é aberta se ainda não existir (RN-0053).

A repetição, as parcelas e as _Faturas_ são gravadas na mesma `UnitOfWork`: se uma falha, nenhuma fica (RNF-0008).

Cada parcela é uma _Transação_ comum, com `installment: { recurrenceId, number, total }` na resposta de toda rota que a devolve, e `installment: null` nas outras. Efetivar, reverter ou estornar uma parcela alcança só ela, e as demais mantêm o número e o total. A edição e a [exclusão](#exclusão-com-escopo) alcançam o [escopo](#escopo-na-série) pedido. O porquê da tabela própria está no ADR-0015.

## Repetição Padrão

A criação e a _Transferência_ aceitam `recurrence: { type: "standard", frequency, endDate }`, que faz a _Transação_ se repetir na frequência (RN-0059, RN-0060, RN-0061). A `endDate` é opcional, e sem ela a série não tem fim (RN-0062). A **data** da _Transação_ é a data inicial da série.

| Situação | Resposta |
| -------- | -------- |
| `frequency` ausente ou fora das [13 da regra](#ocorrências-da-repetição) | `422 VALIDATION_FAILED` (RN-0061) |
| `endDate` fora de `AAAA-MM-DD` ou inexistente | `422 VALIDATION_FAILED` (RN-0128) |
| `endDate` anterior à `date` | `422 INVARIANT_VIOLATION` |
| `date` que não é um dia da frequência | `422 RECURRENCE_START_OUTSIDE_FREQUENCY`: recusa provisória, não regra (DA-0014) |

A criação grava só a _Transação_ marcada, com o `recurrenceId` da série. As _Ocorrências_ seguintes são calculadas na leitura e nunca gravadas por ela: a _Ocorrência_ é gravada quando é [editada sozinha](#escopo-na-série) ou [efetivada](#efetivação-da-ocorrência-calculada) (RN-0063). `Recurrence.listOccurrences` devolve cada uma como uma `Transaction` em memória, "Prevista" também quando a data já passou (RN-0204), com a _Conta_, a categoria, o cartão de débito, o **valor**, a **descrição** e as _Tags_ que a série guarda. Na _Conta_ de cartão, só a _Fatura_ da _Transação_ marcada é aberta.

A série tem a sua própria cópia desses dados. Efetivar a _Transação_ marcada alcança só ela, e as _Ocorrências_ continuam. A edição e a [exclusão](#exclusão-com-escopo) fazem o mesmo, a não ser que peçam outro [escopo](#escopo-na-série). O porquê está no ADR-0018.

As regras sobre _Transações_ alcançam a _Ocorrência_ não gravada (RN-0204):

| Consulta ou operação | Efeito da _Ocorrência_ |
| -------------------- | ---------------------- |
| [Listagem](#listagem) | aparece no intervalo, marcada como calculada |
| [Saldo projetado](#saldo-da-conta) | soma até o fim do mês corrente (RN-0205); o saldo não muda (RN-0050) |
| [Valor total e detalhe da _Fatura_](invoice.md#valor-total) | entra na _Fatura_ gravada cujo período contém a data (RN-0053); não abre _Fatura_ (DA-0020) |
| [Receitas e despesas do mês](dashboard.md#receitas-e-despesas-do-mês) | soma ao previsto do mês da data (RN-0142); a de _Transferência_ não soma (RN-0047) |
| [Gastos por _Categoria_](dashboard.md#gastos-por-categoria) | a de "Despesa" soma ao previsto da **categoria** dela no mês da data (RN-0143) |
| [Consumo do _Orçamento_](budget.md#consumo-do-mês) | a de "Despesa" consome o _Orçamento_ da **categoria** dela e o da **categoria** pai no mês da data (RN-0070) |
| Exclusão e troca da conta vinculada do _Cartão de Débito_ | bloqueia as duas (RN-0103, RN-0212) |
| [Exclusão da _Conta_](account.md#exclusão-da-conta) | bloqueia (RN-0024) |
| [Exclusão da _Categoria_](category.md#exclusão) | bloqueia (RN-0034) |
| Exclusão da _Tag_ | a _Tag_ sai da série (RN-0115) |

A recusa da DA-0014 mora em `validateRecurrenceStart`. O cálculo já funciona com a data fora da frequência, então aceitar essa data é remover a verificação.

## Encerramento das repetições da Conta

`PATCH /accounts/:accountId/end-recurrences` encerra de uma vez todas as repetições vinculadas à _Conta_ (RN-0110) e responde `204`. É uma **ação de risco** (RN-0113): o corpo precisa trazer `{ "confirmed": true }`, ou nada é lido nem gravado (RN-0114). Ver [Segurança](../security.md#o-que-exige-confirmação-ação-de-risco).

O `EndAccountRecurrencesUseCase` usa a data atual do fuso do _Usuário_ (RN-0129) e faz as duas gravações na mesma `UnitOfWork` (RNF-0008):

| O que | Efeito |
| ----- | ------ |
| Repetição "Padrão" sem **data final** ou com **data final** futura | a **data final** passa a ser a data atual (RN-0111) |
| Repetição "Padrão" que já terminou | nada: trazer a **data final** para hoje criaria _Ocorrências_ novas |
| Repetição "Padrão" que ainda não começou | a **data final** passa a ser a data atual, anterior à inicial, e a série fica sem _Ocorrências_ (RN-0111) |
| Parcela "Prevista" com **data** posterior à atual | é excluída, com os vínculos com _Tags_ (RN-0112) |
| Parcela "Efetivada", ou "Prevista" com **data** de hoje ou passada | permanece (RN-0112) |
| Transação futura que não é parcela, inclusive a marcada com a repetição "Padrão" | permanece, de forma provisória (DA-0032) |

A repetição "Padrão" está vinculada às _Contas_ que a série guarda, e a parcela, às dela mesma. Na _Transferência_ valem as duas pontas: encerrar as repetições da conta de destino encerra também a série que sai de outra _Conta_. Se uma parcela foi movida para outra _Conta_, encerrar as repetições da original não a alcança. A série [dividida](#escopo-na-série) é encerrada trecho a trecho: só os que usam a _Conta_.

As parcelas que ficam mantêm o número e o total. Na _Conta_ de cartão, a _Fatura_ das parcelas excluídas continua gravada, sem elas no **valor total**, como na [exclusão](#exclusão) de uma _Transação_.

O encerramento retira impedimentos do [arquivamento da _Conta_](account.md#arquivamento-da-conta), que são a repetição ainda ativa e as parcelas futuras (RN-0109), mas nem sempre basta para arquivá-la. A série encerrada continua com as _Ocorrências_ não gravadas até a data atual, que contam como "Previstas" (RN-0204), e as "Previstas" que permanecem também impedem.

A _Conta_ é lida com `FOR NO KEY UPDATE`, a mesma trava da criação e da _Transferência_: uma repetição criada ao mesmo tempo ou confirma antes, e é encerrada, ou espera e fica depois da operação. Ver [Persistência](../persistence.md#transação-entre-repositórios).

Como a série pode terminar antes de começar, a recusa da **data final** anterior à da _Transação_ vale só na criação, em `createRecurrence`, e não em `Recurrence.create`, que também reconstrói a série lida do banco.

| Situação | Resposta |
| -------- | -------- |
| `confirmed` ausente ou `false` | `422 RISKY_ACTION_NOT_CONFIRMED` (RN-0114) |
| `confirmed` que não é booleano, ou `accountId` que não é UUID | `422 VALIDATION_FAILED` |
| _Conta_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| _Conta_ sem repetições, ou já encerradas | `204`, sem alterar nada |

## Tags

A _Transação_ tem nenhuma, uma ou várias _Tags_ (RN-0037), guardadas em `Transaction.tagIds`. As três rotas que gravam a _Transação_ aceitam `tagIds`, uma lista de identificadores de _Tags_ do _Usuário_: a criação, a _Transferência_ e a edição. Na criação, a lista ausente grava a _Transação_ sem _Tags_. Na edição, a lista ausente mantém as _Tags_, e a lista informada substitui todas elas. A resposta traz `tagIds` em toda rota que devolve a _Transação_.

| Situação | Resposta |
| -------- | -------- |
| _Tag_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| `tagIds` que não é lista, ou item que não é UUID | `422 VALIDATION_FAILED` |

`validateTags`, neste contexto, confere a lista inteira numa consulta só (`TagsRepository.findManyByIds`), e uma _Tag_ alheia no meio da lista recusa a gravação toda, sem gravar as outras. A mesma _Tag_ repetida na lista é guardada uma vez: a entidade descarta a repetição em `create` e em `replaceTags`, porque a regra fala em a _Transação_ possuir a _Tag_, e não em quantas vezes.

A _Tag_ não depende da categoria (RN-0038): nenhuma conferência cruza as duas, e a mesma _Tag_ serve a _Transações_ de categorias e tipos diferentes, inclusive à _Transferência_, que não tem categoria. As _Tags_ também não mexem em nada do resto: a edição só de `tagIds` é aceita na despesa com _Estornos_, na "Efetivada" e na que usa categoria ou cartão de débito arquivados, porque não troca nenhum desses campos.

A exclusão da _Tag_ a remove de todas as _Transações_, que continuam gravadas, e das séries de _Repetição_ (RN-0115, RN-0204). A exclusão da _Transação_ apaga os vínculos dela e mantém as _Tags_. Ver [Tags](tag.md#exclusão).

## Consulta

`GET /transactions/:transactionId` devolve uma _Transação_. A de outro usuário responde `404`, como a inexistente (RN-0011, ADR-0007). O id que não é UUID responde `422` antes de chegar ao caso de uso. O `TransactionPresenter` não expõe o dono, devolve o valor como `{ amountInCents, formatted }` e a data como `AAAA-MM-DD`.

## Listagem

`GET /transactions?from=AAAA-MM-DD&to=AAAA-MM-DD` devolve as _Transações_ do _Usuário_ com **data** no intervalo, incluindo os dois extremos. O intervalo é obrigatório e a data final não pode ser anterior à inicial. O filtro opcional `accountId` restringe a uma _Conta_, e a _Transferência_ entra na lista das duas pontas: a da conta de origem e a da conta de destino.

| Situação | Resposta |
| -------- | -------- |
| `from` ou `to` ausente ou fora de `AAAA-MM-DD` | `422 VALIDATION_FAILED` (RN-0128) |
| `to` anterior a `from` | `422 VALIDATION_FAILED`, no campo `to` |
| Intervalo maior que 20 anos, contado em meses de calendário | `422 VALIDATION_FAILED`, no campo `to`: limite técnico, não regra (DA-0021) |
| `accountId` que não é UUID | `422 VALIDATION_FAILED` |
| `accountId` inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |

O dono vem do token, e o repositório filtra por ele: nenhuma _Transação_ de outro _Usuário_ entra na lista (RN-0010, RN-0011). A _Conta_ do filtro é conferida antes, para que a _Conta_ alheia responda `404` como na criação, em vez de uma lista vazia que não diferencia "sem lançamentos" de "conta errada".

A lista junta as _Transações_ gravadas e as _Ocorrências_ calculadas das [séries](#repetição-padrão) do _Usuário_ no intervalo (RN-0063, RN-0204). Cada item traz `isCalculatedOccurrence`. Na _Ocorrência_ calculada ele é `true`, o `id` é `null`, porque não há registro para consultar, e `recurrenceId` com `date` é o que a identifica.

A ordem é a do extrato: **data** crescente, depois o instante de criação e, no empate, o id, para que a ordem seja estável entre chamadas. A _Ocorrência_ calculada usa o instante de criação e o id da série. Não há paginação: o intervalo é o que limita o tamanho da resposta, e o teto de 20 anos existe porque uma série diária sem **data final** geraria uma _Ocorrência_ por dia até onde a requisição pedisse (DA-0021).

## Edição

`PATCH /transactions/:transactionId` recebe, todos opcionais, `accountId`, `destinationAccountId`, `categoryId`, `debitCardId`, `type`, `amount`, `description`, `date` e `tagIds`. O campo ausente fica como está, `description: null` remove a descrição, `debitCardId: null` remove o cartão de débito, e `tagIds` substitui todas as _Tags_ (`tagIds: []` remove todas). A situação e a origem não vêm do cliente: o schema descarta `status` e `origin` (RN-0156).

O `EditTransactionUseCase` valida tudo antes de alterar a entidade, então uma edição recusada não deixa nenhum campo mudado:

| Situação | Resposta |
| -------- | -------- |
| Transação, conta, categoria ou cartão de débito inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Tipo de ou para "Transferência" | `422 TRANSACTION_TYPE_CHANGE_NOT_ALLOWED` (RN-0089) |
| `categoryId` numa _Transferência_, ou `destinationAccountId` numa "Receita" ou "Despesa" | `422 INCOMPATIBLE_TRANSACTION_FIELD` (RN-0043, RN-0044) |
| Conta de origem ou de destino resultante inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Troca para uma conta arquivada, na origem ou no destino | `422 ARCHIVED_ACCOUNT` (RN-0188) |
| Conta de origem igual à de destino | `422 TRANSFER_SAME_ACCOUNT` (RN-0046) |
| Conta de origem ou de destino de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0045) |
| Natureza da categoria incompatível com o tipo resultante | `422 INCOMPATIBLE_CATEGORY_NATURE` (RN-0042) |
| Troca para uma categoria arquivada, ou subcategoria de uma arquivada | `422 ARCHIVED_CATEGORY` (RN-0188, RN-0189) |
| Data futura numa transação `settled` | `422 SETTLED_TRANSACTION_WITH_FUTURE_DATE` (RN-0131) |
| Troca para um cartão de débito arquivado | `422 ARCHIVED_DEBIT_CARD` (RN-0104, RN-0188) |
| Cartão de débito resultante numa "Receita", ou vinculado a outra _Conta_ | `422 INCOMPATIBLE_DEBIT_CARD` (RN-0102) |
| Cartão de débito resultante numa _Conta_ de grupo "Cartão de Crédito" | `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` (RN-0102) |
| `amount` zero ou negativo | `422 INVARIANT_VIOLATION` (RN-0041) |
| Troca de tipo da transação que tem _Estornos_ | `422 TRANSACTION_TYPE_CHANGE_NOT_ALLOWED` (RN-0191) |
| `amount` menor que a soma dos _Estornos_ | `422 REFUNDS_EXCEED_TRANSACTION_AMOUNT` (RN-0192) |

Trocar "Receita" por "Despesa", e o contrário, é aceito. A compatibilidade da RN-0042 é conferida contra o tipo e a categoria resultantes sempre que um dos dois vem na requisição: trocar só o tipo confere a categoria atual, que precisa servir ao tipo novo (a de natureza "Ambas" serve aos dois). Na rota, `type` aceita os três tipos, e a troca de ou para "Transferência" responde `TRANSACTION_TYPE_CHANGE_NOT_ALLOWED`; reenviar `transfer` na própria _Transferência_ não é troca.

Na _Transferência_, a conta de origem e a de destino são conferidas de novo, pela mesma `validateTransferAccounts` da criação, sempre que `accountId` ou `destinationAccountId` vem na requisição. A conferência usa as duas contas resultantes: trocar só a origem para a conta que já é o destino responde `TRANSFER_SAME_ACCOUNT`.

A recusa da categoria arquivada só vale quando a requisição troca a categoria. A _Transação_ que já usa uma categoria arquivada continua editável nos demais campos, e reenviar o mesmo `categoryId` não é troca (RN-0188).

O cartão de débito é conferido contra o tipo, a _Conta_ e o cartão resultantes sempre que um dos três vem na requisição. A edição não remove o cartão sozinha: trocar a _Conta_ ou passar a "Despesa" para "Receita" com o cartão mantido responde `422`, e a requisição precisa trazer o cartão da nova _Conta_ ou `debitCardId: null`. Alterar só o valor, a descrição ou a data não confere o cartão de novo.

A recusa do cartão de débito arquivado só vale quando a requisição troca o cartão, como na categoria: a _Transação_ que já usa um cartão arquivado continua editável nos demais campos, e reenviar o mesmo `debitCardId` não é troca (RN-0188). `validateDebitCard` recebe essa decisão em `rejectArchived`, que a criação passa sempre como `true`.

Quando a edição traz `accountId` ou `date` e a _Conta_ resultante é de cartão, a _Transação_ passa à _Fatura_ da nova **data**, que é aberta se ainda não existir (RN-0053, RN-0093). Quando ela traz `accountId`, os _Estornos_ vão junto para a nova _Conta_ (RN-0095), e a _Fatura_ da **data** de cada um também é aberta (RN-0058). A gravação é atômica com a da _Transação_.

A data atual da RN-0131 é a do fuso do _Usuário_ (RN-0129), e o caso de uso só lê o _Usuário_ quando a requisição traz `date` e a transação está `settled`. A transação `planned` aceita data futura e continua `planned`: a edição não recalcula a situação, que é decidida na criação (RN-0049) e muda pela efetivação e pela reversão.

### Escopo na série

A edição de uma _Transação_ que se repete aceita `scope`, com o alcance da RN-0066. Sem ele, vale `only_this`.

| Na regra | `RecurrenceEditScope` | O que muda |
| -------- | --------------------- | ---------- |
| "Somente esta" | `only_this` | a _Transação_ ou a _Ocorrência_ pedida |
| "Esta e as futuras" | `this_and_future` | ela e as seguintes, pelo número da parcela ou pela data original da _Ocorrência_ |
| "Todas" | `all` | a série inteira, inclusive as "Efetivadas" |

A _Transação_ gravada é editada em `PATCH /transactions/:transactionId`. A _Ocorrência_ calculada não tem id, e é editada em `PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate`, com o mesmo corpo. As duas rotas usam o `TransactionEditor`, que tem as validações da tabela acima, e, nos dois escopos maiores, o `SeriesEditor`.

**A _Ocorrência_ editada sozinha é gravada** (RN-0063), "Prevista", com a data original em `occurrenceDate`. `saveOccurrence` grava a _Transação_, abre a _Fatura_ da **data** na _Conta_ de cartão (RN-0053) e anota a data na série, que deixa de calculá-la. A anotação não sai com a _Transação_: excluir a _Ocorrência_ gravada não a traz de volta.

**A edição individual é uma exceção** (RN-0067). `isException` marca a _Transação_ de uma série editada com `only_this`, e as edições seguintes da série a pulam. A única que a altera é a que parte dela mesma, de forma provisória (DA-0041), e ela continua exceção. A efetivação não cria exceção.

**"Esta e as futuras" divide a repetição "Padrão"** em dois trechos, cada um numa linha de `recurrences` com os seus dados (ADR-0019). O primeiro termina na última _Ocorrência_ que ainda tem, ou na data inicial quando não resta nenhuma, para não impedir o arquivamento da _Conta_ sem motivo (RN-0109). O segundo começa na data pedida (`effectiveFrom`), com a mesma data inicial: a série do dia 31 continua no dia 31 (RN-0200). Os trechos têm o mesmo `originId`, e "Todas" alcança todos eles. Partindo da _Transação_ marcada, ou da data em que um trecho já começa, não há divisão.

**Só muda o campo informado.** O **valor** é o de cada parcela ou _Ocorrência_ do escopo, sem redistribuir o arredondamento do parcelamento (RN-0201). A categoria e o _Cartão de Débito_ arquivados que a repetição já usa podem ser mantidos (RN-0216).

Tudo é validado antes da primeira gravação, na mesma `UnitOfWork`. Se um item do escopo recusa a alteração, como a parcela com _Estornos_ acima do novo **valor** (RN-0192), nada muda (RNF-0008). O trecho sem nenhuma _Ocorrência_ a calcular no escopo não recusa nada: se os dados novos não servem nele, ele fica como estava.

| Situação | Resposta |
| -------- | -------- |
| `scope` fora dos três valores, ou `occurrenceDate` inexistente ou fora de `AAAA-MM-DD` | `422 VALIDATION_FAILED` |
| `this_and_future` ou `all` numa _Transação_ que não se repete | `422 INCOMPATIBLE_TRANSACTION_FIELD` |
| `date` com `this_and_future` ou `all` | `422 SERIES_DATE_CHANGE_NOT_ALLOWED`: recusa provisória, não regra (DA-0040) |
| Repetição inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Data que a série não gera, ou de _Ocorrência_ já gravada | `404`: a gravada é editada pelo id |

## Efetivação e reversão

`PATCH /transactions/:transactionId/settle` passa a transação de `planned` a `settled`, e `PATCH /transactions/:transactionId/revert` faz o caminho de volta. As duas respondem `200 { transaction }`.

A efetivação aceita, opcionalmente, `date`: a data em que a transação de fato ocorreu, que substitui a **data** dela (RN-0088). Sem `date`, a data fica como está. O corpo pode ser omitido. Na _Conta_ de cartão, a data informada leva a _Transação_ à _Fatura_ dessa data, que é aberta se ainda não existir (RN-0053, RN-0093).

| Situação | Resposta |
| -------- | -------- |
| Efetivar a transação já `settled` | `409 TRANSACTION_STATUS_CONFLICT` (RN-0086) |
| Reverter a transação já `planned` | `409 TRANSACTION_STATUS_CONFLICT` (RN-0087) |
| Reverter a transação que tem _Estornos_ | `409 TRANSACTION_STATUS_CONFLICT` (RN-0190) |
| Efetivar com data futura, informada ou a atual da transação | `422 SETTLED_TRANSACTION_WITH_FUTURE_DATE` (RN-0131) |
| `date` fora de `AAAA-MM-DD` ou inexistente | `422 VALIDATION_FAILED` (RN-0128) |
| Transação inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |

A RN-0131 vale para a data que a transação terá depois da efetivação: a informada, ou a atual quando nenhuma vem. Por isso a "Prevista" com data futura só é efetivada quando a requisição traz uma data de hoje ou anterior. A data atual é a do fuso do _Usuário_ (RN-0129), e a conferência da situação vem antes da leitura do _Usuário_, então efetivar a transação já `settled` responde `409` sem consultá-lo.

As duas leem a _Transação_ com trava e gravam na mesma `UnitOfWork`: o `save` regrava a linha inteira, e sem a trava ele desfaria a edição simultânea da série. Ver [Persistência](../persistence.md).

### Efetivação da ocorrência calculada

`PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate/settle` efetiva a _Ocorrência_ que ainda não foi gravada, com o mesmo corpo e a mesma resposta da efetivação da _Transação_. O `SettleOccurrenceUseCase` a grava já como `settled`, por `saveOccurrence` (RN-0063). A regra da data é a mesma, em `settleOnDate`: a _Ocorrência_ de data futura só é efetivada com uma `date` de hoje ou anterior (RN-0131).

A `date` vale só para essa _Ocorrência_ (RN-0088). A data original fica em `occurrenceDate`, é ela que a série deixa de calcular, e as outras datas não mudam. Efetivar não cria uma [exceção](#escopo-na-série).

A data que a série não gera, já [excluída](#exclusão-com-escopo), e a _Ocorrência_ já gravada respondem `404`. A gravada é efetivada pelo id, e é nessa rota que a já `settled` responde `409` (RN-0086).

### Reversão

A reversão não mexe na data: a transação volta a `planned` com a data que tinha, inclusive a passada. Ela não é desfeita por nada automático: a efetivação automática do cartão (RN-0187) ainda não existe, e o que fazer com a "Prevista" do cartão cuja data já passou está em aberto na DA-0010.

O conflito de situação responde `409`, e não `422`, porque o pedido é válido e só colide com o estado atual do registro: repetir a efetivação que já aconteceu é o caso típico.

As restrições de quem tem _Estornos_ só leem a soma deles quando a requisição traz `type` diferente do atual ou `amount`. A troca de tipo é recusada com qualquer _Estorno_ (RN-0191), e o valor pode baixar até a soma dos _Estornos_, inclusive igual a ela, mas não abaixo (RN-0192). A edição da data, da conta ou da categoria segue livre.

## Exclusão

`DELETE /transactions/:transactionId` apaga a linha da tabela, junto com os _Estornos_ dela, e responde `204` (RN-0101). A de outro usuário responde `404`, como a inexistente. As duas remoções são gravadas na mesma `UnitOfWork`, e a chave estrangeira de `refunds` não tem `ON DELETE CASCADE`: a remoção é do caso de uso, não do banco, para que a regra fique visível no domínio e testada no unitário.

A primeira leitura é `TransactionsRepository.findByIdForUpdate`, dentro da `UnitOfWork`. A exclusão trava a _Transação_ antes de apagar os _Estornos_ e os vínculos com _Tags_, na mesma ordem do [encerramento das repetições da _Conta_](#encerramento-das-repetições-da-conta): se os dois alcançam a mesma parcela, um espera o outro, e a exclusão que chega depois responde `404`.

### Exclusão com escopo

A exclusão na série aceita os mesmos três [escopos](#escopo-na-série) da edição (RN-0066), no parâmetro de consulta `scope`, porque o corpo de um `DELETE` pode ser descartado no caminho. Sem ele, vale `only_this`. A _Transação_ gravada é excluída em `DELETE /transactions/:transactionId`, e a _Ocorrência_ calculada, em `DELETE /recurrences/:recurrenceId/occurrences/:occurrenceDate`.

| Escopo | Repetição "Padrão" | Parcelas |
| ------ | ------------------ | -------- |
| `only_this` | a data deixa de ser calculada, sem gravar _Transação_; a gravada é apagada, e a data dela já não era calculada | a parcela é apagada |
| `this_and_future` | o trecho que contém a data termina na última _Ocorrência_ anterior que ainda não foi gravada; os trechos seguintes e as gravadas a partir dela são apagados | a parcela e as de número maior são apagadas |
| `all` | todos os trechos e todas as gravadas são apagados | a repetição e todas as parcelas são apagadas |

O `SeriesRemover` cuida dos dois escopos maiores. Eles apagam também as "Efetivadas" do escopo, e cada _Transação_ apagada leva os seus _Estornos_ (RN-0101). A _Ocorrência_ gravada é comparada pela data original, e não pela data editada. As _Ocorrências_ editadas sozinhas são apagadas com as outras, de forma provisória (DA-0044).

"Esta e as futuras" a partir da _Transação_ marcada ou da primeira parcela alcança a série inteira e apaga também a linha de `recurrences`. As parcelas que ficam mantêm o número e o total. Tudo é gravado na mesma `UnitOfWork` (RNF-0008).

| Situação | Resposta |
| -------- | -------- |
| `scope` fora dos três valores, ou `occurrenceDate` inexistente ou fora de `AAAA-MM-DD` | `422 VALIDATION_FAILED` |
| `this_and_future` ou `all` numa _Transação_ que não se repete | `422 INCOMPATIBLE_TRANSACTION_FIELD` |
| Repetição inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Data que a série não gera, já excluída, ou de _Ocorrência_ já gravada | `404`: a gravada é excluída pelo id |

## Estornos

`POST /transactions/:transactionId/refunds` recebe `amount` e `date` e responde `201 { refund }` (RF-0016, RN-0096). O _Estorno_ é a entidade `Refund`, deste contexto, com o dono, a _Transação_ estornada, o **valor** (`Money`, maior que zero) e a **data** (`LocalDate`, RN-0128). Ele não guarda a _Conta_: ela é sempre a da _Transação_ estornada (RN-0095), inclusive depois de uma edição que troque a _Conta_ da despesa.

| Situação | Resposta |
| -------- | -------- |
| Transação inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| Transação que não é "Despesa" | `422 TRANSACTION_NOT_REFUNDABLE` (RN-0095) |
| "Despesa" `planned` | `409 TRANSACTION_STATUS_CONFLICT` (RN-0097) |
| `date` anterior à da despesa ou posterior à data atual | `422 REFUND_DATE_OUT_OF_RANGE` (RN-0215) |
| Soma dos _Estornos_ com o novo maior que o valor da despesa | `422 REFUNDS_EXCEED_TRANSACTION_AMOUNT` (RN-0098) |
| `amount` zero ou negativo | `422 INVARIANT_VIOLATION` |
| `amount` não inteiro, `date` fora de `AAAA-MM-DD` ou inexistente | `422 VALIDATION_FAILED` (RN-0128) |

A soma pode chegar exatamente ao valor da despesa, no estorno total, e o centavo a mais é recusado. O registro inteiro roda numa `UnitOfWork`, e a primeira leitura é `TransactionsRepository.findByIdForUpdate`, que no Drizzle faz `SELECT ... FOR UPDATE` na linha da despesa. O segundo registro simultâneo na mesma despesa espera o primeiro confirmar e só então soma os _Estornos_ gravados, então dois registros ao mesmo tempo não ultrapassam o valor juntos (RN-0098). A trava vale só para a mesma despesa: registros em despesas diferentes não esperam um pelo outro. A exceção é a _Conta_ de cartão sem _Fatura_ no período da **data**: dois _Estornos_ simultâneos de despesas diferentes tentam abrir a mesma _Fatura_ e disputam o índice único de `invoices`. O segundo espera o primeiro confirmar e responde 500, sem gravar o _Estorno_. Ver [Faturas](invoice.md#persistência). No in-memory a leitura é a mesma do `findById`, porque os testes unitários não exercitam concorrência; quem prova a trava é o e2e, com dez registros simultâneos.

A **data** do _Estorno_ vai da **data** da despesa até a data atual, com os dois extremos aceitos (RN-0215). A data atual é a do fuso do _Usuário_ (RN-0129), lido só depois de a data passar pela conferência com a da despesa. Como o _Estorno_ não tem data futura, todo _Estorno_ gravado entra no saldo. Na _Conta_ de cartão, ele abate a _Fatura_ cujo período contém a sua **data**, que é aberta no registro se ainda não existir (RN-0058). Ver [Faturas](invoice.md#valor-total). A edição e a exclusão do _Estorno_ (RN-0193) e a listagem não têm rota ainda.

## Saldo da Conta

`GET /accounts/:accountId/balance` devolve `{ balance, projectedBalance }`, os dois no formato do `MoneyPresenter`. A rota fica no `AccountController`, porque o recurso é a _Conta_, mas o `GetAccountBalanceUseCase` mora neste contexto: o saldo sai das _Transações_, e o contexto de transações já depende do de contas, nunca o contrário.

| Valor | Cálculo |
| ----- | ------- |
| `balance` | **saldo inicial** + "Receitas" "Efetivadas" − "Despesas" "Efetivadas" ± _Transferências_ "Efetivadas" + _Estornos_ + **ajustes de saldo**, cada um com o seu sinal − **pagamentos** de _Fatura_ (RN-0021, RN-0050) |
| `projectedBalance` | `balance` + "Receitas" "Previstas" − "Despesas" "Previstas" ± _Transferências_ "Previstas", gravadas ou calculadas, com **data** até o fim do mês corrente (RN-0050, RN-0204, RN-0205) |

A _Transferência_ subtrai da conta de origem e soma na de destino, então a soma dos saldos das duas _Contas_ não muda (RN-0021, RN-0044).

O fim do mês corrente é o de `clock.today(user.timeZone).endOfMonth()`, então o mês vira na meia-noite do fuso do _Usuário_, e não na de UTC (RN-0129). A "Prevista" com data passada, que a preferência `createPastTransactionsAsPlanned` cria, entra no projetado, porque a data dela também é anterior ao fim do mês. O saldo pode ser negativo (RN-0136): `Money` aceita centavos negativos, e nada no cálculo os recusa.

| Situação | Resposta |
| -------- | -------- |
| _Conta_ de grupo "Cartão de Crédito" | `422 ACCOUNT_WITHOUT_BALANCE` (RN-0022) |
| _Conta_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| `accountId` que não é UUID | `422 VALIDATION_FAILED` |

A _Conta_ de cartão responde erro, e não `balance: null`, porque a rota existe só para o saldo: pedir o saldo do cartão é pedir algo que a regra diz não existir, e o `422` deixa isso explícito para o cliente. O `AccountPresenter`, que mostra a _Conta_ inteira, segue com `initialBalance: null` no cartão.

A soma é feita no banco, numa consulta só: a porta `TransactionsRepository.sumSignedAmountsByAccountId(accountId, plannedUntil)` devolve `{ settled, plannedUntil }`, as somas assinadas das "Efetivadas" e das "Previstas" até a data, sobre as _Transações_ em que a _Conta_ é `account_id` ou `destination_account_id`. O sinal é o de `signedAmountFor`: positivo na "Receita" e na _Transferência_ em que a _Conta_ é o destino, negativo no resto. O Drizzle usa `sum(...) filter (where ...)` sobre a expressão `case` do sinal, e o in-memory percorre a lista com `signedAmountFor`. Carregar as _Transações_ para somar na aplicação custaria uma linha transferida por lançamento, a cada consulta de saldo.

Os _Estornos_ entram por uma segunda consulta, `RefundsRepository.sumAmountsByAccountIds(accountIds)`, que soma os _Estornos_ das _Transações_ da _Conta_ por um `join` com `transactions`. Como só a "Despesa" "Efetivada" recebe _Estorno_ e a reversão dela fica bloqueada (RN-0190), todo _Estorno_ somado é de uma despesa que já está no `balance`. Os **ajustes de saldo** entram por uma terceira, `BalanceAdjustmentsRepository.sumAmountsByAccountIds(accountIds)`. Os **pagamentos** de _Fatura_ debitados na _Conta_ saem por uma quarta, `InvoicePaymentsRepository.sumAmountsByAccountIds(accountIds)`, e todos já diminuem o `balance`, porque o **pagamento** não tem data futura (DA-0019); ver [Faturas](invoice.md#pagamento). O `projectedBalance` parte do `balance` e herda os três.

As _Ocorrências_ não gravadas entram só no `projectedBalance`, por uma quinta consulta, `RecurrencesRepository.findManyStandard`, que traz as séries da _Conta_ iniciadas até o fim do mês corrente. `Recurrence.sumOccurrencesFor` conta as datas de cada série por divisão, com `countOccurrenceDates`, e multiplica pelo valor com sinal: o custo não cresce com o tempo desde o início da série. A _Ocorrência_ com data passada também entra, porque continua "Prevista" até ser efetivada.

O cálculo do que está gravado fica na função `calculateAccountBalance`, chamada pela consulta do saldo e pelo registro do **ajuste de saldo**. O ajuste é a diferença para o saldo que a consulta mostra, então os dois precisam do mesmo cálculo. As parcelas do `balance` são somadas em `composeBalance`, função interna do mesmo arquivo: uma parcela nova entra ali e vale para ambos. As _Ocorrências_ ficam fora de `calculateAccountBalance` porque não alteram o `balance`, que é a base do ajuste.

O progresso da _Meta_ e o **saldo consolidado** do painel precisam só do `balance`, sem data nenhuma. `calculateSettledBalance`, no mesmo arquivo, o devolve a partir de `TransactionsRepository.sumSettledAmountsByAccountIds(accountIds)`. A composição com os _Estornos_, os ajustes e os **pagamentos** passa pela mesma `composeBalance`, então uma parcela nova do saldo vale também para os dois. Ver [Metas](goal.md#progresso) e [Painel](dashboard.md#saldo-consolidado).

As quatro somas recebem uma lista de _Contas_ e devolvem um total só. O saldo de uma _Conta_ passa a lista com ela, e o **saldo consolidado** passa todas as que entram na soma. A _Transferência_ entre duas _Contas_ da lista entra com os dois sinais e se anula; a que tem só uma ponta na lista conta só essa ponta. No Drizzle, por isso, o sinal é a entrada menos a saída, cada uma no seu `case`.

## Ajuste de saldo

O **ajuste de saldo** corrige a _Conta_ "Padrão" cujo saldo calculado não bate com o real (RF-0017). `POST /balance-adjustments` recebe `accountId` e `actualBalance`, o saldo real em centavos, e responde `201 { balanceAdjustment }`. O valor gravado é `actualBalance` menos o `balance` calculado (RN-0132), então o `balance` seguinte é igual ao informado. As "Previstas" ficam fora da diferença, porque não estão no `balance` (RN-0050).

A entidade é `BalanceAdjustment`, com o dono, a _Conta_, o **valor** (`Money`, positivo, negativo ou zero) e a **data** (`LocalDate`) (RN-0133). A **data** do registro é a atual no fuso do _Usuário_ (RN-0129), e não vem no corpo: o saldo comparado é o de agora. O ajuste não é uma _Transação_, não tem categoria e não reescreve o **saldo inicial**. É isso que o deixa fora de receitas e despesas (RN-0134) e do _Orçamento_ (RN-0135), que vão ser somados a partir das _Transações_ nas T56 e T49.

| Situação | Resposta |
| -------- | -------- |
| _Conta_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| _Conta_ de grupo "Cartão de Crédito" | `422 ACCOUNT_WITHOUT_BALANCE` (RN-0132, RN-0022) |
| `actualBalance` negativo | aceito (RN-0136) |
| `actualBalance` igual ao saldo calculado | grava o ajuste de valor zero |
| `actualBalance` não inteiro ou `accountId` que não é UUID | `422 VALIDATION_FAILED` |

O registro roda numa `UnitOfWork` e lê a _Conta_ por `AccountsRepository.findByIdForUpdate`, que no Drizzle faz `SELECT ... FOR UPDATE`. Sem a trava, dois pedidos simultâneos com o mesmo saldo real calculariam a mesma diferença, e o saldo terminaria com ela em dobro. Com ela, o segundo espera o primeiro, encontra o saldo já ajustado e grava zero. O e2e prova isso com dez pedidos simultâneos.

### Edição e exclusão

`PATCH /balance-adjustments/:balanceAdjustmentId` altera o **valor** (`amount`), a **data** (`date`) ou os dois, e o campo ausente fica como está. O `amount` é a diferença gravada, com sinal, e não um novo saldo real. `DELETE` na mesma rota apaga a linha e responde `204`. O ajuste de outro usuário responde `404` nas duas (RN-0010, RN-0011).

Nenhum total é gravado: o saldo soma os ajustes a cada consulta, então a alteração e a exclusão já o recalculam (RN-0194). Os ajustes posteriores não mudam, porque cada um guarda a sua diferença. Depois de alterar ou excluir um ajuste antigo, o saldo atual se desloca pela mesma quantia.

Dois pontos não têm regra. Nenhuma RN limita a **data** informada na edição, e uma data futura é aceita sem tirar o ajuste do saldo (DA-0016). A troca da _Conta_ do ajuste não existe na rota (DA-0017).

## Ocorrências da Repetição

`listOccurrenceDates({ startDate, frequency, endDate, from, to })` é uma função pura que devolve, em ordem, as datas das _Ocorrências_ de uma _Repetição_ "Padrão" no intervalo consultado. As duas pontas do intervalo e a **data final** são inclusive. Sem **data final** (`null`), as datas vão até o fim do intervalo (RN-0062). Intervalo sem ocorrência devolve lista vazia, e nenhuma data é anterior à data inicial.

As 13 frequências da RN-0061 são o enum `RecurrenceFrequency`:

| Na regra | Valor | Datas |
| -------- | ----- | ----- |
| Diária | `daily` | todos os dias |
| Dias da Semana | `weekdays` | segunda a sexta-feira, inclusive nos feriados (RN-0198) |
| Fim de Semana | `weekends` | sábado e domingo (RN-0199) |
| Semanalmente, A cada 2 semanas, A cada 4 semanas | `weekly`, `every_two_weeks`, `every_four_weeks` | a cada 7, 14 ou 28 dias da data inicial |
| Mensalmente, A cada 2, 3, 4 e 6 meses | `monthly`, `every_two_months`, `every_three_months`, `every_four_months`, `every_six_months` | o dia da data inicial, ajustado para o último dia do mês que não o possui (RN-0200) |
| Fim do mês | `end_of_month` | o último dia de cada mês, a partir do mês da data inicial |
| Anualmente | `yearly` | o dia e o mês da data inicial, com o mesmo ajuste (RN-0200) |

"Mensalmente" e "Fim do mês" divergem quando a série começa em 28/02: a primeira segue em 28/03, e a segunda, em 31/03.

Cada data é a inicial somada a `n` passos, e o primeiro `n` sai da distância entre a data inicial e o começo do intervalo, por divisão. O custo depende do tamanho do intervalo, e não da distância até a data inicial: consultar um mês daqui a dez anos calcula só as datas daquele mês. Partir sempre da data inicial também impede que o ajuste do fim do mês se acumule, como explica [Datas e fuso horário](../dates-and-time-zones.md#somar-meses).

A função devolve só as datas que a frequência gera. A data inicial que não pertence à frequência, como um sábado em "Dias da Semana", não aparece na lista, e o que fazer com a _Transação_ marcada nesse caso ainda não tem regra (DA-0014). `isOccurrenceDate(date, frequency)` responde se uma data pertence à frequência, e é o que a criação usa para a [recusa provisória](#repetição-padrão).

## Persistência

A tabela `transactions` tem `amount` em `moneyAmount` (centavos), `date` do tipo `date`, sem horário (ADR-0012), e os enums `transaction_type`, `transaction_status` e `transaction_origin`. `category_id` aceita nulo por causa da _Transferência_, e `debit_card_id` aceita nulo porque o cartão de débito é opcional (RN-0102). `destination_account_id` aceita nulo porque só a _Transferência_ tem conta de destino (RN-0044), e a entidade garante que ele é preenchido se, e somente se, o tipo é `transfer`. As chaves estrangeiras apontam para `users`, `accounts` (por `account_id` e por `destination_account_id`), `categories` e `debit_cards`. O índice `transactions_account_id_index`, em `account_id`, atende à soma do saldo, que filtra as _Transações_ de uma _Conta_, e o `transactions_destination_account_id_index` atende à soma do saldo e à listagem, que procuram a _Conta_ também na ponta de destino. O `transactions_debit_card_id_index`, em `debit_card_id`, atende à consulta de vínculo da exclusão do _Cartão de Débito_ e da troca da conta vinculada dele (RN-0103, RN-0212), e o `transactions_category_id_index`, em `category_id`, à da exclusão da _Categoria_ (RN-0034).

A tabela `recurrences` guarda o dono, o tipo (`recurrence_type`) e `installment_count`, nulo no tipo "Padrão". No tipo "Padrão", ela guarda também `frequency` (`recurrence_frequency`), `start_date`, `end_date` e os dados das _Ocorrências_: as _Contas_, a categoria, o cartão de débito, o tipo, o valor e a descrição, com as _Tags_ em `recurrence_tags`. Quando a série é [dividida](#escopo-na-série), `origin_id` guarda o id do primeiro trecho e `effective_from`, a data em que o trecho começa a valer; os dois são nulos no primeiro. `origin_id` não tem chave estrangeira, e o índice `recurrences_origin_id_index` atende à busca dos trechos. As datas já gravadas, que a série não calcula mais, ficam em `recurrence_saved_dates`, com a chave primária composta `(recurrence_id, date)`. O índice `recurrences_owner_id_index` atende à busca das séries do _Usuário_ na listagem e no saldo. A _Transação_ da série a referencia por `transactions.recurrence_id`, e a parcela guarda ainda o seu `installment_number`; os dois são nulos na _Transação_ que não se repete, e só o segundo é nulo na marcada com a repetição "Padrão". A _Ocorrência_ gravada guarda a data original em `occurrence_date`, nula nas demais, e `is_exception` marca a editada individualmente (RN-0067). O índice único `transactions_recurrence_id_installment_number_unique` impede a parcela repetida. O total vem de `recurrences` por um `left join` em toda leitura, e a leitura com trava usa `FOR UPDATE OF transactions`, porque o Postgres não trava o lado opcional do `join`.

A tabela `refunds` tem `amount` em `moneyAmount`, `date` do tipo `date` e chaves estrangeiras para `users` e `transactions`. O índice `refunds_transaction_id_index` atende às somas por _Transação_ (RN-0098, RN-0192) e ao `join` do saldo, e à remoção na exclusão.

A tabela `transaction_tags` guarda o vínculo entre a _Transação_ e a _Tag_, com a chave primária composta `(transaction_id, tag_id)`, que impede o vínculo repetido, e chaves estrangeiras para `transactions` e `tags`, sem `ON DELETE CASCADE`. O índice `transaction_tags_tag_id_index` atende à remoção da _Tag_ de todas as _Transações_ (RN-0115); a busca pela _Transação_ usa o início da chave primária. O `DrizzleTransactionsRepository` grava os vínculos junto com a _Transação_: `create` os insere, `save` apaga os da _Transação_ e insere os atuais, e `delete` os apaga antes da linha. Por isso as três rodam dentro da `UnitOfWork` do caso de uso, inclusive na efetivação e na reversão, que só mudam a situação e a data mas regravam os vínculos pelo mesmo `save`. A leitura busca os vínculos numa segunda consulta, uma só para a lista inteira em `findMany`, em vez de um `join` que repetiria a linha da _Transação_ por _Tag_. Os `tagIds` lidos do banco vêm ordenados pelo id da _Tag_, e não pela ordem enviada: o vínculo não guarda posição, e nenhuma RN pede uma.

A tabela `balance_adjustments` tem `amount` em `moneyAmount`, com sinal, `date` do tipo `date` e chaves estrangeiras para `users` e `accounts`. O índice `balance_adjustments_account_id_index` atende à soma do saldo.

## O que ainda não existe

- Os **anexos** (RN-0051).
- A antecipação de parcelas (RN-0068).
- O filtro da listagem por _Tag_: nenhuma RN o pede ainda.
- A efetivação automática da "Prevista" do cartão (RN-0187).
- A consulta e a listagem dos **ajustes de saldo**: o `id` só sai na resposta do registro e da edição.
- O **ajuste de saldo** da primeira importação (RN-0162, T75).
- A remoção dos **anexos** na exclusão (RN-0101), que entra com eles na T54.
- A edição e a exclusão do _Estorno_ (RN-0193), e a listagem dos _Estornos_ de uma _Transação_.
- A exceção da RN-0101 para a origem "Open Finance": a _Transação_ importada excluída fica ignorada (RN-0167), e a importação é de outro épico. Hoje toda _Transação_ nasce "Manual", e a exclusão é sempre definitiva.
