import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { BalanceRepositories } from '@domain/transaction/application/use-cases/calculate-account-balance'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'

export function makeGoalProgressCalculator(accountsRepository: AccountsRepository, override: Partial<BalanceRepositories> = {}): GoalProgressCalculator {
  const transactionsRepository = new InMemoryTransactionsRepository()

  return new GoalProgressCalculator(accountsRepository, {
    transactionsRepository,
    refundsRepository: new InMemoryRefundsRepository(transactionsRepository),
    balanceAdjustmentsRepository: new InMemoryBalanceAdjustmentsRepository(),
    invoicePaymentsRepository: new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository()),
    ...override,
  })
}
