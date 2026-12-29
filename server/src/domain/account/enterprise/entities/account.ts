import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { Money } from '@core/value-objects/money'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'

export interface AccountProps {
  ownerId: UniqueEntityID
  groupId: UniqueEntityID
  name: string
  icon: string
  color: string
  initialBalance: Money | null
  creditCardTerms: CreditCardTerms | null
  archivedAt?: Date
  createdAt: Date
}

export class Account extends Entity<AccountProps> {
  static create(props: Optional<AccountProps, 'createdAt'>, id?: UniqueEntityID): Account {
    Account.assertNotBlank(props.name, 'O nome da conta não pode ser vazio')
    Account.assertNotBlank(props.icon, 'O ícone da conta não pode ser vazio')
    Account.assertNotBlank(props.color, 'A cor da conta não pode ser vazia')

    if ((props.initialBalance === null) === (props.creditCardTerms === null)) {
      throw new InvariantError('A conta deve ter o saldo inicial ou os dados do cartão, e nunca os dois')
    }

    return new Account({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static assertNotBlank(value: string, message: string): void {
    if (!value.trim()) {
      throw new InvariantError(message)
    }
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get groupId(): UniqueEntityID {
    return this.props.groupId
  }

  get name(): string {
    return this.props.name
  }

  get icon(): string {
    return this.props.icon
  }

  get color(): string {
    return this.props.color
  }

  get initialBalance(): Money | null {
    return this.props.initialBalance
  }

  get creditCardTerms(): CreditCardTerms | null {
    return this.props.creditCardTerms
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  get archivedAt(): Date | undefined {
    return this.props.archivedAt
  }

  get groupType(): AccountGroupType {
    return this.props.creditCardTerms === null ? AccountGroupType.Default : AccountGroupType.CreditCard
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  rename(name: string): void {
    Account.assertNotBlank(name, 'O nome da conta não pode ser vazio')

    this.props.name = name
  }

  changeIcon(icon: string): void {
    Account.assertNotBlank(icon, 'O ícone da conta não pode ser vazio')

    this.props.icon = icon
  }

  changeColor(color: string): void {
    Account.assertNotBlank(color, 'A cor da conta não pode ser vazia')

    this.props.color = color
  }

  moveTo(groupId: UniqueEntityID): void {
    this.props.groupId = groupId
  }

  changeInitialBalance(initialBalance: Money): void {
    if (this.props.initialBalance === null) {
      throw new InvariantError('A conta de cartão de crédito não possui saldo inicial')
    }

    this.props.initialBalance = initialBalance
  }

  changeCreditCardTerms(creditCardTerms: CreditCardTerms): void {
    if (this.props.creditCardTerms === null) {
      throw new InvariantError('A conta de grupo "Padrão" não possui limite, dia de fechamento nem dia de vencimento')
    }

    this.props.creditCardTerms = creditCardTerms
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
