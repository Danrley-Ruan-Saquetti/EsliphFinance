import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { IncomeAndExpenseTotals, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetMonthlyTotalsRequest {
  ownerId: string
  month?: LocalDate
}

export interface MonthlyTotals extends IncomeAndExpenseTotals {
  month: LocalDate
}

export type GetMonthlyTotalsResponse = Either<ResourceNotFoundError, MonthlyTotals>

export class GetMonthlyTotalsUseCase implements UseCase<GetMonthlyTotalsRequest, GetMonthlyTotalsResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ ownerId, month }: GetMonthlyTotalsRequest): Promise<GetMonthlyTotalsResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const selectedMonth = month ?? this.clock.today(user.timeZone)
    const from = selectedMonth.startOfMonth()
    const to = selectedMonth.endOfMonth()

    const { income, expenses } = await this.transactionsRepository.sumIncomeAndExpensesByOwnerId(ownerId, from, to)
    const refunded = await this.refundsRepository.sumAmountsByOwnerId(ownerId, from, to)
    const recurrences = await this.recurrencesRepository.findManyStandard({ ownerId, from, to })

    const occurrences = recurrences.flatMap(recurrence => recurrence.listOccurrences({ from, to }))

    return right({ month: from, ...composeMonthlyTotals({ income, expenses }, refunded, occurrences) })
  }
}

export function composeMonthlyTotals({ income, expenses }: IncomeAndExpenseTotals, refunded: Money, occurrences: Transaction[]): IncomeAndExpenseTotals {
  return {
    income: { settled: income.settled, planned: income.planned.add(sumAmountsOfType(occurrences, TransactionType.Income)) },
    expenses: {
      settled: expenses.settled.subtract(refunded),
      planned: expenses.planned.add(sumAmountsOfType(occurrences, TransactionType.Expense)),
    },
  }
}

function sumAmountsOfType(transactions: Transaction[], type: TransactionType): Money {
  return transactions.filter(transaction => transaction.type === type).reduce((sum, { amount }) => sum.add(amount), Money.zero())
}
