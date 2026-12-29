import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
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
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { IncompatibleTransactionFieldError } from '@domain/transaction/application/use-cases/errors/incompatible-transaction-field-error'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { TransactionTypeChangeNotAllowedError } from '@domain/transaction/application/use-cases/errors/transaction-type-change-not-allowed-error'
import { lockActiveAccounts } from '@domain/transaction/application/use-cases/lock-active-accounts'
import { validateDebitCard, ValidateDebitCardError } from '@domain/transaction/application/use-cases/validate-debit-card'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { validateTransferAccounts, ValidateTransferAccountsError } from '@domain/transaction/application/use-cases/validate-transfer-accounts'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface EditTransactionRequest {
  transactionId: string
  ownerId: string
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

type EditTransactionError =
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

export type EditTransactionResponse = Either<EditTransactionError, { transaction: Transaction }>

export class EditTransactionUseCase implements UseCase<EditTransactionRequest, EditTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicesRepository: InvoicesRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly refundsRepository: RefundsRepository,
    private readonly tagsRepository: TagsRepository,
  ) {}

  execute(request: EditTransactionRequest): Promise<EditTransactionResponse> {
    return this.unitOfWork.run(() => this.edit(request))
  }

  private async edit(request: EditTransactionRequest): Promise<EditTransactionResponse> {
    const { transactionId, ownerId, accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, date, tagIds } = request
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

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

    const error =
      this.validateType(transaction, targetType) ??
      this.validateFieldsForType(targetType, categoryId, destinationAccountId) ??
      (await this.validateRefunds(transaction, targetType, amount)) ??
      (await this.validateAccount(ownerId, accountId)) ??
      (await this.validateTransferAccounts(ownerId, targetAccountId, targetDestinationAccountId, transferAccountsChanged)) ??
      (await this.validateNewAccounts(transaction, accountId, destinationAccountId)) ??
      (await this.validateCategory(ownerId, targetType, targetCategoryId, categorizationChanged, categoryReplaced)) ??
      (await this.validateDate(transaction, date)) ??
      (await this.validateDebitCard(ownerId, targetType, targetAccountId, targetDebitCardId, debitCardUsageChanged, debitCardReplaced)) ??
      (tagIds === undefined ? null : await validateTags(this.tagsRepository, { ownerId, tagIds }))

    if (error) {
      return left(error)
    }

    transaction.edit({
      accountId: accountId === undefined ? transaction.accountId : new UniqueEntityID(accountId),
      destinationAccountId: targetDestinationAccountId === null ? null : new UniqueEntityID(targetDestinationAccountId),
      categoryId: targetCategoryId === null ? null : new UniqueEntityID(targetCategoryId),
      debitCardId: targetDebitCardId === null ? null : new UniqueEntityID(targetDebitCardId),
      type: targetType,
      amount: amount ?? transaction.amount,
      description: description === undefined ? transaction.description : description,
      date: date ?? transaction.date,
    })

    if (tagIds !== undefined) {
      transaction.replaceTags(tagIds.map(tagId => new UniqueEntityID(tagId)))
    }

    if (accountId !== undefined || date !== undefined) {
      await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, targetAccountId, transaction.date)
    }

    if (accountId !== undefined) {
      await this.attributeRefundsToInvoices(transactionId, accountId)
    }

    await this.transactionsRepository.save(transaction)

    return right({ transaction })
  }

  private async attributeRefundsToInvoices(transactionId: string, accountId: string): Promise<void> {
    const refunds = await this.refundsRepository.findManyByTransactionId(transactionId)

    for (const refund of refunds) {
      await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, accountId, refund.date)
    }
  }

  private validateType(transaction: Transaction, targetType: TransactionType): EditTransactionError | null {
    return transaction.canChangeTypeTo(targetType) ? null : new TransactionTypeChangeNotAllowedError()
  }

  private async validateRefunds(transaction: Transaction, targetType: TransactionType, amount: Money | undefined): Promise<EditTransactionError | null> {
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
  ): EditTransactionError | null {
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
  ): Promise<EditTransactionError | null> {
    if (!transferAccountsChanged || targetDestinationAccountId === null) {
      return null
    }

    return validateTransferAccounts(this.accountsRepository, { ownerId, accountId: targetAccountId, destinationAccountId: targetDestinationAccountId })
  }

  private async validateAccount(ownerId: string, accountId: string | undefined): Promise<EditTransactionError | null> {
    if (accountId === undefined) {
      return null
    }

    const account = await this.accountsRepository.findById(accountId)

    return !account || !account.isOwnedBy(ownerId) ? new ResourceNotFoundError('Conta não encontrada') : null
  }

  private validateNewAccounts(
    transaction: Transaction,
    accountId: string | undefined,
    destinationAccountId: string | undefined,
  ): Promise<ResourceNotFoundError | ArchivedAccountError | null> {
    const newAccountIds = [accountId, destinationAccountId].filter(id => id !== undefined).filter(id => !transaction.involvesAccount(id))

    return lockActiveAccounts(this.accountsRepository, newAccountIds)
  }

  private async validateCategory(
    ownerId: string,
    targetType: TransactionType,
    targetCategoryId: string | null,
    categorizationChanged: boolean,
    categoryReplaced: boolean,
  ): Promise<EditTransactionError | null> {
    if (!categorizationChanged || targetCategoryId === null) {
      return null
    }

    const category = await this.categoriesRepository.findById(targetCategoryId)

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

  private async validateDate(transaction: Transaction, date: LocalDate | undefined): Promise<EditTransactionError | null> {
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
  ): Promise<EditTransactionError | null> {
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
