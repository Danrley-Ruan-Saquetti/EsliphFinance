import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BalanceAdjustment, BalanceAdjustmentProps } from '@domain/transaction/enterprise/entities/balance-adjustment'

export function makeBalanceAdjustment(override: Partial<BalanceAdjustmentProps> = {}, id?: UniqueEntityID): BalanceAdjustment {
  return BalanceAdjustment.create(
    {
      ownerId: new UniqueEntityID(),
      accountId: new UniqueEntityID(),
      amount: Money.fromCents(1000),
      date: LocalDate.parse('2026-12-12'),
      ...override,
    },
    id,
  )
}
