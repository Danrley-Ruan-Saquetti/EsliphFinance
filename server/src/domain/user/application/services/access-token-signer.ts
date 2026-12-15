export interface AccessTokenClaims {
  userId: string
  issuedAt: Date
  expiresAt: Date
}

export abstract class AccessTokenSigner {
  abstract sign(claims: AccessTokenClaims): Promise<string>
}
