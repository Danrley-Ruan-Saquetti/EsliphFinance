import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'

export class InMemoryAccountsRepository extends AccountsRepository {
  items: Account[] = []

  create(account: Account): Promise<void> {
    this.items.push(account)

    return Promise.resolve()
  }

  save(account: Account): Promise<void> {
    const index = this.items.findIndex(item => item.equals(account))

    this.items[index] = account

    return Promise.resolve()
  }

  delete(account: Account): Promise<void> {
    this.items = this.items.filter(item => !item.equals(account))

    return Promise.resolve()
  }

  findById(id: string): Promise<Account | null> {
    return Promise.resolve(this.items.find(account => account.id.toString() === id) ?? null)
  }

  findByIdForUpdate(id: string): Promise<Account | null> {
    return this.findById(id)
  }

  findByIdForNoKeyUpdate(id: string): Promise<Account | null> {
    return this.findById(id)
  }

  findByOwnerIdAndName(ownerId: string, name: string): Promise<Account | null> {
    const lowerName = name.toLowerCase()

    return Promise.resolve(this.items.find(account => account.isOwnedBy(ownerId) && account.name.toLowerCase() === lowerName) ?? null)
  }

  existsByGroupId(groupId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(account => account.groupId.toString() === groupId))
  }

  findManyByOwnerId(ownerId: string): Promise<Account[]> {
    const ownedAccounts = this.items.filter(account => account.isOwnedBy(ownerId))

    return Promise.resolve(ownedAccounts.sort(compareByCreationThenId))
  }
}

function compareByCreationThenId(a: Account, b: Account): number {
  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
