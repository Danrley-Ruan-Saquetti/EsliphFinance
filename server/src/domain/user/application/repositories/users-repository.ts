import { User } from '@domain/user/enterprise/entities/user'

export abstract class UsersRepository {
  abstract create(user: User): Promise<void>
  abstract save(user: User): Promise<void>
  abstract findById(id: string): Promise<User | null>
  // Recebe o e-mail já normalizado por User.normalizeEmail: a comparação é exata (RN-0177).
  abstract findByEmail(normalizedEmail: string): Promise<User | null>
}
