import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'

import { AccessTokenSigner } from '@domain/user/application/services/access-token-signer'
import { Hasher } from '@domain/user/application/services/hasher'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { BcryptHasher } from '@infra/cryptography/bcrypt-hasher'
import { CryptoRefreshTokenGenerator } from '@infra/cryptography/crypto-refresh-token-generator'
import { JwtAccessTokenSigner } from '@infra/cryptography/jwt-access-token-signer'
import { EnvService } from '@infra/env/env.service'

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [EnvService],
      useFactory: (envService: EnvService) => ({ secret: envService.get('JWT_SECRET'), signOptions: { algorithm: 'HS256' } }),
    }),
  ],
  providers: [
    { provide: Hasher, useClass: BcryptHasher },
    { provide: AccessTokenSigner, useClass: JwtAccessTokenSigner },
    { provide: RefreshTokenGenerator, useClass: CryptoRefreshTokenGenerator },
  ],
  exports: [JwtModule, Hasher, AccessTokenSigner, RefreshTokenGenerator],
})
export class CryptographyModule {}
