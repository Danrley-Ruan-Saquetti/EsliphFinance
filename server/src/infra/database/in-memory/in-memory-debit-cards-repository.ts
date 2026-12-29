import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export class InMemoryDebitCardsRepository extends DebitCardsRepository {
  readonly items: DebitCard[] = []

  create(debitCard: DebitCard): Promise<void> {
    this.items.push(debitCard)

    return Promise.resolve()
  }

  save(debitCard: DebitCard): Promise<void> {
    const index = this.items.findIndex(item => item.equals(debitCard))

    this.items[index] = debitCard

    return Promise.resolve()
  }

  delete(debitCard: DebitCard): Promise<void> {
    const index = this.items.findIndex(item => item.equals(debitCard))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<DebitCard | null> {
    return Promise.resolve(this.items.find(debitCard => debitCard.id.toString() === id) ?? null)
  }

  findByOwnerIdAndName(ownerId: string, name: string): Promise<DebitCard | null> {
    return Promise.resolve(this.items.find(debitCard => debitCard.isOwnedBy(ownerId) && debitCard.hasName(name)) ?? null)
  }

  existsByAccountId(accountId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(debitCard => debitCard.accountId.toString() === accountId))
  }

  findManyByOwnerId(ownerId: string): Promise<DebitCard[]> {
    const ownedDebitCards = this.items.filter(debitCard => debitCard.isOwnedBy(ownerId))

    return Promise.resolve(ownedDebitCards.sort(compareByCreationThenId))
  }
}

function compareByCreationThenId(a: DebitCard, b: DebitCard): number {
  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
