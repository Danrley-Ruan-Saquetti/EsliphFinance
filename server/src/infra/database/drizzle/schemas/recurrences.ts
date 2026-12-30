import { date, index, integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { categories } from './categories'
import { debitCards } from './debit-cards'
import { moneyAmount } from './money-amount'
import { transactionType } from './transaction-enums'
import { users } from './users'

export const recurrenceType = pgEnum('recurrence_type', ['standard', 'installments'])

export const recurrenceFrequency = pgEnum('recurrence_frequency', [
  'daily',
  'weekdays',
  'weekends',
  'weekly',
  'every_two_weeks',
  'every_four_weeks',
  'monthly',
  'end_of_month',
  'every_two_months',
  'every_three_months',
  'every_four_months',
  'every_six_months',
  'yearly',
])

export const recurrences = pgTable(
  'recurrences',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    originId: uuid('origin_id'),
    type: recurrenceType('type').notNull(),
    installmentCount: integer('installment_count'),
    frequency: recurrenceFrequency('frequency'),
    startDate: date('start_date', { mode: 'string' }),
    endDate: date('end_date', { mode: 'string' }),
    effectiveFrom: date('effective_from', { mode: 'string' }),
    accountId: uuid('account_id').references(() => accounts.id),
    destinationAccountId: uuid('destination_account_id').references(() => accounts.id),
    categoryId: uuid('category_id').references(() => categories.id),
    debitCardId: uuid('debit_card_id').references(() => debitCards.id),
    transactionType: transactionType('transaction_type'),
    amount: moneyAmount('amount'),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [index('recurrences_owner_id_index').on(table.ownerId), index('recurrences_origin_id_index').on(table.originId)],
)
