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
  { transactionsRepository, refundsRepository, balanceAdjustmentsRepository, invoicePaymentsRepository }: BalanceRepositories,
  { accountId, initialBalance, plannedUntil }: AccountBalanceInput,
): Promise<AccountBalance> {
  const totals = await transactionsRepository.sumSignedAmountsByAccountId(accountId, plannedUntil)
  const refunded = await refundsRepository.sumAmountsByAccountId(accountId)
  const adjusted = await balanceAdjustmentsRepository.sumAmountsByAccountId(accountId)
  const paidInvoices = await invoicePaymentsRepository.sumAmountsByAccountId(accountId)
  const balance = initialBalance.add(totals.settled).add(refunded).add(adjusted).subtract(paidInvoices)

  return { balance, projectedBalance: balance.add(totals.plannedUntil) }
}
