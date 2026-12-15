import { AccessTokenClaims, AccessTokenSigner } from '@domain/user/application/services/access-token-signer'

export class FakeAccessTokenSigner extends AccessTokenSigner {
  readonly signed: AccessTokenClaims[] = []

  sign(claims: AccessTokenClaims): Promise<string> {
    this.signed.push(claims)

    return Promise.resolve(`access-token-${this.signed.length}`)
  }
}
