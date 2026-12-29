import { Account } from '@domain/account/enterprise/entities/account'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class AccountPresenter {
  static toHTTP(account: Account) {
    const { initialBalance, creditCardTerms } = account

    return {
      id: account.id.toString(),
      groupId: account.groupId.toString(),
      name: account.name,
      icon: account.icon,
      color: account.color,
      initialBalance: initialBalance && MoneyPresenter.toHTTP(initialBalance),
      creditCard: creditCardTerms && {
        limit: MoneyPresenter.toHTTP(creditCardTerms.limit),
        closingDay: creditCardTerms.closingDay,
        dueDay: creditCardTerms.dueDay,
      },
      archivedAt: account.archivedAt?.toISOString() ?? null,
      createdAt: account.createdAt.toISOString(),
    }
  }
}
