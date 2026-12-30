# Como a API é organizada

> **Cobre** `server/src` · **Requisitos** RNF-0002 · RNF-0004 · RN-0010 · RN-0011

O backend do EsliphFinance segue DDD com Clean Architecture. O objetivo é que a regra de negócio, que é o que o produto tem de mais caro de acertar, não dependa de nenhuma escolha de framework, banco ou transporte. Esta página explica as camadas e a regra que as mantém separadas. Os outros documentos de `explanation/` descem em cada parte.

## Camadas e a regra de dependência

```
Infra (HTTP, Drizzle, Auth, Env)  →  Application (casos de uso, portas)  →  Domain (entidades, Value Objects)
```

As setas apontam sempre para dentro. O domínio não conhece ninguém. A aplicação conhece o domínio e declara **portas**: classes abstratas que dizem o que ela precisa do mundo (guardar uma conta, gerar um hash) sem dizer como. A infraestrutura conhece as duas e implementa as portas.

NestJS, Drizzle, Express e Zod são detalhes da infraestrutura. Um import de `@nestjs/*` ou `drizzle-orm` dentro de `src/core` ou de `src/domain` é violação, sem exceção conhecida. A decisão, as alternativas descartadas e o que ela custa estão em ADR-0001.

Duas consequências práticas:

- **O caso de uso é testável sem subir nada.** Recebe as portas no construtor, e no teste unitário elas são implementações em memória (ADR-0010). Não há módulo Nest, banco nem HTTP no caminho.
- **O preço é montar à mão.** Como o caso de uso não pode ter `@Injectable()`, alguém precisa instanciá-lo com as dependências certas. Esse alguém é o módulo HTTP, por `useFactory`. Ver [Módulos e injeção de dependência](modules-and-di.md).

## `core/`: o que todo domínio herda

`src/core` tem o vocabulário comum: identidade (`Entity`, `UniqueEntityID`), igualdade por valor (`ValueObject`), o retorno dos casos de uso (`Either`), o erro base (`BaseError`), o dinheiro (`Money`) e o tempo (`LocalDate`, `TimeZone` e a porta `Clock`). Nada ali tem regra de negócio de um contexto específico. Os contratos estão em [Blocos de `core/`](../reference/core.md).

Três escolhas atravessam todos os contextos:

- **Erro de negócio é valor de retorno, não exceção** (ADR-0002). E-mail em uso ou registro inexistente voltam em `left(...)`, e o compilador obriga o chamador a tratar o caso antes de chegar ao sucesso. Exceção fica para invariante violada (`InvariantError`) e para falha inesperada.
- **Dinheiro é inteiro em centavos** (ADR-0003, RNF-0004). Ver [Dinheiro em centavos](money.md).
- **Instante em UTC, data de negócio sem fuso** (ADR-0012, RN-0128, RN-0129). Ver [Datas e fuso horário](dates-and-time-zones.md).

## O que está construído hoje

A fundação está pronta e o domínio não. Esta versão tem:

- `core/` completo;
- o pipeline HTTP: middlewares de transporte, filtro global de erros e pipe de validação;
- configuração validada no bootstrap;
- conexão com o PostgreSQL, e a porta `UnitOfWork` para gravar em mais de uma tabela de forma atômica (RNF-0008). Ver [Persistência](persistence.md#transação-entre-repositórios);
- `GET /status`;
- o contexto de usuários, com o cadastro (`POST /users`), o login (`POST /sessions`), a renovação (`POST /sessions/refresh`) o logout (`POST /sessions/logout`) e o perfil (`GET /me`, `PATCH /me`). Ver [Usuários](domains/user.md).
- o contexto de contas, com o _Grupo de Contas_ (cadastro, listagem, consulta, edição e exclusão em `/account-groups`), a _Conta_ (cadastro, listagem, consulta, edição, arquivamento e exclusão em `/accounts`) e o _Cartão de Débito_ (cadastro, listagem, consulta, edição, arquivamento e exclusão em `/debit-cards`). Ver [Grupos de Contas, Contas e Cartões de Débito](domains/account.md).
- o contexto de categorias, com o cadastro, a consulta, a listagem, a edição, o arquivamento e a exclusão de Categorias e subcategorias (`/categories`). Ver [Categorias](domains/category.md).
- o contexto de tags, com o cadastro, a consulta, a listagem, a edição e a exclusão em `/tags`. Ver [Tags](domains/tag.md).
- o contexto de transações, com a criação, a consulta, a listagem, a edição, a exclusão, a efetivação e a reversão de _Transações_ de "Receita", "Despesa" e "Transferência", com as suas _Tags_, o parcelamento e a _Repetição_ "Padrão", cujas _Ocorrências_ são calculadas na listagem, no saldo projetado e na _Fatura_, em `/transactions`, a edição e a exclusão com escopo na série, também em `/recurrences/:recurrenceId/occurrences/:occurrenceDate`, a efetivação da _Ocorrência_ calculada em `/recurrences/:recurrenceId/occurrences/:occurrenceDate/settle`, o registro de _Estornos_ em `/transactions/:transactionId/refunds`, o **ajuste de saldo** (registro, edição e exclusão) em `/balance-adjustments`, e o saldo da _Conta_ em `/accounts/:accountId/balance`. Ver [Transações](domains/transaction.md).
- o contexto de faturas, com o período e o vencimento da _Fatura_, a atribuição do lançamento em _Conta_ de cartão e a consulta em `/invoices`, com o saldo anterior, o valor total, o saldo devedor e a situação, o **pagamento** em `/invoices/:invoiceId/payments` e `/invoice-payments`, e o **limite disponível** do cartão em `/accounts/:accountId/available-limit`. Ver [Faturas](domains/invoice.md).
- o contexto de metas, com o cadastro, a consulta, a listagem, a edição e a exclusão da _Meta_ e o progresso dela pelo saldo da conta vinculada, em `/goals`. Ver [Metas](domains/goal.md).
- o contexto de orçamentos, com o cadastro, a consulta, a listagem por mês, o consumo do mês, a edição, a alteração do **valor limite**, geral ou de um mês, e a exclusão do _Orçamento_ de uma _Categoria_, em `/budgets`. Ver [Orçamentos](domains/budget.md).
- o contexto do painel, com o saldo consolidado em `/dashboard/consolidated-balance`, os totais de receitas e despesas do mês em `/dashboard/monthly-totals`, a evolução mensal em `/dashboard/monthly-evolution`, os gastos por _Categoria_ em `/dashboard/category-spending` e a projeção de fluxo de caixa em `/dashboard/cash-flow-projection`. Ver [Painel](domains/dashboard.md).

Os outros contextos (lançamentos favoritos…) vão ser construídos a partir dos requisitos em `docs/requirements/`.

| Ainda não existe | Consequência |
| ---------------- | ------------ |
| Contextos de domínio além de usuários, contas, categorias, tags, transações, faturas, metas, orçamentos e painel | Só existem as tabelas `users`, `refresh_tokens`, `account_groups`, `accounts`, `debit_cards`, `categories`, `tags`, `transactions`, `transaction_tags`, `recurrences`, `recurrence_tags`, `recurrence_saved_dates`, `refunds`, `balance_adjustments`, `invoices`, `invoice_payments`, `goals`, `budgets` e `budget_limits` |
| Despacho de eventos de domínio | `AggregateRoot` acumula eventos e nada os consome (TDR-0001) |
| Log de acesso | Só o erro 5xx é logado (TDR-0003) |
| Cache, fila, job agendado | As notificações previstas nos requisitos ainda não têm onde rodar |
| Versionamento e OpenAPI | Rotas sem prefixo de versão; o contrato só existe no código e em [`reference/`](../reference/http-pipeline.md) |

## Onde está o porquê

Esta pasta explica **como as partes se encaixam**. A decisão de cada escolha custosa de reverter, com as alternativas e o que se aceitou perder, mora num ADR em [`docs/adr/`](../adr/). O atalho mantido de propósito mora num TDR em [`docs/decisions/debt/`](../decisions/debt/). As páginas citam o ADR em vez de repetir o raciocínio.

| Decisão | Explicada em |
| ------- | ------------ |
| ADR-0001 — domínio e aplicação sem NestJS | esta página, [Módulos e DI](modules-and-di.md) |
| ADR-0002 — erro de negócio é retorno | esta página, [Ciclo de vida da requisição](request-lifecycle.md) |
| ADR-0003 — dinheiro como inteiro em centavos | [Dinheiro em centavos](money.md) |
| ADR-0004 — contrato de erro único | [Ciclo de vida da requisição](request-lifecycle.md) |
| ADR-0005 — validação por parâmetro | [Ciclo de vida da requisição](request-lifecycle.md) |
| ADR-0006 — rota autenticada por padrão | [Segurança](security.md) |
| ADR-0007 — resposta que não distingue o caso | [Segurança](security.md) |
| ADR-0008 — token de renovação opaco | [Segurança](security.md) |
| ADR-0009 — schema Drizzle como fonte das migrations | [Persistência](persistence.md) |
| ADR-0010 — segunda implementação in-memory | [Persistência](persistence.md) |
| ADR-0012 — instante em UTC, data de negócio sem fuso | [Datas e fuso horário](dates-and-time-zones.md) |
| TDR-0001 — eventos de domínio sem despacho | esta página |
| TDR-0002 — `HttpModule` registra todo caso de uso | [Módulos e DI](modules-and-di.md) |
| TDR-0003 — API sem registro de acesso | [Ciclo de vida da requisição](request-lifecycle.md) |
