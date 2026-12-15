import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { TimeZone } from '@core/value-objects/time-zone'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { User } from '@domain/user/enterprise/entities/user'

export interface UpdateProfileRequest {
  userId: string
  name?: string
  timeZone?: TimeZone
  createPastTransactionsAsPlanned?: boolean
}

export type UpdateProfileResponse = Either<ResourceNotFoundError, { user: User }>

export class UpdateProfileUseCase implements UseCase<UpdateProfileRequest, UpdateProfileResponse> {
  constructor(private readonly usersRepository: UsersRepository) {}

  async execute({ userId, name, timeZone, createPastTransactionsAsPlanned }: UpdateProfileRequest): Promise<UpdateProfileResponse> {
    const user = await this.usersRepository.findById(userId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    if (name !== undefined) {
      user.rename(name)
    }

    if (timeZone !== undefined) {
      user.changeTimeZone(timeZone)
    }

    if (createPastTransactionsAsPlanned !== undefined) {
      user.setCreatePastTransactionsAsPlanned(createPastTransactionsAsPlanned)
    }

    await this.usersRepository.save(user)

    return right({ user })
  }
}
