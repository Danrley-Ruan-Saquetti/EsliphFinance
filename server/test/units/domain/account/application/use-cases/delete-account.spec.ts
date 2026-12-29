import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { DeleteAccountResponse, DeleteAccountUseCase } from '@domain/account/application/use-cases/delete-account'
import { AccountHasLinkedRecordsError } from '@domain/account/application/use-cases/errors/account-has-linked-records-error'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeGoal } from '@tests/factories/make-goal'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const START_DATE = LocalDate.parse('2026-12-10')

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const otherAccountId = new UniqueEntityID('account-2')
const creditCardId = new UniqueEntityID('credit-card')
const recurrenceId = new UniqueEntityID('recurrence-1')

let accountsRepository: InMemoryAccountsRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let invoicesRepository: InMemoryInvoicesRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let debitCardsRepository: InMemoryDebitCardsRepository
let goalsRepository: InMemoryGoalsRepository
let unitOfWork: RecordingUnitOfWork
let sut: DeleteAccountUseCase

describe('Excluir conta', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    debitCardsRepository = new InMemoryDebitCardsRepository()
    goalsRepository = new InMemoryGoalsRepository()
    unitOfWork = new RecordingUnitOfWork()

    sut = new DeleteAccountUseCase(
      accountsRepository,
      transactionsRepository,
      recurrencesRepository,
      invoicePaymentsRepository,
      balanceAdjustmentsRepository,
      debitCardsRepository,
      goalsRepository,
      invoicesRepository,
      unitOfWork,
    )

    await accountsRepository.create(makeAccount({ ownerId }, accountId))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Inter' }, otherAccountId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, creditCardId))
  })

  function deleteAccount(id = 'account-1', owner = 'owner-a'): Promise<DeleteAccountResponse> {
    return sut.execute({ accountId: id, ownerId: owner })
  }

  function storedIds(): string[] {
    return accountsRepository.items.map(({ id }) => id.toString())
  }

  function expectRefusal(result: DeleteAccountResponse, reason: string): void {
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountHasLinkedRecordsError)
      expect(result.value.message).toContain(reason)
      expect(result.value.message).toContain('ela pode ser arquivada')
    }

    expect(storedIds()).toEqual(['account-1', 'account-2', 'credit-card'])
  }

  it('deve remover só a conta sem vínculos do próprio usuário (RN-0010, RN-0024)', async () => {
    const result = await deleteAccount()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['account-2', 'credit-card'])
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve remover a conta arquivada sem vínculos (RN-0024)', async () => {
    accountsRepository.items[0].archive(new Date('2026-12-01T12:00:00Z'))

    const result = await deleteAccount()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['account-2', 'credit-card'])
  })

  it('deve remover a conta quando os vínculos são todos de outra conta (RN-0024)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: otherAccountId }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId: otherAccountId }))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId: otherAccountId, creditCardAccountId: creditCardId }))
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId: otherAccountId }))
    await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: otherAccountId }))
    await goalsRepository.create(makeGoal({ ownerId, accountId: otherAccountId }))

    const result = await deleteAccount()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['account-2', 'credit-card'])
    expect(recurrencesRepository.items).toHaveLength(1)
  })

  it.each([TransactionStatus.Settled, TransactionStatus.Planned])('deve recusar a conta com transação na situação "%s" (RN-0024)', async status => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, status }))

    expectRefusal(await deleteAccount(), 'transações vinculadas')
  })

  it.each([
    ['origem', { accountId, destinationAccountId: otherAccountId }],
    ['destino', { accountId: otherAccountId, destinationAccountId: accountId }],
  ])('deve recusar a conta de %s de uma transferência (RN-0024, RN-0044)', async (_, accounts) => {
    await transactionsRepository.create(makeTransfer({ ownerId, ...accounts }))

    expectRefusal(await deleteAccount(), 'transações vinculadas')
  })

  it.each([
    ['conta', { accountId }],
    ['conta de destino', { accountId: otherAccountId, destinationAccountId: accountId }],
  ])('deve recusar a %s usada só pelas ocorrências não gravadas de uma repetição (RN-0024, RN-0204)', async (_, accounts) => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, ...accounts }))

    expectRefusal(await deleteAccount(), 'transações vinculadas')
    expect(recurrencesRepository.items).toHaveLength(1)
  })

  it('deve remover junto a repetição sem nenhuma ocorrência nem transação (RN-0024)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: START_DATE, endDate: START_DATE }))

    const result = await deleteAccount()

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['account-2', 'credit-card'])
    expect(recurrencesRepository.items).toHaveLength(0)
  })

  it('deve recusar a conta com pagamento de fatura debitado nela (RN-0024)', async () => {
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId, creditCardAccountId: creditCardId }))

    expectRefusal(await deleteAccount(), 'pagamentos de fatura vinculados')
  })

  it('deve recusar a conta de cartão com pagamento de uma fatura dela, preservando a fatura (RN-0024)', async () => {
    await invoicesRepository.create(makeInvoice({ ownerId, accountId: creditCardId }))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, accountId, creditCardAccountId: creditCardId }))

    expectRefusal(await deleteAccount('credit-card'), 'pagamentos de fatura vinculados')
    expect(invoicesRepository.items).toHaveLength(1)
  })

  it('deve recusar a conta com ajuste de saldo (RN-0024)', async () => {
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId }))

    expectRefusal(await deleteAccount(), 'ajustes de saldo vinculados')
  })

  it.each([undefined, new Date('2026-12-01T12:00:00Z')])('deve recusar a conta com cartão de débito, arquivado em %s (RN-0024)', async archivedAt => {
    await debitCardsRepository.create(makeDebitCard({ ownerId, accountId, archivedAt }))

    expectRefusal(await deleteAccount(), 'cartões de débito vinculados')
  })

  it('deve recusar a conta com meta (RN-0024)', async () => {
    await goalsRepository.create(makeGoal({ ownerId, accountId }))

    expectRefusal(await deleteAccount(), 'uma meta vinculada')
  })

  it('deve remover a conta de cartão com as suas faturas sem lançamento nem pagamento, mantendo as de outra conta (RN-0024)', async () => {
    const otherInvoice = makeInvoice({ ownerId })

    await invoicesRepository.create(makeInvoice({ ownerId, accountId: creditCardId }))
    await invoicesRepository.create(otherInvoice)

    const result = await deleteAccount('credit-card')

    expect(result.isRight()).toBe(true)
    expect(storedIds()).toEqual(['account-1', 'account-2'])
    expect(invoicesRepository.items).toEqual([otherInvoice])
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await deleteAccount('conta-inexistente')

    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a conta de outro usuário e mantê-la (RN-0010, RN-0011)', async () => {
    const result = await deleteAccount('account-1', 'owner-b')

    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(storedIds()).toContain('account-1')
  })

  it('deve recusar, de forma provisória, a conta cuja repetição sem ocorrências é a de uma transação levada para outra conta (DA-0034)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: START_DATE, endDate: START_DATE }, recurrenceId))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: otherAccountId, recurrenceId }))

    expectRefusal(await deleteAccount(), 'transação de outra conta')
    expect(recurrencesRepository.items).toHaveLength(1)
  })
})
