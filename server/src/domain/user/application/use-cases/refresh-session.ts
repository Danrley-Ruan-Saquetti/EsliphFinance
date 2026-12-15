import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { TokenPair, TokenPairIssuer } from '@domain/user/application/services/token-pair-issuer'
import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'

export interface RefreshSessionRequest {
  refreshToken: string
}

export type RefreshSessionResponse = Either<InvalidRefreshTokenError, TokenPair>

export class RefreshSessionUseCase implements UseCase<RefreshSessionRequest, RefreshSessionResponse> {
  constructor(
    private readonly refreshTokensRepository: RefreshTokensRepository,
    private readonly usersRepository: UsersRepository,
    private readonly refreshTokenGenerator: RefreshTokenGenerator,
    private readonly tokenPairIssuer: TokenPairIssuer,
    private readonly clock: Clock,
  ) {}

  async execute({ refreshToken }: RefreshSessionRequest): Promise<RefreshSessionResponse> {
    const consumedToken = await this.refreshTokensRepository.consume(this.refreshTokenGenerator.hash(refreshToken))

    if (!consumedToken || consumedToken.isExpiredAt(this.clock.now())) {
      return left(new InvalidRefreshTokenError())
    }

    const user = await this.usersRepository.findById(consumedToken.userId.toString())

    if (!user || user.isDeleted()) {
      return left(new InvalidRefreshTokenError())
    }

    return right(await this.tokenPairIssuer.issueFor(user.id))
  }
}
