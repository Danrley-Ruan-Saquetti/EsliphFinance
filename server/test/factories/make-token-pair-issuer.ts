import { TokenPairIssuer } from '@domain/user/application/services/token-pair-issuer'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { FakeAccessTokenSigner } from '@tests/fakes/fake-access-token-signer'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

export function makeTokenPairIssuer(refreshTokensRepository: InMemoryRefreshTokensRepository, clock = new FakeClock(new Date('2026-12-15T12:00:00Z'))) {
  return new TokenPairIssuer(refreshTokensRepository, new FakeAccessTokenSigner(), new FakeRefreshTokenGenerator(), clock, {
    accessTokenSeconds: 900,
    refreshTokenSeconds: 2592000,
  })
}
