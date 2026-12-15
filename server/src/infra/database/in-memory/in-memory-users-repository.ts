import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { User } from '@domain/user/enterprise/entities/user'

export class InMemoryUsersRepository extends UsersRepository {
  readonly items: User[] = []

  create(user: User): Promise<void> {
    this.items.push(user)

    return Promise.resolve()
  }

  save(user: User): Promise<void> {
    const index = this.items.findIndex(item => item.equals(user))

    this.items[index] = user

    return Promise.resolve()
  }

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.items.find(user => user.id.toString() === id) ?? null)
  }

  findByEmail(email: string): Promise<User | null> {
    return Promise.resolve(this.items.find(user => user.email === email) ?? null)
  }
}
