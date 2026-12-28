import { index, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core'

import { tags } from './tags'
import { transactions } from './transactions'

export const transactionTags = pgTable(
  'transaction_tags',
  {
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => transactions.id),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id),
  },
  table => [primaryKey({ columns: [table.transactionId, table.tagId] }), index('transaction_tags_tag_id_index').on(table.tagId)],
)
