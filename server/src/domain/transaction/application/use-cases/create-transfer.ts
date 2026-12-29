import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { ArchivedAccountError } from '@domain/account/application/use-cases/errors/archived-account-error'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { RecurrenceStartOutsideFrequencyError } from '@domain/transaction/application/use-cases/errors/recurrence-start-outside-frequency-error'
import { lockActiveAccounts } from '@domain/transaction/application/use-cases/lock-active-accounts'
import { createRecurrence, planEntries, RecurrenceRequest, validateRecurrenceStart } from '@domain/transaction/application/use-cases/plan-recurrence'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { validateTransferAccounts, ValidateTransferAccountsError } from '@domain/transaction/application/use-cases/validate-transfer-accounts'
import { OccurrenceTemplate } from '@domain/transaction/enterprise/entities/recurrence'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface CreateTransferRequest {
  ownerId: string
  accountId: string
  destinationAccountId: string
  amount: Money
  description?: string
  date: LocalDate
  tagIds?: string[]
  recurrence?: RecurrenceRequest
}

type CreateTransferError = ArchivedAccountError | ValidateTransferAccountsError | RecurrenceStartOutsideFrequencyError

export type CreateTransferResponse = Either<CreateTransferError, { transaction: Transaction; installments: Transaction[] }>

export class CreateTransferUseCase implements UseCase<CreateTransferRequest, CreateTransferResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
    private readonly tagsRepository: TagsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  execute(request: CreateTransferRequest): Promise<CreateTransferResponse> {
    return this.unitOfWork.run(() => this.create(request))
  }

  private async create({ ownerId, accountId, destinationAccountId, amount, description, date, tagIds = [], recurrence: recurrenceRequest }: CreateTransferRequest): Promise<CreateTransferResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const accountsError = await validateTransferAccounts(this.accountsRepository, { ownerId, accountId, destinationAccountId })

    if (accountsError) {
      return left(accountsError)
    }

    const archivedAccountError = await lockActiveAccounts(this.accountsRepository, [accountId, destinationAccountId])

    if (archivedAccountError) {
      return left(archivedAccountError)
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
      accountId: new UniqueEntityID(accountId),
      destinationAccountId: new UniqueEntityID(destinationAccountId),
      categoryId: null,
      debitCardId: null,
      type: TransactionType.Transfer,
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
      await this.transactionsRepository.create(transaction)
    }

    return right({ transaction: transactions[0], installments: transactions.filter(({ installment }) => installment !== null) })
  }
}
