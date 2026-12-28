import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { RefundDateOutOfRangeError } from '@domain/transaction/application/use-cases/errors/refund-date-out-of-range-error'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { TransactionNotRefundableError } from '@domain/transaction/application/use-cases/errors/transaction-not-refundable-error'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { RegisterRefundUseCase } from '@domain/transaction/application/use-cases/register-refund'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let usersRepository: InMemoryUsersRepository
let accountsRepository: InMemoryAccountsRepository
let invoicesRepository: InMemoryInvoicesRepository
let clock: FakeClock
let sut: RegisterRefundUseCase

describe('Registrar estorno', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    usersRepository = new InMemoryUsersRepository()
    accountsRepository = new InMemoryAccountsRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    sut = new RegisterRefundUseCase(
      transactionsRepository,
      refundsRepository,
      usersRepository,
      clock,
      new InMemoryUnitOfWork(),
      accountsRepository,
      invoicesRepository,
    )


    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await transactionsRepository.create(
      makeTransaction(
        { ownerId, type: TransactionType.Expense, amount: Money.fromCents(10000), date: LocalDate.parse('2026-12-10'), status: TransactionStatus.Settled },
        new UniqueEntityID('expense-1'),
      ),
    )
  })

  function registerRefund(amountInCents: number, transactionId = 'expense-1', userId = 'owner-a', date = '2026-12-12') {
    return sut.execute({ transactionId, ownerId: userId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) })
  }

  it('deve registrar o estorno com a data, o valor e a transação estornada, do dono da transação (RN-0095, RN-0096, RN-0128)', async () => {
    const result = await registerRefund(6000)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.refund.transactionId.toString()).toBe('expense-1')
      expect(result.value.refund.amount.amountInCents).toBe(6000)
      expect(result.value.refund.date.toString()).toBe('2026-12-12')
    }
    expect(refundsRepository.items).toHaveLength(1)
    expect(refundsRepository.items[0].ownerId.toString()).toBe('owner-a')
  })

  async function addCardExpense(): Promise<void> {
    const accountId = new UniqueEntityID('credit-card')

    await accountsRepository.create(makeCreditCardAccount({ ownerId }, accountId))
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }))
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, amount: Money.fromCents(10000), date: LocalDate.parse('2026-12-01') }, new UniqueEntityID('card-expense')),
    )
  }

  it('deve abrir a Fatura cujo período contém a data do estorno quando ela ainda não existe (RN-0058)', async () => {
    await addCardExpense()

    const result = await registerRefund(6000, 'card-expense', 'owner-a', '2026-12-12')

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(2)
    expect(invoicesRepository.items[1].period.contains(LocalDate.parse('2026-12-12'))).toBe(true)
  })

  it('não deve abrir Fatura quando o estorno é recusado (RN-0058, RN-0098)', async () => {
    await addCardExpense()

    const result = await registerRefund(10001, 'card-expense', 'owner-a', '2026-12-12')

    expect(result.isLeft()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(1)
  })

  it('deve aceitar estornos de 60,00 e 40,00 numa despesa de 100,00 e recusar um terceiro de 0,01 (RN-0098)', async () => {
    const first = await registerRefund(6000)
    const second = await registerRefund(4000)

    const third = await registerRefund(1)

    expect(first.isRight()).toBe(true)
    expect(second.isRight()).toBe(true)
    expect(third.isLeft()).toBe(true)
    if (third.isLeft()) {
      expect(third.value).toBeInstanceOf(RefundsExceedTransactionAmountError)
    }

    expect(refundsRepository.items).toHaveLength(2)
  })

  it('deve aceitar o estorno total da despesa (RN-0095, RN-0098)', async () => {
    const result = await registerRefund(10000)

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar o estorno único que ultrapassa o valor da despesa em um centavo (RN-0098)', async () => {
    const result = await registerRefund(10001)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(RefundsExceedTransactionAmountError)
    }
    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve recusar o estorno de uma "Receita" (RN-0095)', async () => {
    await transactionsRepository.create(
      makeTransaction({ ownerId, type: TransactionType.Income, status: TransactionStatus.Settled }, new UniqueEntityID('income-1')),
    )

    const result = await registerRefund(100, 'income-1')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionNotRefundableError)
    }
    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve recusar o estorno de uma "Transferência" (RN-0095)', async () => {
    await transactionsRepository.create(makeTransfer({ ownerId, status: TransactionStatus.Settled }, new UniqueEntityID('transfer-1')))

    const result = await registerRefund(100, 'transfer-1')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionNotRefundableError)
    }
  })

  it('deve recusar o estorno de uma despesa "Prevista" (RN-0097)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, status: TransactionStatus.Planned }, new UniqueEntityID('planned-1')))

    const result = await registerRefund(100, 'planned-1')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionStatusConflictError)
    }
    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve lançar InvariantError quando o valor do estorno é zero', async () => {
    await expect(registerRefund(0)).rejects.toThrow(InvariantError)

    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await registerRefund(100, 'missing-transaction')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando a transação é de outro usuário, sem registrar o estorno (RN-0010, RN-0011)', async () => {
    const result = await registerRefund(100, 'expense-1', 'owner-b')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve aceitar o estorno com a mesma data da despesa (RN-0215)', async () => {
    const result = await registerRefund(100, 'expense-1', 'owner-a', '2026-12-10')

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar o estorno com data um dia anterior à da despesa, sem registrá-lo (RN-0215)', async () => {
    const result = await registerRefund(100, 'expense-1', 'owner-a', '2026-12-09')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(RefundDateOutOfRangeError)
    }
    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve aceitar o estorno com a data atual do fuso do usuário (RN-0215, RN-0129)', async () => {
    const result = await registerRefund(100, 'expense-1', 'owner-a', '2026-12-17')

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar o estorno com data futura, sem registrá-lo (RN-0215)', async () => {
    const result = await registerRefund(100, 'expense-1', 'owner-a', '2026-12-18')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(RefundDateOutOfRangeError)
    }
    expect(refundsRepository.items).toHaveLength(0)
  })

  it('deve recusar a data do dia seguinte quando já é esse dia em UTC, mas não no fuso do usuário (RN-0215, RN-0129)', async () => {
    clock.setNow(new Date('2026-12-18T01:30:00Z'))

    const result = await registerRefund(100, 'expense-1', 'owner-a', '2026-12-18')

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(RefundDateOutOfRangeError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe ao validar a data', async () => {
    usersRepository.items.length = 0

    const result = await registerRefund(100)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
