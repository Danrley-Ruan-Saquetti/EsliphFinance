import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { Goal, GoalProps } from '@domain/goal/enterprise/entities/goal'

export function makeGoal(override: Partial<GoalProps> = {}, id?: UniqueEntityID): Goal {
  return Goal.create(
    {
      ownerId: new UniqueEntityID(),
      accountId: new UniqueEntityID(),
      name: 'Viagem',
      targetAmount: Money.fromCents(100000),
      targetDate: null,
      ...override,
    },
    id,
  )
}
