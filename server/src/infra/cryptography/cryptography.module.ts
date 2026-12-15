import { Module } from '@nestjs/common'

import { Hasher } from '@domain/user/application/services/hasher'
import { BcryptHasher } from '@infra/cryptography/bcrypt-hasher'

@Module({
  providers: [{ provide: Hasher, useClass: BcryptHasher }],
  exports: [Hasher],
})
export class CryptographyModule {}
