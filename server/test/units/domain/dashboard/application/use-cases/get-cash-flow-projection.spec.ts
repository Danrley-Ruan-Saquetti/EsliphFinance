import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { GetCashFlowProjectionUseCase } from '@domain/dashboard/application/use-cases/get-cash-flow-projection'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const checkingId = new UniqueEntityID('checking')
const savingsId = new UniqueEntityID('savings')
const archivedId = new UniqueEntityID('archived')
const creditCardId = new UniqueEntityID('credit-card')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')
const UNCHANGED = [100000, 100000, 100000, 100000, 100000, 100000]

let accountsRepository: InMemoryAccountsRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let invoicesRepository: InMemoryInvoicesRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: GetCashFlowProjectionUseCase

describe('Consultar projeção de fluxo de caixa', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)

    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    const invoiceTotalsRepository = new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository)

    sut = new GetCashFlowProjectionUseCase(
      accountsRepository,
      transactionsRepository,
      { transactionsRepository, refundsRepository, balanceAdjustmentsRepository: new InMemoryBalanceAdjustmentsRepository(), invoicePaymentsRepository },
      invoicesRepository,
      { invoiceTotalsRepository, invoicePaymentsRepository, recurrencesRepository },
      usersRepository,
      clock,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(100000) }, checkingId))
    await accountsRepository.create(makeAccount({ ownerId }, savingsId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(7000), archivedAt: new Date() }, archivedId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, creditCardId))
  })

  async function addPlanned(amountInCents: number, date: string, type = TransactionType.Expense, accountId = checkingId): Promise<void> {
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, type, status: TransactionStatus.Planned, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) }),
    )
  }

  async function addInvoice(start: string, closingDate: string, dueDate: string, amountInCents: number): Promise<void> {
    const period = InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })

    await invoicesRepository.create(makeInvoice({ ownerId, accountId: creditCardId, period, dueDate: LocalDate.parse(dueDate) }))
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId: creditCardId, status: TransactionStatus.Planned, amount: Money.fromCents(amountInCents), date: period.start }),
    )
  }

  async function payInvoice(referenceDate: string, amountInCents: number): Promise<void> {
    await invoicePaymentsRepository.create(
      makeInvoicePayment({
        ownerId,
        creditCardAccountId: creditCardId,
        accountId: checkingId,
        invoiceReferenceDate: LocalDate.parse(referenceDate),
        amount: Money.fromCents(amountInCents),
      }),
    )
  }

  async function projectedInCents(): Promise<number[]> {
    const result = await sut.execute({ ownerId: OWNER_ID })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.months.map(({ projectedBalance }) => projectedBalance.amountInCents)
  }

  it('deve partir do saldo consolidado e cobrir o mês corrente e os 5 seguintes (RN-0206, RN-0207)', async () => {
    const result = await sut.execute({ ownerId: OWNER_ID })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.consolidatedBalance.amountInCents).toBe(100000)
      expect(result.value.months.map(({ month }) => month.toString())).toEqual(['2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01'])
      expect(result.value.months.map(({ projectedBalance }) => projectedBalance.amountInCents)).toEqual(UNCHANGED)
    }
  })

  it('deve acumular as "Previstas" no mês da data, ignorando as posteriores ao sexto mês (RN-0079, RN-0206)', async () => {
    await addPlanned(1000, '2026-12-31')
    await addPlanned(5000, '2027-01-01', TransactionType.Income)
    await addPlanned(200, '2027-05-31')
    await addPlanned(99999, '2027-06-01')

    const projected = await projectedInCents()

    expect(projected).toEqual([99000, 104000, 104000, 104000, 104000, 103800])
  })

  it('deve somar no mês corrente a "Prevista" com data que já passou (RN-0079)', async () => {
    await addPlanned(1000, '2026-10-05')

    const projected = await projectedInCents()

    expect(projected).toEqual([99000, 99000, 99000, 99000, 99000, 99000])
  })

  it('deve incluir a ocorrência calculada que não está gravada (RN-0079, RN-0204)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, accountId: checkingId, amount: Money.fromCents(100), startDate: LocalDate.parse('2026-12-20') }),
    )

    const projected = await projectedInCents()

    expect(transactionsRepository.items).toHaveLength(0)
    expect(projected).toEqual([100000, 99900, 99800, 99700, 99600, 99500])
  })

  it('deve somar no mês corrente a ocorrência não gravada com data anterior a ele (RN-0079, RN-0204)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({
        ownerId,
        accountId: checkingId,
        amount: Money.fromCents(100),
        startDate: LocalDate.parse('2026-10-20'),
        endDate: LocalDate.parse('2026-11-20'),
      }),
    )

    const projected = await projectedInCents()

    expect(projected).toEqual([99900, 99900, 99900, 99900, 99900, 99900])
  })

  it('deve anular a transferência entre duas contas somadas, gravada ou calculada (RN-0079, RN-0207)', async () => {
    const template = { accountId: checkingId, destinationAccountId: savingsId, amount: Money.fromCents(300) }

    await transactionsRepository.create(makeTransfer({ ownerId, ...template, status: TransactionStatus.Planned }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, ...template, type: TransactionType.Transfer, categoryId: null }))

    const projected = await projectedInCents()

    expect(projected).toEqual(UNCHANGED)
  })

  it('deve contar só o lado da conta somada na transferência para a conta arquivada (RN-0077, RN-0207)', async () => {
    await transactionsRepository.create(
      makeTransfer({ ownerId, accountId: checkingId, destinationAccountId: archivedId, amount: Money.fromCents(300), status: TransactionStatus.Planned }),
    )
    await addPlanned(5000, '2026-12-20', TransactionType.Expense, archivedId)

    const projected = await projectedInCents()

    expect(projected).toEqual([99700, 99700, 99700, 99700, 99700, 99700])
  })

  it('deve sair com o saldo devedor da fatura no vencimento, sem contar a compra do cartão à parte (RN-0208, RN-0209)', async () => {
    await addInvoice('2026-12-04', '2027-01-03', '2027-01-10', 4000)
    await payInvoice('2026-12-04', 1000)

    const projected = await projectedInCents()

    expect(projected).toEqual([99000, 96000, 96000, 96000, 96000, 96000])
  })

  it('deve contar uma vez a dívida vencida que passou para a fatura seguinte (RN-0094, RN-0208)', async () => {
    await addInvoice('2026-11-04', '2026-12-03', '2026-12-10', 4000)
    await addInvoice('2026-12-04', '2027-01-03', '2027-01-10', 500)

    const projected = await projectedInCents()

    expect(projected).toEqual([100000, 95500, 95500, 95500, 95500, 95500])
  })

  it('deve sair no mês corrente a fatura vencida neste mês que não tem seguinte (RN-0208)', async () => {
    await addInvoice('2026-11-04', '2026-12-03', '2026-12-10', 4000)

    const projected = await projectedInCents()

    expect(projected).toEqual([96000, 96000, 96000, 96000, 96000, 96000])
  })

  it('deve deixar fora a fatura vencida antes do mês corrente que não tem seguinte (RN-0206, RN-0208)', async () => {
    await addInvoice('2026-10-04', '2026-11-03', '2026-11-10', 4000)

    const projected = await projectedInCents()

    expect(projected).toEqual(UNCHANGED)
  })

  it('deve não somar entrada quando o pagamento supera o total da fatura (RN-0208)', async () => {
    await addInvoice('2026-12-04', '2027-01-03', '2027-01-10', 4000)
    await payInvoice('2026-12-04', 5000)

    const projected = await projectedInCents()

    expect(projected).toEqual([95000, 95000, 95000, 95000, 95000, 95000])
  })

  it('deve sair com a fatura da conta de cartão arquivada (RN-0208)', async () => {
    await accountsRepository.save(makeCreditCardAccount({ ownerId, archivedAt: new Date() }, creditCardId))
    await addInvoice('2026-12-04', '2027-01-03', '2027-01-10', 4000)

    const projected = await projectedInCents()

    expect(projected).toEqual([100000, 96000, 96000, 96000, 96000, 96000])
  })

  it('deve usar o mês corrente do fuso do usuário (RN-0129)', async () => {
    clock.setNow(new Date('2027-01-01T02:00:00Z'))

    const result = await sut.execute({ ownerId: OWNER_ID })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.months[0].month.toString()).toBe('2026-12-01')
    }
  })

  it('deve ignorar os lançamentos de outro usuário (RN-0010, RN-0011)', async () => {
    const otherOwnerId = new UniqueEntityID('owner-b')

    await transactionsRepository.create(makeTransaction({ ownerId: otherOwnerId, status: TransactionStatus.Planned }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId: otherOwnerId }))

    const projected = await projectedInCents()

    expect(projected).toEqual(UNCHANGED)
  })

  it('deve retornar ResourceNotFoundError quando o usuário não existe (RN-0010)', async () => {
    const result = await sut.execute({ ownerId: 'owner-x' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
