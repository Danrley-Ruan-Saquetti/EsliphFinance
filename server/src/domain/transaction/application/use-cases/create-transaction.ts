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
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { ArchivedCategoryError } from '@domain/category/application/use-cases/errors/archived-category-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { isCategorySelectable } from '@domain/category/application/use-cases/is-category-selectable'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { validateDebitCard, ValidateDebitCardError } from '@domain/transaction/application/use-cases/validate-debit-card'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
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
  recurrence?: { type: RecurrenceType.Installments; installmentCount: number }
}

type CreateTransactionError = ResourceNotFoundError | IncompatibleCategoryNatureError | ArchivedCategoryError | ValidateDebitCardError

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

  async execute({ ownerId, accountId, categoryId, debitCardId, type, amount, description, date, tagIds = [], recurrence: recurrenceRequest }: CreateTransactionRequest): Promise<CreateTransactionResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    const category = await this.categoriesRepository.findById(categoryId)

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

    const today = this.clock.today(user.timeZone)
    const recurrence = recurrenceRequest === undefined ? null : Recurrence.create({ ...recurrenceRequest, ownerId: new UniqueEntityID(ownerId) })
    const entries = recurrence?.planInstallments(amount, date) ?? [{ amount, date, installment: null }]

    const transactions = entries.map(entry =>
      Transaction.create({
        ownerId: new UniqueEntityID(ownerId),
        accountId: account.id,
        destinationAccountId: null,
        categoryId: category.id,
        debitCardId: debitCardId === undefined ? null : new UniqueEntityID(debitCardId),
        type,
        description: description ?? null,
        status: Transaction.statusOnCreation(entry.date, today, user.createPastTransactionsAsPlanned),
        origin: TransactionOrigin.Manual,
        tagIds: tagIds.map(tagId => new UniqueEntityID(tagId)),
        ...entry,
      }),
    )

    return this.unitOfWork.run(async () => {
      if (recurrence) {
        await this.recurrencesRepository.create(recurrence)
      }

      for (const transaction of transactions) {
        await findOrOpenInvoice(this.invoicesRepository, account, transaction.date)
        await this.transactionsRepository.create(transaction)
      }

      return right({ transaction: transactions[0], installments: recurrence ? transactions : [] })
    })
  }
}
