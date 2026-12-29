import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Money } from '@core/value-objects/money'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'
import { makeGoal } from '@tests/factories/make-goal'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const otherAccountId = new UniqueEntityID('account-2')

let accountsRepository: InMemoryAccountsRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let sut: GoalProgressCalculator

describe('GoalProgressCalculator', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository())
    sut = new GoalProgressCalculator(accountsRepository, {
      transactionsRepository,
      refundsRepository,
      balanceAdjustmentsRepository,
      invoicePaymentsRepository,
    })

    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(10000) }, accountId))
  })

  it('deve usar o saldo inicial quando a conta vinculada não tem lançamentos (RN-0074, RN-0021)', async () => {
    const progress = await sut.calculate(makeGoal({ ownerId, accountId, targetAmount: Money.fromCents(40000) }))

    expect(progress.balance.amountInCents).toBe(10000)
    expect(progress.percentage).toBe(25)
  })

  it('deve compor o saldo com transações, transferências, estornos, ajustes e pagamentos de fatura da conta vinculada (RN-0074, RN-0021)', async () => {
    const expense = makeTransaction({ ownerId, accountId, amount: Money.fromCents(3000) })

    await transactionsRepository.create(expense)
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, type: TransactionType.Income, amount: Money.fromCents(20000) }))
    await transactionsRepository.create(makeTransfer({ ownerId, accountId: otherAccountId, destinationAccountId: accountId, amount: Money.fromCents(5000) }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: expense.id, amount: Money.fromCents(1000) }))
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId, amount: Money.fromCents(-500) }))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId, amount: Money.fromCents(2500) }))

    const progress = await sut.calculate(makeGoal({ ownerId, accountId, targetAmount: Money.fromCents(60000) }))

    expect(progress.balance.amountInCents).toBe(10000 - 3000 + 20000 + 5000 + 1000 - 500 - 2500)
    expect(progress.percentage).toBe(50)
  })

  it('deve ignorar as transações "Previstas" e as de outra conta (RN-0074, RN-0050)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, type: TransactionType.Income, status: TransactionStatus.Planned }))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: otherAccountId, type: TransactionType.Income }))

    const progress = await sut.calculate(makeGoal({ ownerId, accountId }))

    expect(progress.balance.amountInCents).toBe(10000)
  })

  it('deve lançar InvariantError quando a conta vinculada é de grupo "Cartão de Crédito", que não tem saldo (RN-0125, RN-0022)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, otherAccountId))

    await expect(sut.calculate(makeGoal({ ownerId, accountId: otherAccountId }))).rejects.toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando a conta vinculada não existe', async () => {
    await expect(sut.calculate(makeGoal({ ownerId }))).rejects.toThrow(InvariantError)
  })
})
