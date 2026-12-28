import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export class InMemoryRecurrencesRepository extends RecurrencesRepository {
  readonly items: Recurrence[] = []

  create(recurrence: Recurrence): Promise<void> {
    this.items.push(recurrence)

    return Promise.resolve()
  }
}
