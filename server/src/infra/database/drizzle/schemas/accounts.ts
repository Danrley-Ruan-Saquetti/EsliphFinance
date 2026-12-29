import { sql } from 'drizzle-orm'
import { index, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { accountGroups } from './account-groups'
import { moneyAmount } from './money-amount'
import { users } from './users'

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    groupId: uuid('group_id')
      .notNull()
      .references(() => accountGroups.id),
    name: text('name').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    initialBalance: moneyAmount('initial_balance'),
    creditLimit: moneyAmount('credit_limit'),
    closingDay: smallint('closing_day'),
    dueDay: smallint('due_day'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [
    index('accounts_group_id_index').on(table.groupId),
    uniqueIndex('accounts_owner_id_lower_name_unique').on(table.ownerId, sql`lower(${table.name})`),
  ],
)
