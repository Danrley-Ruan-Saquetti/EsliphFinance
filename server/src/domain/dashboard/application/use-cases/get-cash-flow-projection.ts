import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'
import { calculateConsolidatedBalance } from '@domain/dashboard/application/use-cases/get-consolidated-balance'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { InvoiceSummaryRepositories, summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { BalanceRepositories } from '@domain/transaction/application/use-cases/calculate-account-balance'
import { OccurrencesInterval, Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

const PROJECTED_MONTHS = 6

export interface GetCashFlowProjectionRequest {
  ownerId: string
}

export interface ProjectedMonth {
  month: LocalDate
  projectedBalance: Money
}

export interface CashFlowProjection {
  consolidatedBalance: Money
  months: ProjectedMonth[]
}

export type GetCashFlowProjectionResponse = Either<ResourceNotFoundError, CashFlowProjection>

interface ScheduledAmount {
  date: LocalDate
  amount: Money
}

export class GetCashFlowProjectionUseCase implements UseCase<GetCashFlowProjectionRequest, GetCashFlowProjectionResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly balanceRepositories: BalanceRepositories,
    private readonly invoicesRepository: InvoicesRepository,
    private readonly invoiceSummaryRepositories: InvoiceSummaryRepositories,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ ownerId }: GetCashFlowProjectionRequest): Promise<GetCashFlowProjectionResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const today = this.clock.today(user.timeZone)
    const currentMonth = today.startOfMonth()
    const until = currentMonth.addMonths(PROJECTED_MONTHS - 1).endOfMonth()

    const accounts = await this.accountsRepository.findManyByOwnerId(ownerId)
    const { accountIds, consolidatedBalance } = await calculateConsolidatedBalance(this.balanceRepositories, accounts)
    const consolidatedIds = new Set(accountIds)

    const planned = await this.transactionsRepository.findPlannedByAccountIds(accountIds, until)
    const recurrences = await this.invoiceSummaryRepositories.recurrencesRepository.findManyStandard({ ownerId, to: until })
    const invoiceOutflows = await this.listInvoiceOutflows(ownerId, accounts, today)
    const scheduled = [...planned.flatMap(transaction => scheduledAmountsOf(transaction, consolidatedIds)), ...invoiceOutflows]

    const months: ProjectedMonth[] = []
    let projectedBalance = consolidatedBalance

    for (let offset = 0; offset < PROJECTED_MONTHS; offset++) {
      const month = currentMonth.addMonths(offset)
      const interval = { from: offset === 0 ? undefined : month, to: month.endOfMonth() }

      projectedBalance = projectedBalance.add(sumScheduled(scheduled, interval)).add(sumOccurrences(recurrences, consolidatedIds, interval))
      months.push({ month, projectedBalance })
    }

    return right({ consolidatedBalance, months })
  }

  private async listInvoiceOutflows(ownerId: string, accounts: Account[], today: LocalDate): Promise<ScheduledAmount[]> {
    const currentMonth = today.startOfMonth()
    const creditCards = accounts.filter(account => account.creditCardTerms !== null)
    const outflows: ScheduledAmount[] = []

    for (const creditCard of creditCards) {
      const accountId = creditCard.id.toString()
      const invoices = await this.invoicesRepository.findManyByAccountId(accountId)
      const summaries = await summarizeInvoices(this.invoiceSummaryRepositories, { ownerId, accountId, invoices, today })

      for (const [position, { invoice, amountDue }] of summaries.entries()) {
        const isCarriedForward = invoice.isOverdueOn(today) && position > 0
        const isDueBeforeProjection = invoice.dueDate.isBefore(currentMonth)
        const isOwed = amountDue.amountInCents > 0

        if (isOwed && !isCarriedForward && !isDueBeforeProjection) {
          outflows.push({ date: invoice.dueDate, amount: Money.zero().subtract(amountDue) })
        }
      }
    }

    return outflows
  }
}

function scheduledAmountsOf(transaction: Transaction, accountIds: Set<string>): ScheduledAmount[] {
  const { accountId, destinationAccountId, date } = transaction

  return [accountId, destinationAccountId]
    .filter(id => id !== null)
    .filter(id => accountIds.has(id.toString()))
    .map(id => ({ date, amount: transaction.signedAmountFor(id) }))
}

function sumScheduled(scheduled: ScheduledAmount[], { from, to }: OccurrencesInterval): Money {
  return scheduled
    .filter(({ date }) => !date.isAfter(to) && (from === undefined || !date.isBefore(from)))
    .reduce((sum, { amount }) => sum.add(amount), Money.zero())
}

function sumOccurrences(recurrences: Recurrence[], accountIds: Set<string>, interval: OccurrencesInterval): Money {
  let sum = Money.zero()

  for (const recurrence of recurrences) {
    for (const accountId of recurrence.accountIds().filter(id => accountIds.has(id))) {
      sum = sum.add(recurrence.sumOccurrencesFor(new UniqueEntityID(accountId), interval))
    }
  }

  return sum
}
