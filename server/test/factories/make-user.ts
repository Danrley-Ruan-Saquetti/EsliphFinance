import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { User, UserProps } from '@domain/user/enterprise/entities/user'

export function makeUser(override: Partial<UserProps> = {}, id?: UniqueEntityID): User {
  return User.create({ name: 'Ana Souza', email: 'ana@example.com', passwordHash: 'senha-forte-hashed', ...override }, id)
}
