import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { lockRecurrenceSeries } from '@domain/transaction/application/use-cases/lock-recurrence-series'
import { saveOccurrence, SaveOccurrenceRepositories } from '@domain/transaction/application/use-cases/save-occurrence'
import { settleOnDate, SettleOnDateError } from '@domain/transaction/application/use-cases/settle-on-date'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface SettleOccurrenceRequest {
  recurrenceId: string
  occurrenceDate: LocalDate
  ownerId: string
  date?: LocalDate
}

export type SettleOccurrenceResponse = Either<SettleOnDateError, { transaction: Transaction }>

export class SettleOccurrenceUseCase implements UseCase<SettleOccurrenceRequest, SettleOccurrenceResponse> {
  constructor(
    private readonly repositories: SaveOccurrenceRepositories,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ recurrenceId, occurrenceDate, ownerId, date }: SettleOccurrenceRequest): Promise<SettleOccurrenceResponse> {
    return this.unitOfWork.run(async () => {
      const segments = await lockRecurrenceSeries(this.repositories, { recurrenceId, ownerId, newAccountIds: [] })
      const segment = segments.find(candidate => candidate.findOccurrence(occurrenceDate) !== null)
      const occurrence = segment?.findOccurrence(occurrenceDate)

      if (!segment || !occurrence) {
        return left(new ResourceNotFoundError('Ocorrência não encontrada'))
      }

      const error = await settleOnDate(this.usersRepository, this.clock, occurrence, date)

      if (error) {
        return left(error)
      }

      await saveOccurrence(this.repositories, segment, occurrence)

      return right({ transaction: occurrence })
    })
  }
}
