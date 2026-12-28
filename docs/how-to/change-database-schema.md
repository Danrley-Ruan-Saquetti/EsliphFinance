# Como alterar o schema do banco

Este guia cria ou altera uma tabela e leva a mudança até o banco por uma migration gerada. Ele pressupõe que você sabe qual tabela muda e a qual contexto de domínio ela pertence. O porquê de cada regra está em [Persistência](../explanation/persistence.md).

Os comandos rodam a partir da raiz do repositório. Não é preciso subir o banco antes: `db-generate` e `db-migrate` sobem o PostgreSQL sozinhos.

## 1. Edite o schema

Tabela nova: crie o arquivo dela em `server/src/infra/database/drizzle/schemas/`. Tabela existente: edite o arquivo dela. Por exemplo, em `server/src/infra/database/drizzle/schemas/accounts.ts`:

```ts
import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

import { moneyAmount } from './money-amount'

export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey(),
  ownerId: uuid('owner_id').notNull(),
  name: text('name').notNull(),
  initialBalance: moneyAmount('initial_balance').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
})
```

- Importe os outros schemas por **caminho relativo** (`./money-amount`, `./users`), nunca por `@infra/...`.
- Coluna monetária usa `moneyAmount(...)`.

## 2. Exporte a tabela no barril

Em `server/src/infra/database/drizzle/schemas/index.ts`:

```ts
export * from './accounts'
```

Sem essa linha, a tabela não gera migration e não é limpa entre os testes e2e.

## 3. Gere a migration

```sh
./spur -C server db-generate create_accounts_table
```

Passe sempre `NAME`: sem ele, o Drizzle Kit dá um nome aleatório ao arquivo. O SQL e os metadados vão para `server/src/infra/database/drizzle/migrations/`.

## 4. Revise o SQL gerado

Abra o `.sql` novo e confira se ele faz só o que você pretendia. Se estiver errado, apague o `.sql` e a entrada dele em `migrations/meta/`, corrija o schema e gere de novo. Isso só vale **antes** de aplicar.

## 5. Aplique

```sh
./spur -C server db-migrate
./spur -C server db-check
```

`db-migrate` aplica só o que está pendente e pode ser repetido sem efeito. `db-check` acusa conflito entre migrations.

## Depois de aplicada

Uma migration aplicada nunca é editada, nem no seu banco local. Para corrigir, altere o schema e gere uma migration nova.

A exceção é a migration do seu branch que colide com uma que já entrou em `develop`: veja a próxima seção.

Para recomeçar o banco local do zero, `./spur -C server db-reset` apaga **todos os dados** de desenvolvimento e aplica as migrations de novo.

## Se `develop` ganhou outra migration

Dois branches geram a mesma numeração e conflitam em `migrations/meta/`. A migration que já está em `develop` fica intacta; a do seu branch é gerada de novo por cima dela.

1. Guarde o SQL da sua migration se ele tiver algo escrito à mão, como uma carga de dados. O gerador não recria isso.
2. Durante o merge de `develop`, fique com a pasta `migrations/` exatamente como está em `develop` e apague o `.sql` e o snapshot do seu branch.
3. Nos arquivos de `schemas/`, mantenha as mudanças dos dois lados.
4. Gere a sua de novo, com o mesmo nome: `./spur -C server db-generate <nome>`. Recoloque o que guardou no passo 1 e revise o SQL: ele deve conter só a mudança do seu branch.
5. Recrie o banco, que ainda tem a versão antiga aplicada: `./spur -C server db-reset`. Isso **apaga os dados** dele; numa worktree com [stack isolado](run-isolated-stack.md), só os dela.
6. Rode `./spur -C server db-check`.

## Em seguida

A tabela sozinha não chega ao domínio. Atualize ou crie o mapper e os repositórios: ver [Como adicionar um caso de uso](add-use-case.md).
