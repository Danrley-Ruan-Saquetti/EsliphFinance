import { sql } from 'drizzle-orm'
import { AnyPgColumn, index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { users } from './users'

export const categoryNature = pgEnum('category_nature', ['income', 'expense', 'both'])

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    parentId: uuid('parent_id').references((): AnyPgColumn => categories.id),
    name: text('name').notNull(),
    nature: categoryNature('nature').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
  },
  table => [
    index('categories_owner_id_index').on(table.ownerId),
    index('categories_parent_id_index').on(table.parentId),
    uniqueIndex('categories_root_name_unique')
      .on(table.ownerId, sql`lower(${table.name})`)
      .where(sql`${table.parentId} is null`),
    uniqueIndex('categories_sibling_name_unique')
      .on(table.parentId, sql`lower(${table.name})`)
      .where(sql`${table.parentId} is not null`),
  ],
)
