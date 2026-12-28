import { date, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { categories } from './categories'
import { debitCards } from './debit-cards'
import { moneyAmount } from './money-amount'
import { recurrences } from './recurrences'
import { users } from './users'

export const transactionType = pgEnum('transaction_type', ['income', 'expense', 'transfer'])
export const transactionStatus = pgEnum('transaction_status', ['planned', 'settled'])
export const transactionOrigin = pgEnum('transaction_origin', ['manual', 'assistant', 'open_finance'])

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id),
    destinationAccountId: uuid('destination_account_id').references(() => accounts.id),
    categoryId: uuid('category_id').references(() => categories.id),
    debitCardId: uuid('debit_card_id').references(() => debitCards.id),
    type: transactionType('type').notNull(),
    amount: moneyAmount('amount').notNull(),
    description: text('description'),
    date: date('date', { mode: 'string' }).notNull(),
    status: transactionStatus('status').notNull(),
    origin: transactionOrigin('origin').notNull(),
    recurrenceId: uuid('recurrence_id').references(() => recurrences.id),
    installmentNumber: integer('installment_number'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [
    index('transactions_account_id_index').on(table.accountId),
    index('transactions_destination_account_id_index').on(table.destinationAccountId),
    index('transactions_debit_card_id_index').on(table.debitCardId),
    uniqueIndex('transactions_recurrence_id_installment_number_unique').on(table.recurrenceId, table.installmentNumber),
  ],
)
