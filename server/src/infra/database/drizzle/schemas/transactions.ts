import { boolean, date, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { categories } from './categories'
import { debitCards } from './debit-cards'
import { moneyAmount } from './money-amount'
import { recurrences } from './recurrences'
import { transactionOrigin, transactionStatus, transactionType } from './transaction-enums'
import { users } from './users'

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
    occurrenceDate: date('occurrence_date', { mode: 'string' }),
    isException: boolean('is_exception').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [
    index('transactions_account_id_index').on(table.accountId),
    index('transactions_destination_account_id_index').on(table.destinationAccountId),
    index('transactions_debit_card_id_index').on(table.debitCardId),
    index('transactions_category_id_index').on(table.categoryId),
    uniqueIndex('transactions_recurrence_id_installment_number_unique').on(table.recurrenceId, table.installmentNumber),
  ],
)
