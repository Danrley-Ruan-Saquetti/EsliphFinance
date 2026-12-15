import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'

export abstract class RefreshTokensRepository {
  abstract create(refreshToken: RefreshToken): Promise<void>
  abstract findByTokenHash(tokenHash: string): Promise<RefreshToken | null>
  abstract delete(refreshToken: RefreshToken): Promise<void>
  // Remove e devolve numa operação atômica: duas renovações simultâneas com o mesmo token
  // não recebem as duas um par novo (RN-0007).
  abstract consume(tokenHash: string): Promise<RefreshToken | null>
}
