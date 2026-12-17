import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { Account, AccountProps } from '@domain/account/enterprise/entities/account'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'

export function makeAccount(override: Partial<AccountProps> = {}, id?: UniqueEntityID): Account {
  return Account.create(
    {
      ownerId: new UniqueEntityID(),
      groupId: new UniqueEntityID(),
      name: 'Nubank',
      icon: 'bank',
      color: '#8a05be',
      initialBalance: Money.zero(),
      creditCardTerms: null,
      ...override,
    },
    id,
  )
}

export function makeCreditCardAccount(override: Partial<AccountProps> = {}, id?: UniqueEntityID): Account {
  return makeAccount(
    {
      name: 'Nubank Cartão',
      initialBalance: null,
      creditCardTerms: CreditCardTerms.create({ limit: Money.fromCents(500000), closingDay: 3, dueDay: 10 }),
      ...override,
    },
    id,
  )
}
