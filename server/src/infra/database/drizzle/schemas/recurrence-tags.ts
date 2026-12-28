import { index, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core'

import { recurrences } from './recurrences'
import { tags } from './tags'

export const recurrenceTags = pgTable(
  'recurrence_tags',
  {
    recurrenceId: uuid('recurrence_id')
      .notNull()
      .references(() => recurrences.id),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id),
  },
  table => [primaryKey({ columns: [table.recurrenceId, table.tagId] }), index('recurrence_tags_tag_id_index').on(table.tagId)],
)
