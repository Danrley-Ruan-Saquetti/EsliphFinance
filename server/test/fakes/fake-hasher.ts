import { Hasher } from '@domain/user/application/services/hasher'

export class FakeHasher extends Hasher {
  static readonly SUFFIX = '-hashed'

  hash(plain: string): Promise<string> {
    return Promise.resolve(plain + FakeHasher.SUFFIX)
  }

  compare(plain: string, hash: string): Promise<boolean> {
    return Promise.resolve(plain + FakeHasher.SUFFIX === hash)
  }
}
