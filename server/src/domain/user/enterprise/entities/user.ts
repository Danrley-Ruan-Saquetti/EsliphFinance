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
  createdAt: Date
  deletedAt?: Date
}

export class User extends Entity<UserProps> {
  static readonly DEFAULT_TIME_ZONE_ID = 'America/Sao_Paulo'

  static create(props: Optional<UserProps, 'timeZone' | 'createdAt'>, id?: UniqueEntityID): User {
    if (!props.name.trim()) {
      throw new InvariantError('O nome do usuário não pode ser vazio')
    }

    return new User(
      {
        ...props,
        email: User.normalizeEmail(props.email),
        timeZone: props.timeZone ?? TimeZone.create(User.DEFAULT_TIME_ZONE_ID),
        createdAt: props.createdAt ?? new Date(),
      },
      id,
    )
  }

  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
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

  get createdAt(): Date {
    return this.props.createdAt
  }

  get deletedAt(): Date | undefined {
    return this.props.deletedAt
  }

  isDeleted(): boolean {
    return this.props.deletedAt !== undefined
  }
}
