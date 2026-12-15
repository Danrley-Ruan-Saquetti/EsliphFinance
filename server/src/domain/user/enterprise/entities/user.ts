import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { TimeZone } from '@core/value-objects/time-zone'

export interface UserProps {
  name: string
  email: string
  passwordHash: string
  timeZone: TimeZone
  createPastTransactionsAsPlanned: boolean
  createdAt: Date
  deletedAt?: Date
}

export class User extends Entity<UserProps> {
  static readonly DEFAULT_TIME_ZONE_ID = 'America/Sao_Paulo'

  static create(props: Optional<UserProps, 'timeZone' | 'createPastTransactionsAsPlanned' | 'createdAt'>, id?: UniqueEntityID): User {
    User.assertValidName(props.name)

    return new User(
      {
        ...props,
        email: User.normalizeEmail(props.email),
        timeZone: props.timeZone ?? TimeZone.create(User.DEFAULT_TIME_ZONE_ID),
        createPastTransactionsAsPlanned: props.createPastTransactionsAsPlanned ?? false,
        createdAt: props.createdAt ?? new Date(),
      },
      id,
    )
  }

  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
  }

  private static assertValidName(name: string): void {
    if (!name.trim()) {
      throw new InvariantError('O nome do usuário não pode ser vazio')
    }
  }

  get name(): string {
    return this.props.name
  }

  get email(): string {
    return this.props.email
  }

  get passwordHash(): string {
    return this.props.passwordHash
  }

  get timeZone(): TimeZone {
    return this.props.timeZone
  }

  get createPastTransactionsAsPlanned(): boolean {
    return this.props.createPastTransactionsAsPlanned
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  get deletedAt(): Date | undefined {
    return this.props.deletedAt
  }

  isDeleted(): boolean {
    return this.props.deletedAt !== undefined
  }

  rename(name: string): void {
    User.assertValidName(name)

    this.props.name = name
  }

  changeTimeZone(timeZone: TimeZone): void {
    this.props.timeZone = timeZone
  }

  setCreatePastTransactionsAsPlanned(enabled: boolean): void {
    this.props.createPastTransactionsAsPlanned = enabled
  }
}
