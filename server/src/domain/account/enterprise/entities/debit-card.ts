import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'

export interface DebitCardProps {
  ownerId: UniqueEntityID
  accountId: UniqueEntityID
  name: string
  archivedAt?: Date
  createdAt: Date
}

export class DebitCard extends Entity<DebitCardProps> {
  static create(props: Optional<DebitCardProps, 'createdAt'>, id?: UniqueEntityID): DebitCard {
    DebitCard.assertValidName(props.name)

    return new DebitCard({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static assertValidName(name: string): void {
    if (!name.trim()) {
      throw new InvariantError('O nome do cartão de débito não pode ser vazio')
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

  get createdAt(): Date {
    return this.props.createdAt
  }

  get archivedAt(): Date | undefined {
    return this.props.archivedAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  hasName(name: string): boolean {
    return this.props.name.toLowerCase() === name.toLowerCase()
  }

  rename(name: string): void {
    DebitCard.assertValidName(name)

    this.props.name = name
  }

  linkTo(accountId: UniqueEntityID): void {
    this.props.accountId = accountId
  }

  isArchived(): boolean {
    return this.props.archivedAt !== undefined
  }

  archive(at: Date): void {
    this.props.archivedAt ??= at
  }

  unarchive(): void {
    this.props.archivedAt = undefined
  }
}
