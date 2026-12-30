import { Clock } from '@core/clock'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { ArchivedAccountError } from '@domain/account/application/use-cases/errors/archived-account-error'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { ArchivedCategoryError } from '@domain/category/application/use-cases/errors/archived-category-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { isCategorySelectable } from '@domain/category/application/use-cases/is-category-selectable'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { openInvoiceForEntry } from '@domain/invoice/application/use-cases/open-invoice-for-entry'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { IncompatibleTransactionFieldError } from '@domain/transaction/application/use-cases/errors/incompatible-transaction-field-error'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { TransactionTypeChangeNotAllowedError } from '@domain/transaction/application/use-cases/errors/transaction-type-change-not-allowed-error'
import { lockActiveAccounts } from '@domain/transaction/application/use-cases/lock-active-accounts'
import { lockOwnedAccounts } from '@domain/transaction/application/use-cases/lock-owned-accounts'
import { validateDebitCard, ValidateDebitCardError } from '@domain/transaction/application/use-cases/validate-debit-card'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { validateTransferAccounts, ValidateTransferAccountsError } from '@domain/transaction/application/use-cases/validate-transfer-accounts'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface TransactionChanges {
  accountId?: string
  destinationAccountId?: string
  categoryId?: string
  debitCardId?: string | null
  type?: TransactionType
  amount?: Money
  description?: string | null
  date?: LocalDate
  tagIds?: string[]
}

export type TransactionChangesError =
  | ResourceNotFoundError
  | ArchivedAccountError
  | TransactionTypeChangeNotAllowedError
  | IncompatibleTransactionFieldError
  | IncompatibleCategoryNatureError
  | ArchivedCategoryError
  | SettledTransactionWithFutureDateError
  | ValidateDebitCardError
  | RefundsExceedTransactionAmountError
  | ValidateTransferAccountsError

export class TransactionEditor {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicesRepository: InvoicesRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly tagsRepository: TagsRepository,
  ) {}

  lockNewAccounts(transaction: Transaction, changes: TransactionChanges): Promise<void> {
    return lockOwnedAccounts(this.accountsRepository, transaction.ownerId.toString(), newAccountIdsOf(transaction, changes))
  }

  async validate(transaction: Transaction, changes: TransactionChanges): Promise<TransactionChangesError | null> {
    const { accountId, destinationAccountId, categoryId, debitCardId, type, amount, date, tagIds } = changes
    const ownerId = transaction.ownerId.toString()
    const targetType = type ?? transaction.type
    const targetCategoryId = categoryId ?? transaction.categoryId?.toString() ?? null
    const categorizationChanged = categoryId !== undefined || type !== undefined
    const categoryReplaced = categoryId !== undefined && categoryId !== transaction.categoryId?.toString()
    const targetAccountId = accountId ?? transaction.accountId.toString()
    const targetDestinationAccountId = destinationAccountId ?? transaction.destinationAccountId?.toString() ?? null
    const transferAccountsChanged = accountId !== undefined || destinationAccountId !== undefined
    const targetDebitCardId = debitCardId === undefined ? (transaction.debitCardId?.toString() ?? null) : debitCardId
    const debitCardUsageChanged = debitCardId !== undefined || accountId !== undefined || type !== undefined
    const debitCardReplaced = targetDebitCardId !== null && targetDebitCardId !== transaction.debitCardId?.toString()

    return (
      this.validateType(transaction, targetType) ??
      this.validateFieldsForType(targetType, categoryId, destinationAccountId) ??
      (await this.validateRefunds(transaction, targetType, amount)) ??
      (await this.validateAccount(ownerId, accountId)) ??
      (await this.validateTransferAccounts(ownerId, targetAccountId, targetDestinationAccountId, transferAccountsChanged)) ??
      (await lockActiveAccounts(this.accountsRepository, newAccountIdsOf(transaction, changes))) ??
      (await this.validateCategory(ownerId, targetType, targetCategoryId, categorizationChanged, categoryReplaced)) ??
      (await this.validateDate(transaction, date)) ??
      (await this.validateDebitCard(ownerId, targetType, targetAccountId, targetDebitCardId, debitCardUsageChanged, debitCardReplaced)) ??
      (tagIds === undefined ? null : await validateTags(this.tagsRepository, { ownerId, tagIds }))
    )
  }

  apply(transaction: Transaction, changes: TransactionChanges): void {
    const { accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, date, tagIds } = changes

    transaction.edit({
      accountId: accountId === undefined ? transaction.accountId : new UniqueEntityID(accountId),
      destinationAccountId: destinationAccountId === undefined ? transaction.destinationAccountId : new UniqueEntityID(destinationAccountId),
      categoryId: categoryId === undefined ? transaction.categoryId : new UniqueEntityID(categoryId),
      debitCardId: debitCardId === undefined ? transaction.debitCardId : toNullableId(debitCardId),
      type: type ?? transaction.type,
      amount: amount ?? transaction.amount,
      description: description === undefined ? transaction.description : description,
      date: date ?? transaction.date,
    })

    if (tagIds !== undefined) {
      transaction.replaceTags(tagIds.map(tagId => new UniqueEntityID(tagId)))
    }
  }

  async attributeToInvoices(transaction: Transaction, { accountId, date }: TransactionChanges): Promise<void> {
    if (accountId !== undefined || date !== undefined) {
      await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, transaction.accountId.toString(), transaction.date)
    }

    if (accountId !== undefined) {
      await this.attributeRefundsToInvoices(transaction.id.toString(), accountId)
    }
  }

  private async attributeRefundsToInvoices(transactionId: string, accountId: string): Promise<void> {
    const refunds = await this.refundsRepository.findManyByTransactionId(transactionId)

    for (const refund of refunds) {
      await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, accountId, refund.date)
    }
  }

  private validateType(transaction: Transaction, targetType: TransactionType): TransactionChangesError | null {
    return transaction.canChangeTypeTo(targetType) ? null : new TransactionTypeChangeNotAllowedError()
  }

  private async validateRefunds(transaction: Transaction, targetType: TransactionType, amount: Money | undefined): Promise<TransactionChangesError | null> {
    if (targetType === transaction.type && amount === undefined) {
      return null
    }

    const refunded = await this.refundsRepository.sumAmountsByTransactionId(transaction.id.toString())

    if (refunded.amountInCents === 0) {
      return null
    }

    if (targetType !== transaction.type) {
      return new TransactionTypeChangeNotAllowedError('O tipo da transação que possui estornos não pode ser alterado')
    }

    return amount !== undefined && amount.amountInCents < refunded.amountInCents
      ? new RefundsExceedTransactionAmountError('O valor da transação não pode ser menor que a soma dos seus estornos')
      : null
  }

  private validateFieldsForType(
    targetType: TransactionType,
    categoryId: string | undefined,
    destinationAccountId: string | undefined,
  ): TransactionChangesError | null {
    const isTransfer = targetType === TransactionType.Transfer

    if (isTransfer && categoryId !== undefined) {
      return new IncompatibleTransactionFieldError('A transferência não possui categoria')
    }
    if (!isTransfer && destinationAccountId !== undefined) {
      return new IncompatibleTransactionFieldError('Somente a transferência possui a conta de destino')
    }

    return null
  }

  private async validateTransferAccounts(
    ownerId: string,
    targetAccountId: string,
    targetDestinationAccountId: string | null,
    transferAccountsChanged: boolean,
  ): Promise<TransactionChangesError | null> {
    if (!transferAccountsChanged || targetDestinationAccountId === null) {
      return null
    }

    return validateTransferAccounts(this.accountsRepository, { ownerId, accountId: targetAccountId, destinationAccountId: targetDestinationAccountId })
  }

  private async validateAccount(ownerId: string, accountId: string | undefined): Promise<TransactionChangesError | null> {
    if (accountId === undefined) {
      return null
    }

    const account = await this.accountsRepository.findById(accountId)

    return !account || !account.isOwnedBy(ownerId) ? new ResourceNotFoundError('Conta não encontrada') : null
  }

  private async validateCategory(
    ownerId: string,
    targetType: TransactionType,
    targetCategoryId: string | null,
    categorizationChanged: boolean,
    categoryReplaced: boolean,
  ): Promise<TransactionChangesError | null> {
    if (!categorizationChanged || targetCategoryId === null) {
      return null
    }

    const category = await this.categoriesRepository.findByIdForKeyShare(targetCategoryId)

    if (!category || !category.isOwnedBy(ownerId)) {
      return new ResourceNotFoundError('Categoria não encontrada')
    }

    if (!Transaction.isCategoryNatureCompatible(targetType, category.nature)) {
      return new IncompatibleCategoryNatureError('A natureza da categoria deve ser compatível com o tipo da transação')
    }
    if (categoryReplaced && !(await isCategorySelectable(this.categoriesRepository, category))) {
      return new ArchivedCategoryError()
    }

    return null
  }

  private async validateDate(transaction: Transaction, date: LocalDate | undefined): Promise<TransactionChangesError | null> {
    if (date === undefined || transaction.status !== TransactionStatus.Settled) {
      return null
    }

    const user = await this.usersRepository.findById(transaction.ownerId.toString())

    if (!user || user.isDeleted()) {
      return new ResourceNotFoundError('Usuário não encontrado')
    }

    return date.isAfter(this.clock.today(user.timeZone)) ? new SettledTransactionWithFutureDateError() : null
  }

  private async validateDebitCard(
    ownerId: string,
    targetType: TransactionType,
    targetAccountId: string,
    targetDebitCardId: string | null,
    debitCardUsageChanged: boolean,
    debitCardReplaced: boolean,
  ): Promise<TransactionChangesError | null> {
    if (!debitCardUsageChanged || targetDebitCardId === null) {
      return null
    }

    const account = await this.accountsRepository.findById(targetAccountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return new ResourceNotFoundError('Conta não encontrada')
    }

    return validateDebitCard(this.debitCardsRepository, {
      ownerId,
      debitCardId: targetDebitCardId,
      type: targetType,
      account,
      rejectArchived: debitCardReplaced,
    })
  }
}

function toNullableId(id: string | null): UniqueEntityID | null {
  return id === null ? null : new UniqueEntityID(id)
}

function newAccountIdsOf(transaction: Transaction, { accountId, destinationAccountId }: TransactionChanges): string[] {
  return [accountId, destinationAccountId].filter(id => id !== undefined).filter(id => !transaction.involvesAccount(id))
}
