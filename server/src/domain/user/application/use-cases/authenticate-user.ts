import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { AccessTokenSigner } from '@domain/user/application/services/access-token-signer'
import { Hasher } from '@domain/user/application/services/hasher'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { TokenLifetimes } from '@domain/user/application/services/token-lifetimes'
import { InvalidCredentialsError } from '@domain/user/application/use-cases/errors/invalid-credentials-error'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'
import { User } from '@domain/user/enterprise/entities/user'

const MILLISECONDS_PER_SECOND = 1000

export interface AuthenticateUserRequest {
  email: string
  password: string
}

export type AuthenticateUserResponse = Either<InvalidCredentialsError, { accessToken: string; refreshToken: string }>

export class AuthenticateUserUseCase implements UseCase<AuthenticateUserRequest, AuthenticateUserResponse> {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly refreshTokensRepository: RefreshTokensRepository,
    private readonly hasher: Hasher,
    private readonly accessTokenSigner: AccessTokenSigner,
    private readonly refreshTokenGenerator: RefreshTokenGenerator,
    private readonly clock: Clock,
    private readonly lifetimes: TokenLifetimes,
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

    const issuedAt = this.clock.now()
    const accessToken = await this.accessTokenSigner.sign({
      userId: user.id.toString(),
      issuedAt,
      expiresAt: this.secondsAfter(issuedAt, this.lifetimes.accessTokenSeconds),
    })

    const refreshToken = await this.createRefreshToken(user, issuedAt)

    return right({ accessToken, refreshToken })
  }

  private async createRefreshToken(user: User, issuedAt: Date): Promise<string> {
    const token = this.refreshTokenGenerator.generate()

    await this.refreshTokensRepository.create(
      RefreshToken.create({
        userId: user.id,
        tokenHash: this.refreshTokenGenerator.hash(token),
        expiresAt: this.secondsAfter(issuedAt, this.lifetimes.refreshTokenSeconds),
        createdAt: issuedAt,
      }),
    )

    return token
  }

  private secondsAfter(instant: Date, seconds: number): Date {
    return new Date(instant.getTime() + seconds * MILLISECONDS_PER_SECOND)
  }
}
