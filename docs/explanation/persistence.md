# Persistência

> **Cobre** `server/src/infra/database`, `server/drizzle.config.ts` · **Requisitos** RNF-0003 · RNF-0004 · RNF-0008

Como o banco é acessado e como uma entidade atravessa a fronteira do armazenamento. O primeiro contexto a seguir esta forma é o de usuários: tabela `users`, `DrizzleUserMapper`, `DrizzleUsersRepository` e `InMemoryUsersRepository`.

## Um dono só para a conexão

`DrizzleService` é o único lugar que cria o `Pool` do `pg` e chama `drizzle()`. Repositório nenhum abre conexão: todos consultam pelo `TransactionHost`, que devolve a transação da [Unit of Work](#transação-entre-repositórios) ou, fora dela, o cliente do serviço. Com um dono só, o tamanho do pool (`DATABASE_POOL_MAX`), o SSL e o ciclo de vida (abrir no start, fechar no shutdown) são decididos em um lugar.

Com `DATABASE_SSL=true`, a conexão exige certificado válido (`rejectUnauthorized: true`). É o modo esperado de uma instância gerenciada em nuvem (RNF-0003). Aceitar qualquer certificado deixaria a conexão cifrada, mas sem garantia de com quem.

O `db` é tipado com o schema inteiro, então as consultas conhecem as colunas em tempo de compilação.

## O schema é a fonte das migrations

A tabela é declarada em TypeScript, em `src/infra/database/drizzle/schemas/`, e o Drizzle Kit gera o SQL a partir dela (ADR-0009). Não se escreve DDL à mão nem se edita uma migration já aplicada. O Drizzle Kit guarda em `migrations/meta/` um snapshot por versão, e mexer no passado desalinha o SQL dos snapshots: a próxima migration gerada parte de um estado que o banco não tem. O corretivo de uma migration errada é uma migration nova.

Três detalhes que custam caro descobrir:

- **Os arquivos de schema importam uns aos outros por caminho relativo** (`./users`), não por alias. O Drizzle Kit lê esses arquivos fora do build do Nest e não resolve os aliases do `tsconfig`. Um alias ali quebra a geração de migration sem quebrar a aplicação, então o erro só aparece na hora de gerar.
- **`schemas/index.ts` tem função em runtime.** É o arquivo que o `drizzle.config.ts` aponta, o que tipa o `db` e o que o helper de teste `cleanDatabase` percorre para truncar as tabelas. Uma tabela fora dele não gera migration e não é limpa entre os testes e2e. Uma tabela dentro dele é limpa sozinha, sem nenhum spec listá-la.
- **`drizzle.config.ts` lê `process.env` direto**, com `dotenv/config`. É a única exceção à regra de que toda variável passa pelo `EnvService`, e pela mesma razão do primeiro item: o Drizzle Kit roda fora do processo do Nest.

Toda coluna monetária usa o helper `moneyAmount(name)`, um `bigint` em modo `number`. Ver [Dinheiro em centavos](money.md).

## Mapper: a entidade não conhece a tabela

Cada agregado vai ter um mapper com dois métodos estáticos e nenhum estado: `toDomain(registro)` e `toPersistence(entidade)`. Os tipos dos dois lados saem da própria tabela (`$inferSelect`, `$inferInsert`). Mudar uma coluna quebra o mapper na compilação, que é onde se quer descobrir.

O mapper existe para que nem a entidade conheça a tabela nem o repositório monte entidade à mão. Ele também absorve a diferença entre os dois mundos: o domínio usa `undefined` para ausência, a coluna usa `NULL`.

## Duas implementações de cada repositório

Cada porta de repositório vai ter duas implementações: a Drizzle, ligada à porta no `DatabaseModule`, e a in-memory, usada nos testes unitários e registrada em módulo nenhum (ADR-0010).

A in-memory não é um detalhe do teste. Ela é o segundo implementador da porta, e é o que prova que a porta é um contrato e não uma descrição da classe Drizzle. Esse papel tem uma consequência: ordenação e filtros fazem parte do contrato e precisam se comportar igual nas duas. Uma listagem ordenada por nome no SQL e sem ordem no in-memory passa no unitário e falha no e2e.

As duas estendem a classe abstrata (`extends`, não `implements`), e assim o compilador cobra a assinatura completa nas duas.

## Transação entre repositórios

No Postgres a transação pertence à conexão, e cada consulta pelo pool pega uma conexão qualquer: duas escritas do mesmo caso de uso não são atômicas entre si sem algo que as amarre. O RNF-0008 exige essa atomicidade nas operações que afetam o saldo de mais de uma _Conta_, e o projeto a aplica a toda gravação em mais de uma tabela. A peça que a dá é a porta `UnitOfWork` de `core/` (ADR-0011).

O caso de uso que grava em mais de uma tabela recebe a porta pelo `inject` do `useFactory` e envolve as gravações num `run`; as leituras e validações podem ficar antes dele. O contrato do `run`:

- **`right` confirma** a transação e é devolvido;
- **`left` desfaz** e é devolvido. A biblioteca só desfaz quando o trabalho lança, então o `DrizzleUnitOfWork` converte o `left` num lançamento interno, que a biblioteca entende como rollback, e o engole antes de devolver o `left`;
- **exceção desfaz** e é relançada;
- **um `run` dentro de outro reaproveita a transação externa.** O `left` do interno não desfaz nada sozinho: quem decide é o que o externo devolver.

Há um segundo motivo para usar a porta: **manter uma trava até o fim da gravação**. O `SELECT ... FOR UPDATE` dos métodos `findByIdForUpdate`, e o `FOR NO KEY UPDATE` de `AccountsRepository.findByIdForNoKeyUpdate`, duram só enquanto a transação está aberta. Fora de um `run`, eles soltam a linha assim que a consulta termina, sem erro nenhum. Por isso, nos casos de uso que travam uma linha, a leitura com a trava, as validações e a gravação ficam no mesmo `run`:

- o `RegisterBalanceAdjustmentUseCase` grava só `balance_adjustments`, e usa a porta apenas pela trava;
- o `RegisterInvoicePaymentUseCase` grava só `invoice_payments`, e também a usa apenas pela trava, na _Fatura_;
- o `RegisterRefundUseCase` a usa pelos dois motivos. Além da trava, na _Conta_ de cartão sem _Fatura_ no período da **data** ele grava a _Fatura_ em `invoices` e o _Estorno_ em `refunds`, e as duas gravações precisam ser atômicas;
- o `EndAccountRecurrencesUseCase` também a usa pelos dois motivos: trava a _Conta_ e grava `recurrences` e `transactions`;
- o `DeleteTransactionUseCase` também: trava a _Transação_ e apaga linhas de `refunds`, `transaction_tags` e `transactions`;
- o `ArchiveAccountUseCase` e o `UnarchiveAccountUseCase` gravam só `accounts`, e a usam apenas pela trava;
- o `EditBudgetUseCase`, o `ChangeBudgetLimitUseCase`, o `ChangeBudgetMonthLimitUseCase` e o `DeleteBudgetUseCase` também: travam o _Orçamento_ e gravam `budgets` e `budget_limits`;
- o `CreateTransactionUseCase`, o `CreateTransferUseCase`, o `EditTransactionUseCase`, o `EditOccurrenceUseCase`, o `SettleOccurrenceUseCase`, o `SettleTransactionUseCase`, o `RevertTransactionUseCase`, o `DeleteOccurrenceUseCase`, o `UpdateAccountUseCase`, o `DeleteAccountUseCase` e o `DeleteCategoryUseCase` a usam pelos dois motivos.

O caso de uso com uma gravação só, numa tabela só, e sem trava não precisa da porta.

Por baixo, o `DrizzleUnitOfWork` usa o `TransactionHost` do `@nestjs-cls/transactional`, com o adaptador do Drizzle registrado no `AppModule` (`ClsModule.forRoot` com o `ClsPluginTransactional`). O `withTransaction` guarda a transação aberta no contexto assíncrono da chamada, e o `txHost.tx` de qualquer repositório chamado dentro dela devolve essa transação. Não há middleware de CLS: o `withTransaction` cria o contexto quando não há um, o que faz a porta funcionar também fora do HTTP. O adaptador pede o cliente por token, e o `DatabaseModule` o expõe em `DRIZZLE_CLIENT`; o alias `DrizzleTransactionalAdapter` faz repositórios e adaptador tiparem o `tx` igual.

**Todo repositório Drizzle consulta por `this.txHost.tx`, nunca pelo `db` do `DrizzleService`.** Uma escrita pelo `db` sai por outra conexão, fora da transação, sem erro nenhum, e o teste unitário não vê. Por isso a regra é uma barreira do ESLint (`no-restricted-imports` do `drizzle.service` em `src/infra/database/drizzle/repositories/**`), e não só revisão. O helper de teste `cleanDatabase` continua usando o `DrizzleService`: está fora da regra.

O `InMemoryUnitOfWork` só executa o trabalho e não desfaz nada. Os unitários provam a regra de negócio; que `left` e exceção desfazem as escritas, só o e2e contra o Postgres prova (`test/e2e/infra/database/drizzle/drizzle-unit-of-work.e2e-spec.ts`).

Atomicidade não é isolamento: o `run` sozinho não impede que duas operações simultâneas leiam o mesmo saldo e decidam por ele. Os casos de uso que travam uma linha fazem isso por um destes motivos:

- o registro de _Estorno_ trava a _Transação_ estornada, e dois _Estornos_ simultâneos não passam, juntos, do valor dela (RN-0098);
- o registro do **pagamento** trava a _Fatura_, e a alteração dos dias da _Conta_ de cartão, que apaga as _Faturas_ futuras, espera por ele antes de ler os **pagamentos** (ADR-0017);
- o registro de **ajuste de saldo** trava a _Conta_, e dois ajustes simultâneos não gravam a mesma diferença (RN-0132). A criação de uma _Transação_ na mesma _Conta_ e a edição que leva uma _Transação_ para ela também esperam, assim como o registro do **pagamento** de _Fatura_ debitado nela e a edição que leva um **pagamento** para ela, porque a chave estrangeira pede uma trava na linha da _Conta_. A alteração do **saldo inicial** espera porque atualiza essa linha;
- o arquivamento trava a _Conta_ com `FOR UPDATE` antes de conferir as condições (RN-0107 a RN-0109), e quem leva uma _Transação_ para ela a trava com `FOR NO KEY UPDATE` antes de conferir se está arquivada (RN-0188). Quem chega depois espera e relê a linha: ou o lançamento encontra a _Conta_ arquivada, ou o arquivamento encontra o lançamento. O e2e prova isso com pedidos simultâneos;
- a alteração e o desarquivamento da _Conta_ a travam com `FOR NO KEY UPDATE` porque o `save` grava a linha inteira, e uma edição que leu antes do arquivamento o desfaria;
- o encerramento das repetições trava a _Conta_ com `FOR NO KEY UPDATE`, e a criação simultânea de uma repetição nela confirma antes, e é encerrada, ou espera e fica depois da operação (RN-0110);
- a edição e a exclusão da série, e a gravação ou a exclusão de uma _Ocorrência_ calculada, travam as _Contas_ da série, em ordem de id, e depois os trechos dela (`lockRecurrenceSeries`). Dois pedidos simultâneos não gravam a mesma _Ocorrência_ nem dividem a série duas vezes (RN-0063, RN-0066). A ordem é a do encerramento, que também trava a _Conta_ antes das repetições. As _Transações_ da série vêm por último, em ordem de id, a mesma em que o encerramento trava as parcelas: a edição de um parcelamento não trava a _Conta_, e em ordens diferentes os dois esperariam um pelo outro. A edição de uma _Transação_ gravada com "Somente esta" não trava a série: ela trava as _Contas_ novas e depois lê a _Transação_ com `FOR UPDATE`. Se uma divisão da série a moveu para outro trecho nesse meio-tempo, a gravação mantém o trecho novo;
- a efetivação e a reversão da _Transação_ gravada a leem com `FOR UPDATE`, porque o `save` grava a linha inteira: a que leu antes de uma edição da série devolveria o **valor** e o trecho antigos. Elas não travam a _Conta_ nem a série, e por isso não invertem a ordem acima. A trava também faz a reversão e o registro de _Estorno_ simultâneos esperarem um pelo outro (RN-0190). O e2e prova a corrida com a divisão da série;
- a exclusão da _Transação_ a trava antes de apagar o que depende dela. O encerramento das repetições trava as parcelas e só depois apaga os vínculos com _Tags_; na ordem inversa, os dois esperariam um pelo outro na mesma parcela;
- a edição, a alteração do **valor limite** e a exclusão do _Orçamento_ o travam, porque o `save` regrava todos os **valores limite**, e a alteração que leu antes apagaria a outra (RN-0121, RN-0122);
- a exclusão da _Conta_ (RN-0024) a trava com `FOR NO KEY UPDATE`, trava as _Faturas_ dela e só então passa a `FOR UPDATE`, antes de conferir os vínculos;
- a exclusão da _Categoria_ (RN-0034) a trava com `FOR UPDATE` antes de conferir os vínculos, e a criação de _Transação_ e a edição que muda a **categoria** ou o **tipo** a leem com `FOR KEY SHARE`. Quem chega depois espera: ou o lançamento encontra a _Categoria_ apagada e responde `404`, ou a exclusão encontra o lançamento e responde `409`. O e2e prova isso com pedidos simultâneos.

A diferença entre as duas travas é a chave estrangeira. O registro que aponta para a _Conta_ pede `FOR KEY SHARE` na linha dela, que o `FOR UPDATE` bloqueia e o `FOR NO KEY UPDATE` não. O arquivamento e o **ajuste de saldo** precisam desse bloqueio, para que também o **pagamento** debitado na _Conta_ espere, e não travam mais nenhuma linha. A alteração dos dias da _Conta_ não pode tê-lo: ela espera pela _Fatura_ que o registro do **pagamento** travou, e o **pagamento** esperaria pela _Conta_, num impasse. O encerramento das repetições também não pode: depois da _Conta_ ele trava as parcelas, e a edição que inverte a origem e o destino de uma _Transferência_ parcelada grava a parcela primeiro e só então pede `FOR KEY SHARE` na _Conta_. O e2e prova os dois casos do encerramento, este e o da exclusão, com os pedidos postos em ordem por uma trava do próprio teste.

Resta um impasse teórico, não reproduzido, entre o encerramento das repetições e a exclusão de uma _Tag_: os dois apagam várias linhas de `transaction_tags`, e, se o Postgres as percorrer em ordens diferentes, um pode esperar pelo outro. Nesse caso o banco cancela um dos dois pedidos, que responde 500 com rollback, sem gravar nada.

As outras operações que mudam o saldo não esperam por essa trava: a edição que mantém a _Transação_ na _Conta_ ou a tira dela, a efetivação, a reversão e a exclusão de _Transações_, o registro de _Estorno_, a edição que mantém o **pagamento** de _Fatura_ na _Conta_ ou o tira dela, a exclusão do **pagamento**, e a alteração e a exclusão do próprio ajuste. Se uma delas confirma entre a leitura do saldo e a gravação do ajuste, a diferença gravada pode não a considerar, e o saldo final fica diferente do informado. Do mesmo modo, a que confirma entre as condições do arquivamento e a gravação dele deixa a _Conta_ arquivada sem que elas valham mais. O resultado é o da mesma operação feita logo depois do arquivamento, que é aceita de forma provisória (DA-0030).

A exclusão precisa das duas travas. O `FOR UPDATE` faz esperar todo registro que aponte para a _Conta_, e a conferência seguinte vê os que confirmaram antes dele. Mas, se ele viesse primeiro numa _Conta_ de cartão, haveria impasse: o registro do **pagamento** já teria travado a _Fatura_ e esperaria pela _Conta_, e a exclusão esperaria pela _Fatura_. O `FOR NO KEY UPDATE` deixa esse **pagamento** terminar e ainda segura a alteração dos dias da _Conta_, que também mexe nas _Faturas_. O e2e prova as duas corridas com pedidos simultâneos.

Quem espera pela exclusão encontra a _Conta_ apagada. A criação de _Transação_, a de _Transferência_, a edição que leva uma _Transação_ para a _Conta_, o **ajuste de saldo**, o arquivamento, a edição da _Conta_ e o encerramento das repetições dela a releem com trava e respondem `404`, assim como o **pagamento** de uma _Fatura_ apagada com ela. O cadastro e a edição de _Cartão de Débito_ e de _Meta_ e o **pagamento** debitado na _Conta_ a leram sem trava: a chave estrangeira impede a gravação, mas a resposta é 500, e não 404.

Na _Categoria_, o lançamento usa `FOR KEY SHARE`, e não `FOR NO KEY UPDATE`, porque só precisa impedir que ela seja apagada: dois lançamentos na mesma _Categoria_ não esperam um pelo outro, nem pela edição ou pelo arquivamento dela. O cadastro e a edição de subcategoria e de _Orçamento_ leem a _Categoria_ sem trava. Se ela é apagada nesse intervalo, a chave estrangeira impede a gravação e a resposta é 500, como no _Cartão de Débito_ e na _Meta_.

## O que ainda não existe

| Ausente | Consequência |
| ------- | ------------ |
| Isolamento do saldo além do registro de **ajuste de saldo** | As operações que não esperam pela trava da _Conta_, listadas acima, podem mudar o saldo durante o registro de um ajuste |
| Paginação nas portas de listagem | — |
| Exclusão lógica padronizada | Cada contexto vai seguir a RN de exclusão que o rege |
