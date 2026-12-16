import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export interface AccountGroupProps {
  ownerId: UniqueEntityID
  name: string
  type: AccountGroupType
  createdAt: Date
}

export class AccountGroup extends Entity<AccountGroupProps> {
  static create(props: Optional<AccountGroupProps, 'type' | 'createdAt'>, id?: UniqueEntityID): AccountGroup {
    AccountGroup.assertValidName(props.name)

    return new AccountGroup({ ...props, type: props.type ?? AccountGroupType.Default, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static assertValidName(name: string): void {
    if (!name.trim()) {
      throw new InvariantError('O nome do grupo de contas não pode ser vazio')
    }
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get name(): string {
    return this.props.name
  }

  get type(): AccountGroupType {
    return this.props.type
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  rename(name: string): void {
    AccountGroup.assertValidName(name)

    this.props.name = name
  }

  changeType(type: AccountGroupType): void {
    this.props.type = type
  }
}
