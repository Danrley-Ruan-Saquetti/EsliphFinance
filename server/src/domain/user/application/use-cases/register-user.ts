import { Either, left, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { TimeZone } from '@core/value-objects/time-zone'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { Hasher } from '@domain/user/application/services/hasher'
import { EmailAlreadyInUseError } from '@domain/user/application/use-cases/errors/email-already-in-use-error'
import { User } from '@domain/user/enterprise/entities/user'
import { Password } from '@domain/user/enterprise/value-objects/password'

export interface RegisterUserRequest {
  name: string
  email: string
  password: string
  timeZone?: TimeZone
}

export type RegisterUserResponse = Either<EmailAlreadyInUseError, { user: User }>

export class RegisterUserUseCase implements UseCase<RegisterUserRequest, RegisterUserResponse> {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly hasher: Hasher,
  ) {}

  async execute({ name, email, password, timeZone }: RegisterUserRequest): Promise<RegisterUserResponse> {
    const validPassword = Password.create(password)
    const userWithSameEmail = await this.usersRepository.findByEmail(User.normalizeEmail(email))

    if (userWithSameEmail) {
      return left(new EmailAlreadyInUseError())
    }

    const passwordHash = await this.hasher.hash(validPassword.value)
    const user = User.create({ name, email, passwordHash, timeZone })

    await this.usersRepository.create(user)

    return right({ user })
  }
}
