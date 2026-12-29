import { date, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core'

import { recurrences } from './recurrences'

export const recurrenceSavedDates = pgTable(
  'recurrence_saved_dates',
  {
    recurrenceId: uuid('recurrence_id')
      .notNull()
      .references(() => recurrences.id),
    date: date('date', { mode: 'string' }).notNull(),
  },
  table => [primaryKey({ columns: [table.recurrenceId, table.date] })],
)
