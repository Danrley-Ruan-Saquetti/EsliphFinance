import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { recurrences } from '@infra/database/drizzle/schemas'

export class DrizzleRecurrenceMapper {
  static toPersistence(recurrence: Recurrence): typeof recurrences.$inferInsert {
    return {
      id: recurrence.id.toString(),
      ownerId: recurrence.ownerId.toString(),
      type: recurrence.type,
      installmentCount: recurrence.installmentCount,
      createdAt: recurrence.createdAt,
    }
  }
}
