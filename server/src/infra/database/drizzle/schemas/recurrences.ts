import { integer, pgEnum, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

import { users } from './users'

export const recurrenceType = pgEnum('recurrence_type', ['standard', 'installments'])

export const recurrences = pgTable('recurrences', {
  id: uuid('id').primaryKey(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id),
  type: recurrenceType('type').notNull(),
  installmentCount: integer('installment_count'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
})
