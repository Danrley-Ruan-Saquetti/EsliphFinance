import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'

export interface BalanceRepositories {
  transactionsRepository: TransactionsRepository
  refundsRepository: RefundsRepository
  balanceAdjustmentsRepository: BalanceAdjustmentsRepository
  invoicePaymentsRepository: InvoicePaymentsRepository
}

export interface SettledBalanceInput {
  accountIds: string[]
  initialBalance: Money
}

export interface AccountBalanceInput {
  accountId: string
  initialBalance: Money
  plannedUntil: LocalDate
}

export interface AccountBalance {
  balance: Money
  projectedBalance: Money
}

export async function calculateAccountBalance(
  repositories: BalanceRepositories,
  { accountId, initialBalance, plannedUntil }: AccountBalanceInput,
): Promise<AccountBalance> {
  const totals = await repositories.transactionsRepository.sumSignedAmountsByAccountId(accountId, plannedUntil)
  const balance = await composeBalance(repositories, { accountIds: [accountId], initialBalance }, totals.settled)

  return { balance, projectedBalance: balance.add(totals.plannedUntil) }
}

export async function calculateSettledBalance(repositories: BalanceRepositories, input: SettledBalanceInput): Promise<Money> {
  const settled = await repositories.transactionsRepository.sumSettledAmountsByAccountIds(input.accountIds)

  return composeBalance(repositories, input, settled)
}

async function composeBalance(
  { refundsRepository, balanceAdjustmentsRepository, invoicePaymentsRepository }: BalanceRepositories,
  { accountIds, initialBalance }: SettledBalanceInput,
  settled: Money,
): Promise<Money> {
  const refunded = await refundsRepository.sumAmountsByAccountIds(accountIds)
  const adjusted = await balanceAdjustmentsRepository.sumAmountsByAccountIds(accountIds)
  const paidInvoices = await invoicePaymentsRepository.sumAmountsByAccountIds(accountIds)

  return initialBalance.add(settled).add(refunded).add(adjusted).subtract(paidInvoices)
}
