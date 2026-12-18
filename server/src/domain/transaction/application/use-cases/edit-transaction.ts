import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { ArchivedCategoryError } from '@domain/category/application/use-cases/errors/archived-category-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { isCategorySelectable } from '@domain/category/application/use-cases/is-category-selectable'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { TransactionTypeChangeNotAllowedError } from '@domain/transaction/application/use-cases/errors/transaction-type-change-not-allowed-error'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface EditTransactionRequest {
  transactionId: string
  ownerId: string
  accountId?: string
  categoryId?: string
  type?: TransactionType
  amount?: Money
  description?: string | null
  date?: LocalDate
}

type EditTransactionError =
  | ResourceNotFoundError
  | TransactionTypeChangeNotAllowedError
  | IncompatibleCategoryNatureError
  | ArchivedCategoryError
  | SettledTransactionWithFutureDateError

export type EditTransactionResponse = Either<EditTransactionError, { transaction: Transaction }>

export class EditTransactionUseCase implements UseCase<EditTransactionRequest, EditTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ transactionId, ownerId, accountId, categoryId, type, amount, description, date }: EditTransactionRequest): Promise<EditTransactionResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    const targetType = type ?? transaction.type
    const targetCategoryId = categoryId ?? transaction.categoryId?.toString() ?? null
    const categorizationChanged = categoryId !== undefined || type !== undefined
    const categoryReplaced = categoryId !== undefined && categoryId !== transaction.categoryId?.toString()

    const error =
      this.validateType(transaction, targetType) ??
      (await this.validateAccount(ownerId, accountId)) ??
      (await this.validateCategory(ownerId, targetType, targetCategoryId, categorizationChanged, categoryReplaced)) ??
      (await this.validateDate(transaction, date))

    if (error) {
      return left(error)
    }

    transaction.edit({
      accountId: accountId === undefined ? transaction.accountId : new UniqueEntityID(accountId),
      categoryId: targetCategoryId === null ? null : new UniqueEntityID(targetCategoryId),
      type: targetType,
      amount: amount ?? transaction.amount,
      description: description === undefined ? transaction.description : description,
      date: date ?? transaction.date,
    })

    await this.transactionsRepository.save(transaction)

    return right({ transaction })
  }

  private validateType(transaction: Transaction, targetType: TransactionType): EditTransactionError | null {
    return transaction.canChangeTypeTo(targetType) ? null : new TransactionTypeChangeNotAllowedError()
  }

  private async validateAccount(ownerId: string, accountId: string | undefined): Promise<EditTransactionError | null> {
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
}
