import { sql } from 'drizzle-orm'
import { pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { users } from './users'

export const accountGroupType = pgEnum('account_group_type', ['default', 'credit_card'])

export const accountGroups = pgTable(
  'account_groups',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    name: text('name').notNull(),
    type: accountGroupType('type').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  table => [uniqueIndex('account_groups_owner_id_lower_name_unique').on(table.ownerId, sql`lower(${table.name})`)],
)
