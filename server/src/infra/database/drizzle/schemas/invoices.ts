import { date, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { accounts } from './accounts'
import { users } from './users'

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id),
    periodStart: date('period_start', { mode: 'string' }).notNull(),
    closingDate: date('closing_date', { mode: 'string' }).notNull(),
    dueDate: date('due_date', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [uniqueIndex('invoices_account_id_closing_date_unique').on(table.accountId, table.closingDate)],
)
