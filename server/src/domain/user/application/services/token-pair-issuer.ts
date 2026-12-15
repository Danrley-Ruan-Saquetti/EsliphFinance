import { Clock } from '@core/clock'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { AccessTokenSigner } from '@domain/user/application/services/access-token-signer'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { TokenLifetimes } from '@domain/user/application/services/token-lifetimes'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'

const MILLISECONDS_PER_SECOND = 1000

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export class TokenPairIssuer {
  constructor(
    private readonly refreshTokensRepository: RefreshTokensRepository,
    private readonly accessTokenSigner: AccessTokenSigner,
    private readonly refreshTokenGenerator: RefreshTokenGenerator,
    private readonly clock: Clock,
    private readonly lifetimes: TokenLifetimes,
  ) {}

  async issueFor(userId: UniqueEntityID): Promise<TokenPair> {
    const issuedAt = this.clock.now()
    const accessToken = await this.accessTokenSigner.sign({
      userId: userId.toString(),
      issuedAt,
      expiresAt: this.secondsAfter(issuedAt, this.lifetimes.accessTokenSeconds),
    })

    const refreshToken = await this.createRefreshToken(userId, issuedAt)

    return { accessToken, refreshToken }
  }

  private async createRefreshToken(userId: UniqueEntityID, issuedAt: Date): Promise<string> {
    const token = this.refreshTokenGenerator.generate()

    await this.refreshTokensRepository.create(
      RefreshToken.create({
        userId,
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
