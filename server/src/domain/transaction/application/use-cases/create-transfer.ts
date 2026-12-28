import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { validateTransferAccounts, ValidateTransferAccountsError } from '@domain/transaction/application/use-cases/validate-transfer-accounts'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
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
  recurrence?: { type: RecurrenceType.Installments; installmentCount: number }
}

export type CreateTransferResponse = Either<ValidateTransferAccountsError, { transaction: Transaction; installments: Transaction[] }>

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

  async execute({ ownerId, accountId, destinationAccountId, amount, description, date, tagIds = [], recurrence: recurrenceRequest }: CreateTransferRequest): Promise<CreateTransferResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const accountsError = await validateTransferAccounts(this.accountsRepository, { ownerId, accountId, destinationAccountId })

    if (accountsError) {
      return left(accountsError)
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
        accountId: new UniqueEntityID(accountId),
        destinationAccountId: new UniqueEntityID(destinationAccountId),
        categoryId: null,
        debitCardId: null,
        type: TransactionType.Transfer,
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
        await this.transactionsRepository.create(transaction)
      }

      return right({ transaction: transactions[0], installments: recurrence ? transactions : [] })
    })
  }
}
