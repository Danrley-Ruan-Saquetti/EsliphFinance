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
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { validateTags } from '@domain/transaction/application/use-cases/validate-tags'
import { validateTransferAccounts, ValidateTransferAccountsError } from '@domain/transaction/application/use-cases/validate-transfer-accounts'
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
}

export type CreateTransferResponse = Either<ValidateTransferAccountsError, { transaction: Transaction }>

export class CreateTransferUseCase implements UseCase<CreateTransferRequest, CreateTransferResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
    private readonly tagsRepository: TagsRepository,
  ) {}

  async execute({ ownerId, accountId, destinationAccountId, amount, description, date, tagIds = [] }: CreateTransferRequest): Promise<CreateTransferResponse> {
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
    const transaction = Transaction.create({
      ownerId: new UniqueEntityID(ownerId),
      accountId: new UniqueEntityID(accountId),
      destinationAccountId: new UniqueEntityID(destinationAccountId),
      categoryId: null,
      debitCardId: null,
      type: TransactionType.Transfer,
      amount,
      description: description ?? null,
      date,
      status: Transaction.statusOnCreation(date, today, user.createPastTransactionsAsPlanned),
      origin: TransactionOrigin.Manual,
      tagIds: tagIds.map(tagId => new UniqueEntityID(tagId)),
    })

    return this.unitOfWork.run(async () => {
      await this.transactionsRepository.create(transaction)

      return right({ transaction })
    })
  }
}
