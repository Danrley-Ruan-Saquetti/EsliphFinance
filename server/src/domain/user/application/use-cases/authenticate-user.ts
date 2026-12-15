import { Either, left, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { Hasher } from '@domain/user/application/services/hasher'
import { TokenPair, TokenPairIssuer } from '@domain/user/application/services/token-pair-issuer'
import { InvalidCredentialsError } from '@domain/user/application/use-cases/errors/invalid-credentials-error'
import { User } from '@domain/user/enterprise/entities/user'

export interface AuthenticateUserRequest {
  email: string
  password: string
}

export type AuthenticateUserResponse = Either<InvalidCredentialsError, TokenPair>

export class AuthenticateUserUseCase implements UseCase<AuthenticateUserRequest, AuthenticateUserResponse> {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly hasher: Hasher,
    private readonly tokenPairIssuer: TokenPairIssuer,
  ) {}

  async execute({ email, password }: AuthenticateUserRequest): Promise<AuthenticateUserResponse> {
    const user = await this.usersRepository.findByEmail(User.normalizeEmail(email))

    if (!user || user.isDeleted()) {
      return left(new InvalidCredentialsError())
    }

    const passwordMatches = await this.hasher.compare(password, user.passwordHash)

    if (!passwordMatches) {
      return left(new InvalidCredentialsError())
    }

    return right(await this.tokenPairIssuer.issueFor(user.id))
  }
}
