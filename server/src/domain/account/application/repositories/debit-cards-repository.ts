import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export abstract class DebitCardsRepository {
  abstract create(debitCard: DebitCard): Promise<void>
  abstract save(debitCard: DebitCard): Promise<void>
  abstract delete(debitCard: DebitCard): Promise<void>
  abstract findById(id: string): Promise<DebitCard | null>
  abstract findByOwnerIdAndName(ownerId: string, name: string): Promise<DebitCard | null>
  abstract existsByAccountId(accountId: string): Promise<boolean>
  abstract findManyByOwnerId(ownerId: string): Promise<DebitCard[]>
}
