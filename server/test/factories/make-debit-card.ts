import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { DebitCard, DebitCardProps } from '@domain/account/enterprise/entities/debit-card'

export function makeDebitCard(override: Partial<DebitCardProps> = {}, id?: UniqueEntityID): DebitCard {
  return DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank', ...override }, id)
}
