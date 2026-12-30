import { date, pgEnum, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core'

import { budgets } from './budgets'
import { moneyAmount } from './money-amount'

export const budgetLimitScope = pgEnum('budget_limit_scope', ['from_month', 'only_month'])

export const budgetLimits = pgTable(
  'budget_limits',
  {
    budgetId: uuid('budget_id')
      .notNull()
      .references(() => budgets.id),
    month: date('month', { mode: 'string' }).notNull(),
    scope: budgetLimitScope('scope').notNull(),
    amount: moneyAmount('amount').notNull(),
  },
  table => [primaryKey({ columns: [table.budgetId, table.month, table.scope] })],
)
