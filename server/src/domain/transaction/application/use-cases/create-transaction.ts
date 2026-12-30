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
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { RecurrenceStartOutsideFrequencyError } from '@domain/transaction/application/use-cases/errors/recurrence-start-outside-frequency-error'
import { createRecurrence, planEntries, RecurrenceRequest, validateRecurrenceStart } from '@domain/transaction/application/use-cases/plan-recurrence'
import { validateDebitCard, ValidateDebitCardError } from '@domain/transaction/application/use-cases/validate-debit-card'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { OccurrenceTemplate } from '@domain/transaction/enterprise/entities/recurrence'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface CreateTransactionRequest {
  ownerId: string
  accountId: string
  categoryId: string
  debitCardId?: string
  type: TransactionType.Income | TransactionType.Expense
  amount: Money
  description?: string
  date: LocalDate
  tagIds?: string[]
  recurrence?: RecurrenceRequest
}

type CreateTransactionError =
  | ResourceNotFoundError
  | ArchivedAccountError
  | IncompatibleCategoryNatureError
  | ArchivedCategoryError
  | ValidateDebitCardError
  | RecurrenceStartOutsideFrequencyError

export type CreateTransactionResponse = Either<CreateTransactionError, { transaction: Transaction; installments: Transaction[] }>

export class CreateTransactionUseCase implements UseCase<CreateTransactionRequest, CreateTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicesRepository: InvoicesRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly tagsRepository: TagsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  execute(request: CreateTransactionRequest): Promise<CreateTransactionResponse> {
    return this.unitOfWork.run(() => this.create(request))
  }

  private async create({ ownerId, accountId, categoryId, debitCardId, type, amount, description, date, tagIds = [], recurrence: recurrenceRequest }: CreateTransactionRequest): Promise<CreateTransactionResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const account = await this.accountsRepository.findByIdForNoKeyUpdate(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }
    if (account.isArchived()) {
      return left(new ArchivedAccountError())
    }

    const category = await this.categoriesRepository.findByIdForKeyShare(categoryId)

    if (!category || !category.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Categoria não encontrada'))
    }
    if (!Transaction.isCategoryNatureCompatible(type, category.nature)) {
      return left(new IncompatibleCategoryNatureError('A natureza da categoria deve ser compatível com o tipo da transação'))
    }
    if (!(await isCategorySelectable(this.categoriesRepository, category))) {
      return left(new ArchivedCategoryError())
    }

    if (debitCardId !== undefined) {
      const debitCardError = await validateDebitCard(this.debitCardsRepository, { ownerId, debitCardId, type, account, rejectArchived: true })

      if (debitCardError) {
        return left(debitCardError)
      }
    }

    const tagsError = await validateTags(this.tagsRepository, { ownerId, tagIds })

    if (tagsError) {
      return left(tagsError)
    }

    const recurrenceError = validateRecurrenceStart(recurrenceRequest, date)

    if (recurrenceError) {
      return left(recurrenceError)
    }

    const today = this.clock.today(user.timeZone)

    const template: OccurrenceTemplate = {
      accountId: account.id,
      destinationAccountId: null,
      categoryId: category.id,
      debitCardId: debitCardId === undefined ? null : new UniqueEntityID(debitCardId),
      type,
      amount,
      description: description ?? null,
      tagIds: tagIds.map(tagId => new UniqueEntityID(tagId)),
    }

    const recurrence = recurrenceRequest === undefined ? null : createRecurrence(recurrenceRequest, { ownerId: user.id, date, template })

    const transactions = planEntries(recurrence, amount, date).map(entry =>
      Transaction.create({
        ...template,
        ownerId: user.id,
        status: Transaction.statusOnCreation(entry.date, today, user.createPastTransactionsAsPlanned),
        origin: TransactionOrigin.Manual,
        ...entry,
      }),
    )

    if (recurrence) {
      await this.recurrencesRepository.create(recurrence)
    }

    for (const transaction of transactions) {
      await findOrOpenInvoice(this.invoicesRepository, account, transaction.date)
      await this.transactionsRepository.create(transaction)
    }

    return right({ transaction: transactions[0], installments: transactions.filter(({ installment }) => installment !== null) })
  }
}
