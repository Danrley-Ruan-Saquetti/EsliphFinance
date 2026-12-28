import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Refund, RefundProps } from '@domain/transaction/enterprise/entities/refund'

export function makeRefund(override: Partial<RefundProps> = {}, id?: UniqueEntityID): Refund {
  return Refund.create(
    {
      ownerId: new UniqueEntityID(),
      transactionId: new UniqueEntityID(),
      amount: Money.fromCents(1000),
      date: LocalDate.parse('2026-12-12'),
      ...override,
    },
    id,
  )
}
