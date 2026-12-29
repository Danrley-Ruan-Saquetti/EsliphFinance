import { date, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { moneyAmount } from './money-amount'
import { users } from './users'

export const goals = pgTable(
  'goals',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id),
    name: text('name').notNull(),
    targetAmount: moneyAmount('target_amount').notNull(),
    targetDate: date('target_date', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [index('goals_owner_id_index').on(table.ownerId), uniqueIndex('goals_account_id_unique').on(table.accountId)],
)
