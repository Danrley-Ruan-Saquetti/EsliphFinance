import { Either, left, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'

export interface EndSessionRequest {
  refreshToken: string
  userId: string
}

export type EndSessionResponse = Either<InvalidRefreshTokenError, null>

export class EndSessionUseCase implements UseCase<EndSessionRequest, EndSessionResponse> {
  constructor(
    private readonly refreshTokensRepository: RefreshTokensRepository,
    private readonly refreshTokenGenerator: RefreshTokenGenerator,
  ) {}

  async execute({ refreshToken, userId }: EndSessionRequest): Promise<EndSessionResponse> {
    const storedToken = await this.refreshTokensRepository.findByTokenHash(this.refreshTokenGenerator.hash(refreshToken))

    if (!storedToken || storedToken.userId.toString() !== userId) {
      return left(new InvalidRefreshTokenError())
    }

    await this.refreshTokensRepository.delete(storedToken)

    return right(null)
  }
}
