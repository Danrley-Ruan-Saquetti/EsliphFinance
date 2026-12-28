import { date, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { moneyAmount } from './money-amount'
import { users } from './users'

export const invoicePayments = pgTable(
  'invoice_payments',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    creditCardAccountId: uuid('credit_card_account_id')
      .notNull()
      .references(() => accounts.id),
    invoiceReferenceDate: date('invoice_reference_date', { mode: 'string' }).notNull(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id),
    amount: moneyAmount('amount').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [
    index('invoice_payments_credit_card_account_id_reference_date_index').on(table.creditCardAccountId, table.invoiceReferenceDate),
    index('invoice_payments_account_id_index').on(table.accountId),
  ],
)
