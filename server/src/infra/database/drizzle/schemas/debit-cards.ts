import { sql } from 'drizzle-orm'
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { users } from './users'

export const debitCards = pgTable(
  'debit_cards',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id),
    name: text('name').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [
    index('debit_cards_account_id_index').on(table.accountId),
    uniqueIndex('debit_cards_owner_id_lower_name_unique').on(table.ownerId, sql`lower(${table.name})`),
  ],
)
