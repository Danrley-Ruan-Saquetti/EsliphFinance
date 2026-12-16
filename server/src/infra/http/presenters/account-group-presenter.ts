import { AccountGroup } from '@domain/account/enterprise/entities/account-group'

export class AccountGroupPresenter {
  static toHTTP(accountGroup: AccountGroup) {
    return {
      id: accountGroup.id.toString(),
      name: accountGroup.name,
      type: accountGroup.type,
      createdAt: accountGroup.createdAt.toISOString(),
    }
  }
}
