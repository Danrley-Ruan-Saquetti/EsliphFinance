import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'

export interface TransactionProps {
  ownerId: UniqueEntityID
  accountId: UniqueEntityID
  destinationAccountId: UniqueEntityID | null
  categoryId: UniqueEntityID | null
  debitCardId: UniqueEntityID | null
  type: TransactionType
  amount: Money
  description: string | null
  date: LocalDate
  status: TransactionStatus
  origin: TransactionOrigin
  tagIds: UniqueEntityID[]
  recurrenceId: UniqueEntityID | null
  installment: Installment | null
  occurrenceDate: LocalDate | null
  isException: boolean
  createdAt: Date
}

export type TransactionEditableProps = Pick<
  TransactionProps,
  'accountId' | 'destinationAccountId' | 'categoryId' | 'debitCardId' | 'type' | 'amount' | 'description' | 'date'
>

type TransactionValidatedProps = Pick<TransactionProps, 'accountId' | 'destinationAccountId' | 'categoryId' | 'debitCardId' | 'type' | 'amount' | 'description'>

export class Transaction extends Entity<TransactionProps> {
  static create(props: Optional<TransactionProps, 'createdAt' | 'tagIds' | 'recurrenceId' | 'installment' | 'occurrenceDate' | 'isException'>, id?: UniqueEntityID): Transaction {
    Transaction.assertValid(props)

    const installment = props.installment ?? null
    const recurrenceId = installment === null ? (props.recurrenceId ?? null) : new UniqueEntityID(installment.recurrenceId)

    return new Transaction(
      {
        ...props,
        tagIds: Transaction.distinct(props.tagIds ?? []),
        recurrenceId,
        installment,
        occurrenceDate: props.occurrenceDate ?? null,
        isException: props.isException ?? false,
        createdAt: props.createdAt ?? new Date(),
      },
      id,
    )
  }

  private static distinct(ids: UniqueEntityID[]): UniqueEntityID[] {
    return ids.filter((id, index) => ids.findIndex(other => other.equals(id)) === index)
  }

  private static assertValid(props: TransactionValidatedProps): void {
    if (props.amount.amountInCents <= 0) {
      throw new InvariantError('O valor da transação deve ser maior que zero')
    }
    if (props.description !== null && !props.description.trim()) {
      throw new InvariantError('A descrição da transação não pode ser vazia')
    }
    if ((props.categoryId === null) !== (props.type === TransactionType.Transfer)) {
      throw new InvariantError('A receita e a despesa devem ter a categoria, e a transferência não a possui')
    }
    if (props.debitCardId !== null && props.type !== TransactionType.Expense) {
      throw new InvariantError('Somente a despesa pode ter o cartão de débito')
    }
    if ((props.destinationAccountId === null) === (props.type === TransactionType.Transfer)) {
      throw new InvariantError('A transferência deve ter a conta de destino, e a receita e a despesa não a possuem')
    }
    if (props.destinationAccountId?.equals(props.accountId)) {
      throw new InvariantError('A conta de origem e a conta de destino da transferência não podem ser a mesma')
    }
  }

  static isCategoryNatureCompatible(type: TransactionType, nature: CategoryNature): boolean {
    if (nature === CategoryNature.Both) {
      return true
    }

    return (type === TransactionType.Income && nature === CategoryNature.Income) || (type === TransactionType.Expense && nature === CategoryNature.Expense)
  }

  static statusOnCreation(date: LocalDate, today: LocalDate, createPastAsPlanned: boolean): TransactionStatus {
    return date.isAfter(today) || createPastAsPlanned ? TransactionStatus.Planned : TransactionStatus.Settled
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get accountId(): UniqueEntityID {
    return this.props.accountId
  }

  get destinationAccountId(): UniqueEntityID | null {
    return this.props.destinationAccountId
  }

  get categoryId(): UniqueEntityID | null {
    return this.props.categoryId
  }

  get debitCardId(): UniqueEntityID | null {
    return this.props.debitCardId
  }

  get type(): TransactionType {
    return this.props.type
  }

  get amount(): Money {
    return this.props.amount
  }

  get description(): string | null {
    return this.props.description
  }

  get date(): LocalDate {
    return this.props.date
  }

  get status(): TransactionStatus {
    return this.props.status
  }

  get origin(): TransactionOrigin {
    return this.props.origin
  }

  get tagIds(): UniqueEntityID[] {
    return this.props.tagIds
  }

  get recurrenceId(): UniqueEntityID | null {
    return this.props.recurrenceId
  }

  get installment(): Installment | null {
    return this.props.installment
  }

  get occurrenceDate(): LocalDate | null {
    return this.props.occurrenceDate
  }

  get isException(): boolean {
    return this.props.isException
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  involvesAccount(accountId: string): boolean {
    return this.props.accountId.toString() === accountId || this.props.destinationAccountId?.toString() === accountId
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  isInSeriesFrom(start: Transaction): boolean {
    const { installment, occurrenceDate } = this.props

    if (installment !== null && start.installment !== null) {
      return installment.number >= start.installment.number
    }

    return start.occurrenceDate === null || occurrenceDate?.isBefore(start.occurrenceDate) === false
  }

  signedAmountFor(accountId: UniqueEntityID): Money {
    const isCredit = this.props.type === TransactionType.Income || this.props.destinationAccountId?.equals(accountId) === true

    return isCredit ? this.props.amount : Money.zero().subtract(this.props.amount)
  }

  canChangeTypeTo(type: TransactionType): boolean {
    return (this.props.type === TransactionType.Transfer) === (type === TransactionType.Transfer)
  }

  edit(props: TransactionEditableProps): void {
    if (!this.canChangeTypeTo(props.type)) {
      throw new InvariantError('O tipo da transação não pode ser alterado de ou para transferência')
    }

    Transaction.assertValid(props)

    this.props = { ...this.props, ...props }
  }

  replaceTags(tagIds: UniqueEntityID[]): void {
    this.props = { ...this.props, tagIds: Transaction.distinct(tagIds) }
  }

  removeTag(tagId: UniqueEntityID): void {
    this.props = { ...this.props, tagIds: this.props.tagIds.filter(id => !id.equals(tagId)) }
  }

  markAsException(): void {
    this.props = { ...this.props, isException: true }
  }

  moveToRecurrence(recurrenceId: UniqueEntityID): void {
    this.props = { ...this.props, recurrenceId }
  }

  settle(date: LocalDate): void {
    if (this.props.status === TransactionStatus.Settled) {
      throw new InvariantError('A transação já está efetivada')
    }

    this.props = { ...this.props, status: TransactionStatus.Settled, date }
  }

  revert(): void {
    if (this.props.status === TransactionStatus.Planned) {
      throw new InvariantError('A transação já está prevista')
    }

    this.props = { ...this.props, status: TransactionStatus.Planned }
  }
}
