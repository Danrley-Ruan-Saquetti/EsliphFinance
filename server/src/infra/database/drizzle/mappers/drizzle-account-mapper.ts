import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { Account } from '@domain/account/enterprise/entities/account'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'
import { accounts } from '@infra/database/drizzle/schemas'

type AccountRecord = typeof accounts.$inferSelect

export class DrizzleAccountMapper {
  static toDomain(record: AccountRecord): Account {
    return Account.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        groupId: new UniqueEntityID(record.groupId),
        name: record.name,
        icon: record.icon,
        color: record.color,
        initialBalance: record.initialBalance === null ? null : Money.fromCents(record.initialBalance),
        creditCardTerms: DrizzleAccountMapper.toCreditCardTerms(record),
        archivedAt: record.archivedAt ?? undefined,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(account: Account): typeof accounts.$inferInsert {
    const creditCardTerms = account.creditCardTerms

    return {
      id: account.id.toString(),
      ownerId: account.ownerId.toString(),
      groupId: account.groupId.toString(),
      name: account.name,
      icon: account.icon,
      color: account.color,
      initialBalance: account.initialBalance?.amountInCents ?? null,
      creditLimit: creditCardTerms?.limit.amountInCents ?? null,
      closingDay: creditCardTerms?.closingDay ?? null,
      dueDay: creditCardTerms?.dueDay ?? null,
      archivedAt: account.archivedAt ?? null,
      createdAt: account.createdAt,
    }
  }

  private static toCreditCardTerms({ creditLimit, closingDay, dueDay }: AccountRecord): CreditCardTerms | null {
    if (creditLimit === null || closingDay === null || dueDay === null) {
      return null
    }

    return CreditCardTerms.create({ limit: Money.fromCents(creditLimit), closingDay, dueDay })
  }
}
