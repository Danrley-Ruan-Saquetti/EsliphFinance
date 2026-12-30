import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { composeMonthlyTotals, MonthlyTotals } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

const MONTHS_IN_EVOLUTION = 6

export interface GetMonthlyEvolutionRequest {
  ownerId: string
}

export type GetMonthlyEvolutionResponse = Either<ResourceNotFoundError, MonthlyTotals[]>

export class GetMonthlyEvolutionUseCase implements UseCase<GetMonthlyEvolutionRequest, GetMonthlyEvolutionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ ownerId }: GetMonthlyEvolutionRequest): Promise<GetMonthlyEvolutionResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const currentMonth = this.clock.today(user.timeZone).startOfMonth()
    const months = Array.from({ length: MONTHS_IN_EVOLUTION }, (_, index) => currentMonth.addMonths(index + 1 - MONTHS_IN_EVOLUTION))
    const from = months[0]
    const to = currentMonth.endOfMonth()

    const recordedTotals = await this.transactionsRepository.sumIncomeAndExpensesPerMonthByOwnerId(ownerId, from, to)
    const refundTotals = await this.refundsRepository.sumAmountsPerMonthByOwnerId(ownerId, from, to)
    const recurrences = await this.recurrencesRepository.findManyStandard({ ownerId, from, to })

    const occurrences = recurrences.flatMap(recurrence => recurrence.listOccurrences({ from, to }))

    return right(
      months.map(month => {
        const recorded = recordedTotals.find(totals => isSameMonth(totals.month, month)) ?? emptyTotals()
        const refunded = refundTotals.find(total => isSameMonth(total.month, month))?.refunded ?? Money.zero()
        const monthOccurrences = occurrences.filter(occurrence => isSameMonth(occurrence.date, month))

        return { month, ...composeMonthlyTotals(recorded, refunded, monthOccurrences) }
      }),
    )
  }
}

function isSameMonth(date: LocalDate, month: LocalDate): boolean {
  return date.calendarMonthsUntil(month) === 0
}

function emptyTotals() {
  return {
    income: { settled: Money.zero(), planned: Money.zero() },
    expenses: { settled: Money.zero(), planned: Money.zero() },
  }
}
