import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'

export interface GoalProps {
  ownerId: UniqueEntityID
  accountId: UniqueEntityID
  name: string
  targetAmount: Money
  targetDate: LocalDate | null
  createdAt: Date
}

export class Goal extends Entity<GoalProps> {
  static create(props: Optional<GoalProps, 'createdAt'>, id?: UniqueEntityID): Goal {
    Goal.assertValidName(props.name)
    Goal.assertPositive(props.targetAmount)

    return new Goal({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static assertValidName(name: string): void {
    if (!name.trim()) {
      throw new InvariantError('O nome da meta não pode ser vazio')
    }
  }

  private static assertPositive(targetAmount: Money): void {
    if (targetAmount.amountInCents <= 0) {
      throw new InvariantError('O valor alvo da meta deve ser maior que zero')
    }
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get accountId(): UniqueEntityID {
    return this.props.accountId
  }

  get name(): string {
    return this.props.name
  }

  get targetAmount(): Money {
    return this.props.targetAmount
  }

  get targetDate(): LocalDate | null {
    return this.props.targetDate
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  progressFor(balance: Money): GoalProgress {
    return GoalProgress.create({ balance, targetAmount: this.props.targetAmount })
  }

  rename(name: string): void {
    Goal.assertValidName(name)

    this.props.name = name
  }

  changeTargetAmount(targetAmount: Money): void {
    Goal.assertPositive(targetAmount)

    this.props.targetAmount = targetAmount
  }

  changeTargetDate(targetDate: LocalDate | null): void {
    this.props.targetDate = targetDate
  }

  linkTo(accountId: UniqueEntityID): void {
    this.props.accountId = accountId
  }
}
