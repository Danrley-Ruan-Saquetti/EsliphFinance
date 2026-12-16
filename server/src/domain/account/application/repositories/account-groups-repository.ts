import { AccountGroup } from '@domain/account/enterprise/entities/account-group'

export abstract class AccountGroupsRepository {
  abstract create(accountGroup: AccountGroup): Promise<void>
  abstract save(accountGroup: AccountGroup): Promise<void>
  abstract delete(accountGroup: AccountGroup): Promise<void>
  abstract findById(id: string): Promise<AccountGroup | null>
  abstract findByOwnerIdAndName(ownerId: string, name: string): Promise<AccountGroup | null>
  abstract findManyByOwnerId(ownerId: string): Promise<AccountGroup[]>
}
