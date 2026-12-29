import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { ListInvoicesUseCase } from '@domain/invoice/application/use-cases/list-invoices'
import { InvoiceSummary } from '@domain/invoice/application/use-cases/summarize-invoices'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('credit-card')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

let invoicesRepository: InMemoryInvoicesRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let accountsRepository: InMemoryAccountsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: ListInvoicesUseCase

describe('Listar faturas', () => {
  beforeEach(async () => {
    invoicesRepository = new InMemoryInvoicesRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    accountsRepository = new InMemoryAccountsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)

    const invoiceTotalsRepository = new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository)

    sut = new ListInvoicesUseCase(
      invoicesRepository,
      invoiceTotalsRepository,
      accountsRepository,
      usersRepository,
      clock,
      invoicePaymentsRepository,
      recurrencesRepository,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, accountId))
  })

  async function addDecemberAndJanuaryInvoices(): Promise<void> {
    const januaryPeriod = InvoicePeriod.create({ start: LocalDate.parse('2026-12-04'), closingDate: LocalDate.parse('2027-01-03') })

    await invoicesRepository.create(makeInvoice({ ownerId, accountId }, new UniqueEntityID('december')))
    await invoicesRepository.create(
      makeInvoice({ ownerId, accountId, period: januaryPeriod, dueDate: LocalDate.parse('2027-01-10') }, new UniqueEntityID('january')),
    )
  }

  async function addPurchaseInThreeInstallments(): Promise<void> {
    const account = accountsRepository.items[0]
    const recurrence = Recurrence.create({ ownerId, type: RecurrenceType.Installments, installmentCount: 3 })

    for (const entry of recurrence.planInstallments(Money.fromCents(10000), LocalDate.parse('2026-12-10'))) {
      await findOrOpenInvoice(invoicesRepository, account, entry.date)
      await transactionsRepository.create(makeTransaction({ ownerId, accountId, ...entry }))
    }
  }

  async function changeInvoiceDays(closingDay: number, dueDay: number): Promise<void> {
    const updateAccount = new UpdateAccountUseCase(
      accountsRepository,
      new InMemoryAccountGroupsRepository(),
      usersRepository,
      clock,
      invoicesRepository,
      transactionsRepository,
      new InMemoryUnitOfWork(),
      invoicePaymentsRepository,
    )

    await updateAccount.execute({ accountId: 'credit-card', ownerId: 'owner-a', closingDay, dueDay })
  }

  async function payInvoice(invoiceId: string, amountInCents: number): Promise<void> {
    const invoice = await invoicesRepository.findById(invoiceId)

    await invoicePaymentsRepository.create(
      makeInvoicePayment({
        ownerId,
        creditCardAccountId: accountId,
        invoiceReferenceDate: invoice?.period.middleDate,
        accountId: new UniqueEntityID('checking'),
        amount: Money.fromCents(amountInCents),
      }),
    )
  }

  async function listInvoices(): Promise<InvoiceSummary[]> {
    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'owner-a' })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.invoices
  }

  it('deve listar as Faturas da Conta da mais recente para a mais antiga, com o valor total e a situação de cada uma (RN-0054, RN-0055)', async () => {
    await addDecemberAndJanuaryInvoices()
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(1000), date: LocalDate.parse('2026-12-03') }))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(2500), date: LocalDate.parse('2026-12-04') }))

    const invoices = await listInvoices()

    expect(invoices.map(({ invoice }) => invoice.id.toString())).toEqual(['january', 'december'])
    expect(invoices.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([3500, 1000])
    expect(invoices.map(({ status }) => status)).toEqual([InvoiceStatus.Open, InvoiceStatus.Closed])
  })

  it('deve listar com valor total zero a Fatura que ficou sem lançamentos (RN-0054, RN-0093)', async () => {
    await addDecemberAndJanuaryInvoices()

    const invoices = await listInvoices()

    expect(invoices.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([0, 0])
  })

  it('deve somar em cada Fatura as ocorrências não gravadas que caem no seu período, além do saldo anterior (RN-0053, RN-0094, RN-0204)', async () => {
    await addDecemberAndJanuaryInvoices()
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(1000), startDate: LocalDate.parse('2026-11-03') }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, amount: Money.fromCents(700), startDate: LocalDate.parse('2026-11-03') }))

    const invoices = await listInvoices()

    expect(invoices.map(({ previousBalance }) => previousBalance.amountInCents)).toEqual([1000, 0])
    expect(invoices.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([2000, 1000])
    expect(invoices.map(({ status }) => status)).toEqual([InvoiceStatus.Open, InvoiceStatus.Closed])
  })

  it('deve somar em cada Fatura só a parcela que cai no seu período (RN-0053, RN-0064, RN-0065)', async () => {
    await addPurchaseInThreeInstallments()

    const invoices = await listInvoices()

    expect(invoices.map(({ invoice }) => invoice.period.closingDate.toString())).toEqual(['2027-03-03', '2027-02-03', '2027-01-03'])
    expect(invoices.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([3333, 3333, 3334])
  })

  it('deve manter todas as parcelas e o estorno nas Faturas refeitas pela alteração dos dias da Conta (RN-0058, RN-0182, RN-0213)', async () => {
    await addPurchaseInThreeInstallments()
    await refundsRepository.create(
      makeRefund({ ownerId, transactionId: transactionsRepository.items[0].id, amount: Money.fromCents(1000), date: LocalDate.parse('2026-12-17') }),
    )

    await changeInvoiceDays(20, 27)

    const invoices = await listInvoices()

    expect(invoices.map(({ invoice }) => invoice.period.closingDate.toString())).toEqual(['2027-02-20', '2027-01-20', '2027-01-03'])
    expect(invoices.map(({ totalAmount }) => totalAmount.amountInCents)).toEqual([3333, 3333, 2334])
  })

  it('deve descontar de cada Fatura só os seus pagamentos e manter "Aberta" a que ainda não fechou (RN-0057, RN-0090, RN-0091, RN-0092)', async () => {
    await addDecemberAndJanuaryInvoices()
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(1000), date: LocalDate.parse('2026-12-03') }))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(2500), date: LocalDate.parse('2026-12-04') }))
    await payInvoice('december', 400)
    await payInvoice('january', 2500)

    const invoices = await listInvoices()

    expect(invoices.map(({ paidAmount }) => paidAmount.amountInCents)).toEqual([2500, 400])
    expect(invoices.map(({ amountDue }) => amountDue.amountInCents)).toEqual([600, 600])
    expect(invoices.map(({ status }) => status)).toEqual([InvoiceStatus.Open, InvoiceStatus.PartiallyPaid])
  })

  it('deve levar o saldo devedor da Fatura vencida à "Aberta" gravada na alteração dos dias da Conta (RN-0094, RN-0182)', async () => {
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }, new UniqueEntityID('december')))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(1000), date: LocalDate.parse('2026-12-03') }))

    await changeInvoiceDays(20, 27)

    const invoices = await listInvoices()

    expect(invoices.map(({ invoice }) => invoice.period.closingDate.toString())).toEqual(['2027-01-03', '2026-12-03'])
    expect(invoices.map(({ previousBalance }) => previousBalance.amountInCents)).toEqual([1000, 0])
  })

  it('deve transferir o saldo devedor só à meia-noite do dia seguinte ao vencimento no fuso do usuário (RN-0094, RN-0129)', async () => {
    await addDecemberAndJanuaryInvoices()
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, amount: Money.fromCents(1000), date: LocalDate.parse('2026-12-03') }))

    clock.setNow(new Date('2026-12-11T02:59:00Z'))

    const [onDueDate] = await listInvoices()

    clock.setNow(new Date('2026-12-11T03:00:00Z'))

    const [afterDueDate] = await listInvoices()

    expect(onDueDate.previousBalance.amountInCents).toBe(0)
    expect(afterDueDate.previousBalance.amountInCents).toBe(1000)
  })

  describe('pagamento antecipado de Fatura refeita pela alteração dos dias da Conta', () => {
    beforeEach(async () => {
      await addPurchaseInThreeInstallments()

      const [march, february] = await listInvoices()

      await payInvoice(february.invoice.id.toString(), 3333)
      await payInvoice(march.invoice.id.toString(), 100)
    })

    async function paidByClosingDate(): Promise<[string, number][]> {
      const invoices = await listInvoices()

      return invoices.map(({ invoice, paidAmount }) => [invoice.period.closingDate.toString(), paidAmount.amountInCents])
    }

    async function paidFromChecking(): Promise<number> {
      const paid = await invoicePaymentsRepository.sumAmountsByAccountIds(['checking'])

      return paid.amountInCents
    }

    it('deve levar cada pagamento à Fatura refeita que contém o meio do período da Fatura paga, sem mudar o débito da Conta pagadora (RN-0021, RN-0057, RN-0182)', async () => {
      await changeInvoiceDays(10, 17)

      expect(await paidByClosingDate()).toEqual([
        ['2027-03-10', 100],
        ['2027-02-10', 3333],
        ['2027-01-10', 0],
        ['2027-01-03', 0],
      ])
      expect(await paidFromChecking()).toBe(3433)
    })

    it('deve reabrir a Fatura futura que só tem pagamento, com saldo devedor negativo (RN-0057, RN-0091, RN-0182)', async () => {
      const [firstInstallment] = transactionsRepository.items

      for (const installment of transactionsRepository.items.slice(1)) {
        await transactionsRepository.delete(installment)
      }

      await changeInvoiceDays(10, 17)

      const invoices = await listInvoices()

      expect(invoices.map(({ amountDue }) => amountDue.amountInCents)).toEqual([-100, -3333, firstInstallment.amount.amountInCents])
      expect(await paidFromChecking()).toBe(3433)
    })

    it('deve somar os pagamentos na mesma Fatura quando os períodos se juntam e devolvê-los quando os dias voltam (RN-0057, RN-0182)', async () => {
      const paidBefore = await paidByClosingDate()

      await changeInvoiceDays(20, 27)

      const paidAfterChange = await paidByClosingDate()

      await changeInvoiceDays(3, 10)

      expect(paidAfterChange.reduce((total, [, paid]) => total + paid, 0)).toBe(3433)
      expect(await paidByClosingDate()).toEqual(paidBefore)
      expect(await paidFromChecking()).toBe(3433)
    })

    it('deve preservar o pagamento quando só o dia de vencimento muda (RN-0182)', async () => {
      const paidBefore = await paidByClosingDate()

      await changeInvoiceDays(3, 25)

      expect(await paidByClosingDate()).toEqual(paidBefore)
    })
  })

  it('deve listar só as Faturas da Conta pedida', async () => {
    await invoicesRepository.create(makeInvoice({ ownerId }))

    const invoices = await listInvoices()

    expect(invoices).toEqual([])
  })

  it('deve manter a Fatura "Aberta" no dia de fechamento do fuso do usuário, ainda que já seja o dia seguinte em UTC (RN-0090, RN-0129)', async () => {
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }))
    clock.setNow(new Date('2026-12-04T02:59:00Z'))

    const [invoice] = await listInvoices()

    expect(invoice.status).toBe(InvoiceStatus.Open)
  })

  it('deve passar a Fatura a "Fechada" à meia-noite do dia seguinte ao fechamento no fuso do usuário (RN-0090, RN-0129)', async () => {
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }))
    await transactionsRepository.create(makeTransaction({ ownerId, accountId, date: LocalDate.parse('2026-12-01') }))
    clock.setNow(new Date('2026-12-04T03:00:00Z'))

    const [invoice] = await listInvoices()

    expect(invoice.status).toBe(InvoiceStatus.Closed)
  })

  it('deve recusar a Conta de grupo "Padrão", que não possui Faturas (RN-0022)', async () => {
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('default-account')))

    const result = await sut.execute({ accountId: 'default-account', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
  })

  it('deve responder ResourceNotFoundError quando a Conta é de outro usuário (RN-0010, RN-0011)', async () => {
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Conta não encontrada')
    }
  })

  it('deve responder ResourceNotFoundError quando a Conta não existe', async () => {
    const result = await sut.execute({ accountId: 'missing-account', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'missing-user' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Usuário não encontrado')
    }
  })
})
