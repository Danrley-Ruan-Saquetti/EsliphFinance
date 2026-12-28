import { date, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

import { moneyAmount } from './money-amount'
import { transactions } from './transactions'
import { users } from './users'

export const refunds = pgTable(
  'refunds',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => transactions.id),
    amount: moneyAmount('amount').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [index('refunds_transaction_id_index').on(table.transactionId)],
)
