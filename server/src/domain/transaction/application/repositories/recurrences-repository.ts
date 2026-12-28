import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export abstract class RecurrencesRepository {
  abstract create(recurrence: Recurrence): Promise<void>
}
