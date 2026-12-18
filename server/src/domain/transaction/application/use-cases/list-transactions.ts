import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface ListTransactionsRequest {
  ownerId: string
  from: LocalDate
  to: LocalDate
  accountId?: string
}

export type ListTransactionsResponse = Either<ResourceNotFoundError, { transactions: Transaction[] }>

export class ListTransactionsUseCase implements UseCase<ListTransactionsRequest, ListTransactionsResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
  ) {}

  async execute(request: ListTransactionsRequest): Promise<ListTransactionsResponse> {
    if (request.accountId !== undefined) {
      const account = await this.accountsRepository.findById(request.accountId)

      if (!account || !account.isOwnedBy(request.ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }
    }

    const transactions = await this.transactionsRepository.findMany(request)

    return right({ transactions })
  }
}
