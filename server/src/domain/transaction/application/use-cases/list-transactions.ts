import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { findTransactionEntries, TransactionListEntry } from '@domain/transaction/application/use-cases/find-transaction-entries'

export interface ListTransactionsRequest {
  ownerId: string
  from: LocalDate
  to: LocalDate
  accountId?: string
}


export type ListTransactionsResponse = Either<ResourceNotFoundError, { entries: TransactionListEntry[] }>

export class ListTransactionsUseCase implements UseCase<ListTransactionsRequest, ListTransactionsResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute(request: ListTransactionsRequest): Promise<ListTransactionsResponse> {
    if (request.accountId !== undefined) {
      const account = await this.accountsRepository.findById(request.accountId)

      if (!account || !account.isOwnedBy(request.ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }
    }

    const entries = await findTransactionEntries(this.transactionsRepository, this.recurrencesRepository, request)

    return right({ entries })
  }
}

