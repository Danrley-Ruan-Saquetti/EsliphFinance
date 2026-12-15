import { Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'

import { AccessTokenClaims, AccessTokenSigner } from '@domain/user/application/services/access-token-signer'

const MILLISECONDS_PER_SECOND = 1000

function toEpochSeconds(instant: Date): number {
  return Math.floor(instant.getTime() / MILLISECONDS_PER_SECOND)
}

@Injectable()
export class JwtAccessTokenSigner extends AccessTokenSigner {
  constructor(private readonly jwtService: JwtService) {
    super()
  }

  sign({ userId, issuedAt, expiresAt }: AccessTokenClaims): Promise<string> {
    return this.jwtService.signAsync({ sub: userId, iat: toEpochSeconds(issuedAt), exp: toEpochSeconds(expiresAt) })
  }
}
