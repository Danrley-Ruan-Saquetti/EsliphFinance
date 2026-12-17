import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export class DebitCardPresenter {
  static toHTTP(debitCard: DebitCard) {
    return {
      id: debitCard.id.toString(),
      accountId: debitCard.accountId.toString(),
      name: debitCard.name,
      createdAt: debitCard.createdAt.toISOString(),
    }
  }
}
