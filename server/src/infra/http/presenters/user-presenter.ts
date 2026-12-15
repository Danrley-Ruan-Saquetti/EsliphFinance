import { User } from '@domain/user/enterprise/entities/user'

export class UserPresenter {
  static toHTTP(user: User) {
    return {
      id: user.id.toString(),
      name: user.name,
      email: user.email,
      timeZone: user.timeZone.id,
      createdAt: user.createdAt.toISOString(),
    }
  }
}
