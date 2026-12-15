import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'

export class FakeRefreshTokenGenerator extends RefreshTokenGenerator {
  private generatedCount = 0

  generate(): string {
    this.generatedCount += 1

    return `refresh-token-${this.generatedCount}`
  }

  hash(token: string): string {
    return `${token}-hashed`
  }
}
