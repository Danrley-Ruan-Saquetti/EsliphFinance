import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'

export class InMemoryAccountGroupsRepository extends AccountGroupsRepository {
  items: AccountGroup[] = []

  create(accountGroup: AccountGroup): Promise<void> {
    this.items.push(accountGroup)

    return Promise.resolve()
  }

  save(accountGroup: AccountGroup): Promise<void> {
    const index = this.items.findIndex(item => item.equals(accountGroup))

    this.items[index] = accountGroup

    return Promise.resolve()
  }

  delete(accountGroup: AccountGroup): Promise<void> {
    this.items = this.items.filter(item => !item.equals(accountGroup))

    return Promise.resolve()
  }

  findById(id: string): Promise<AccountGroup | null> {
    return Promise.resolve(this.items.find(accountGroup => accountGroup.id.toString() === id) ?? null)
  }

  findByOwnerIdAndName(ownerId: string, name: string): Promise<AccountGroup | null> {
    const lowerName = name.toLowerCase()

    return Promise.resolve(this.items.find(accountGroup => accountGroup.isOwnedBy(ownerId) && accountGroup.name.toLowerCase() === lowerName) ?? null)
  }

  findManyByOwnerId(ownerId: string): Promise<AccountGroup[]> {
    const ownedAccountGroups = this.items.filter(accountGroup => accountGroup.isOwnedBy(ownerId))

    return Promise.resolve(ownedAccountGroups.sort(compareByCreationThenId))
  }
}

function compareByCreationThenId(a: AccountGroup, b: AccountGroup): number {
  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
