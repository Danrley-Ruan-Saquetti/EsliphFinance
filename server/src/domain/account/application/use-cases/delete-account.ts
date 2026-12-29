import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { AccountHasLinkedRecordsError } from '@domain/account/application/use-cases/errors/account-has-linked-records-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export interface DeleteAccountRequest {
  accountId: string
  ownerId: string
}

export type DeleteAccountResponse = Either<ResourceNotFoundError | AccountHasLinkedRecordsError, null>

export class DeleteAccountUseCase implements UseCase<DeleteAccountRequest, DeleteAccountResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly goalsRepository: GoalsRepository,
    private readonly invoicesRepository: InvoicesRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ accountId, ownerId }: DeleteAccountRequest): Promise<DeleteAccountResponse> {
    return this.unitOfWork.run(async () => {
      const account = await this.lockAccount(accountId, ownerId)

      if (!account) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }

      const recurrences = await this.recurrencesRepository.findManyStandardByAccountId(accountId)
      const error = (await this.validateTransactions(accountId, recurrences)) ?? (await this.validateOtherLinks(accountId))

      if (error) {
        return left(error)
      }

      for (const recurrence of recurrences) {
        await this.recurrencesRepository.delete(recurrence)
      }

      await this.invoicesRepository.deleteManyByAccountId(accountId)
      await this.accountsRepository.delete(account)

      return right(null)
    })
  }

  private async lockAccount(accountId: string, ownerId: string): Promise<Account | null> {
    const account = await this.accountsRepository.findByIdForNoKeyUpdate(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return null
    }

    // As Faturas vêm antes do FOR UPDATE: o pagamento trava a Fatura e só depois pede a linha da Conta, e a ordem inversa daria impasse.
    await this.invoicesRepository.lockManyByAccountId(accountId)

    return this.accountsRepository.findByIdForUpdate(accountId)
  }

  private async validateTransactions(accountId: string, recurrences: Recurrence[]): Promise<AccountHasLinkedRecordsError | null> {
    const hasTransactions =
      (await this.transactionsRepository.existsByAccountId(accountId)) || recurrences.some(recurrence => recurrence.hasUnsavedOccurrences())

    if (hasTransactions) {
      return new AccountHasLinkedRecordsError('A conta não pode ser excluída porque possui transações vinculadas; ela pode ser arquivada')
    }

    for (const { id } of recurrences) {
      if (await this.transactionsRepository.existsByRecurrenceId(id.toString())) {
        return new AccountHasLinkedRecordsError(
          'A conta não pode ser excluída porque uma transação de outra conta pertence a uma repetição dela; ela pode ser arquivada',
        )
      }
    }

    return null
  }

  private async validateOtherLinks(accountId: string): Promise<AccountHasLinkedRecordsError | null> {
    if (await this.invoicePaymentsRepository.existsInvolvingAccountId(accountId)) {
      return new AccountHasLinkedRecordsError('A conta não pode ser excluída porque possui pagamentos de fatura vinculados; ela pode ser arquivada')
    }
    if (await this.balanceAdjustmentsRepository.existsByAccountId(accountId)) {
      return new AccountHasLinkedRecordsError('A conta não pode ser excluída porque possui ajustes de saldo vinculados; ela pode ser arquivada')
    }
    if (await this.debitCardsRepository.existsByAccountId(accountId)) {
      return new AccountHasLinkedRecordsError('A conta não pode ser excluída porque possui cartões de débito vinculados; ela pode ser arquivada')
    }
    if (await this.goalsRepository.findByAccountId(accountId)) {
      return new AccountHasLinkedRecordsError('A conta não pode ser excluída porque possui uma meta vinculada; ela pode ser arquivada')
    }

    return null
  }
}
