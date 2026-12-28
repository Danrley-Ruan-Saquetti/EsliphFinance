import { date, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { moneyAmount } from './money-amount'
import { users } from './users'

export const balanceAdjustments = pgTable(
  'balance_adjustments',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id),
    amount: moneyAmount('amount').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [index('balance_adjustments_account_id_index').on(table.accountId)],
)
