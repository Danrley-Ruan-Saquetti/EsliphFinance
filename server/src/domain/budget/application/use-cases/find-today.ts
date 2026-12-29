import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export async function findToday(usersRepository: UsersRepository, clock: Clock, userId: string): Promise<Either<ResourceNotFoundError, LocalDate>> {
  const user = await usersRepository.findById(userId)

  if (!user || user.isDeleted()) {
    return left(new ResourceNotFoundError('Usuário não encontrado'))
  }

  return right(clock.today(user.timeZone))
}
