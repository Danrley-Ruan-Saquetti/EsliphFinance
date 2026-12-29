import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { GetConsolidatedBalanceUseCase } from '@domain/dashboard/application/use-cases/get-consolidated-balance'
import { calculateSettledBalance } from '@domain/transaction/application/use-cases/calculate-account-balance'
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
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const checkingId = new UniqueEntityID('checking')
const savingsId = new UniqueEntityID('savings')
const cardId = new UniqueEntityID('card')
const archivedId = new UniqueEntityID('archived')
const ARCHIVED_AT = new Date('2026-12-17T15:00:00Z')

let accountsRepository: InMemoryAccountsRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let sut: GetConsolidatedBalanceUseCase

describe('Consultar saldo consolidado', () => {
  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository())
    sut = new GetConsolidatedBalanceUseCase(accountsRepository, {
      transactionsRepository,
      refundsRepository,
      balanceAdjustmentsRepository,
      invoicePaymentsRepository,
    })
  })

  async function addDefaultAccount(id: UniqueEntityID, initialBalanceInCents: number): Promise<void> {
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(initialBalanceInCents) }, id))
  }

  async function consolidatedInCents(): Promise<number> {
    const result = await sut.execute({ ownerId: OWNER_ID })

    return result.value.consolidatedBalance.amountInCents
  }

  async function balanceInCents(accountId: UniqueEntityID, initialBalanceInCents: number): Promise<number> {
    const balance = await calculateSettledBalance(
      { transactionsRepository, refundsRepository, balanceAdjustmentsRepository, invoicePaymentsRepository },
      { accountIds: [accountId.toString()], initialBalance: Money.fromCents(initialBalanceInCents) },
    )

    return balance.amountInCents
  }

  it('deve devolver zero quando o usuário não tem contas (RN-0077)', async () => {
    expect(await consolidatedInCents()).toBe(0)
  })

  it('deve somar os saldos das contas "Padrão", inclusive os negativos (RN-0077, RN-0078, RN-0136)', async () => {
    await addDefaultAccount(checkingId, -2500)
    await addDefaultAccount(savingsId, 10001)

    expect(await consolidatedInCents()).toBe(7501)
  })

  it('deve bater com a soma dos saldos das contas, com todas as parcelas do saldo (RN-0077, RN-0021)', async () => {
    const expense = makeTransaction({ ownerId, accountId: checkingId, amount: Money.fromCents(3000) })

    await addDefaultAccount(checkingId, 10000)
    await addDefaultAccount(savingsId, 500)
    await transactionsRepository.create(expense)
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: savingsId, type: TransactionType.Income, amount: Money.fromCents(20000) }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: expense.id, amount: Money.fromCents(1000) }))
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId: savingsId, amount: Money.fromCents(-700) }))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId: checkingId, amount: Money.fromCents(2500) }))

    const consolidated = await consolidatedInCents()
    const checking = await balanceInCents(checkingId, 10000)
    const savings = await balanceInCents(savingsId, 500)

    expect(consolidated).toBe(10000 - 3000 + 1000 - 2500 + 500 + 20000 - 700)
    expect(consolidated).toBe(checking + savings)
  })

  it('deve manter o saldo consolidado quando a transferência é entre contas somadas (RN-0077, RN-0044)', async () => {
    await addDefaultAccount(checkingId, 10000)
    await addDefaultAccount(savingsId, 500)
    await transactionsRepository.create(
      makeTransfer({ ownerId, accountId: checkingId, destinationAccountId: savingsId, amount: Money.fromCents(4000) }),
    )

    expect(await consolidatedInCents()).toBe(10500)
  })

  it('deve deixar as transações previstas fora do saldo consolidado (RN-0077, RN-0050)', async () => {
    await addDefaultAccount(checkingId, 10000)
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: checkingId, status: TransactionStatus.Planned }))

    expect(await consolidatedInCents()).toBe(10000)
  })

  it('deve deixar a conta de cartão fora da soma (RN-0077, RN-0022)', async () => {
    await addDefaultAccount(checkingId, 10000)
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, cardId))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: cardId, amount: Money.fromCents(3000) }))

    expect(await consolidatedInCents()).toBe(10000)
  })

  it('deve deixar a conta arquivada fora da soma, e contar só o lado ativo da transferência com ela (RN-0077)', async () => {
    await addDefaultAccount(checkingId, 10000)
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(700), archivedAt: ARCHIVED_AT }, archivedId))
    await transactionsRepository.create(
      makeTransfer({ ownerId, accountId: archivedId, destinationAccountId: checkingId, amount: Money.fromCents(300) }),
    )

    expect(await consolidatedInCents()).toBe(10300)
  })

  it('deve ignorar as contas de outro usuário (RN-0010, RN-0011)', async () => {
    await addDefaultAccount(checkingId, 10000)
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId, initialBalance: Money.fromCents(99999) }, savingsId))
    await transactionsRepository.create(makeTransaction({ ownerId: otherOwnerId, accountId: savingsId }))

    expect(await consolidatedInCents()).toBe(10000)
  })
})
