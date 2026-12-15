import { compare, hash } from 'bcryptjs'

import { Hasher } from '@domain/user/application/services/hasher'

// Valor inicial, não medido. Calibrar com o tempo de login em produção antes de mudar.
const SALT_ROUNDS = 10

export class BcryptHasher extends Hasher {
  hash(plain: string): Promise<string> {
    return hash(plain, SALT_ROUNDS)
  }

  compare(plain: string, hashed: string): Promise<boolean> {
    return compare(plain, hashed)
  }
}
