import { date, index, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { categories } from './categories'
import { moneyAmount } from './money-amount'
import { users } from './users'

export const budgets = pgTable(
  'budgets',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id),
    startMonth: date('start_month', { mode: 'string' }).notNull(),
    limitAmount: moneyAmount('limit_amount').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [index('budgets_owner_id_index').on(table.ownerId), uniqueIndex('budgets_category_id_unique').on(table.categoryId)],
)
