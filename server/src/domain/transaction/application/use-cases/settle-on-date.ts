import { Clock } from '@core/clock'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export type SettleOnDateError = ResourceNotFoundError | SettledTransactionWithFutureDateError

export async function settleOnDate(
  usersRepository: UsersRepository,
  clock: Clock,
  transaction: Transaction,
  date: LocalDate = transaction.date,
): Promise<SettleOnDateError | null> {
  const user = await usersRepository.findById(transaction.ownerId.toString())

  if (!user || user.isDeleted()) {
    return new ResourceNotFoundError('Usuário não encontrado')
  }
  if (date.isAfter(clock.today(user.timeZone))) {
    return new SettledTransactionWithFutureDateError()
  }

  transaction.settle(date)

  return null
}
