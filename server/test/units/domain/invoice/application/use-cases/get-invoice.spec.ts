import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { GetInvoiceUseCase, InvoiceDetails } from '@domain/invoice/application/use-cases/get-invoice'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { Transaction, TransactionEditableProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('credit-card')
const AFTER_CLOSING = new Date('2026-12-17T15:00:00Z')

let invoicesRepository: InMemoryInvoicesRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let usersRepository: InMemoryUsersRepository
let sut: GetInvoiceUseCase

describe('Consultar fatura', () => {
  beforeEach(async () => {
    invoicesRepository = new InMemoryInvoicesRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()
    usersRepository = new InMemoryUsersRepository()

    const invoiceTotalsRepository = new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository)
    const clock = new FakeClock(AFTER_CLOSING)

    sut = new GetInvoiceUseCase(
      invoicesRepository,
      invoiceTotalsRepository,
      transactionsRepository,
      refundsRepository,
      usersRepository,
      clock,
      invoicePaymentsRepository,
      recurrencesRepository,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }, new UniqueEntityID('december')))
  })

  async function addInvoice(id: string, start: string, closingDate: string, dueDate: string): Promise<void> {
    const period = InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })

    await invoicesRepository.create(makeInvoice({ ownerId, accountId, period, dueDate: LocalDate.parse(dueDate) }, new UniqueEntityID(id)))
  }

  async function addEntry(id: string, amountInCents: number, date: string, type = TransactionType.Expense, status = TransactionStatus.Settled): Promise<void> {
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date), type, status }, new UniqueEntityID(id)),
    )
  }

  async function addRefund(id: string, transactionId: string, amountInCents: number, date: string): Promise<void> {
    await refundsRepository.create(
      makeRefund(
        { ownerId, transactionId: new UniqueEntityID(transactionId), amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) },
        new UniqueEntityID(id),
      ),
    )
  }

  async function addPayment(id: string, amountInCents: number, date = '2026-12-08'): Promise<void> {
    await invoicePaymentsRepository.create(
      makeInvoicePayment(
        { ownerId, creditCardAccountId: accountId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) },
        new UniqueEntityID(id),
      ),
    )
  }

  async function getInvoice(): Promise<InvoiceDetails> {
    const result = await sut.execute({ invoiceId: 'december', ownerId: 'owner-a' })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }

  async function totalInCents(): Promise<number> {
    const { summary } = await getInvoice()

    return summary.totalAmount.amountInCents
  }

  it('deve detalhar o período, o vencimento, o valor total, a situação e os lançamentos da Fatura (RN-0054)', async () => {
    await addEntry('first-day', 1000, '2026-11-04')
    await addEntry('closing-day', 2500, '2026-12-03')

    const { summary, entries, refunds } = await getInvoice()

    expect(summary.invoice.period.start.toString()).toBe('2026-11-04')
    expect(summary.invoice.period.closingDate.toString()).toBe('2026-12-03')
    expect(summary.invoice.dueDate.toString()).toBe('2026-12-10')
    expect(summary.totalAmount.amountInCents).toBe(3500)
    expect(summary.status).toBe(InvoiceStatus.Closed)

    expect(entries.map(({ transaction }) => transaction.id.toString())).toEqual(['first-day', 'closing-day'])
    expect(refunds).toEqual([])
  })

  it('deve deixar fora os lançamentos do dia anterior ao período, do dia seguinte ao fechamento e de outra Conta (RN-0053)', async () => {
    await addEntry('day-before', 1000, '2026-11-03')
    await addEntry('day-after', 1000, '2026-12-04')
    await transactionsRepository.create(makeTransaction({ ownerId, date: LocalDate.parse('2026-12-01') }))

    const { summary, entries } = await getInvoice()

    expect(summary.totalAmount.amountInCents).toBe(0)
    expect(entries).toEqual([])
  })

  it('deve somar as despesas "Efetivadas" e as "Previstas" atribuídas à Fatura (RN-0052, RN-0053)', async () => {
    await addEntry('settled', 1000, '2026-12-01')
    await addEntry('planned', 500, '2026-12-02', TransactionType.Expense, TransactionStatus.Planned)

    expect(await totalInCents()).toBe(1500)
  })

  it('deve detalhar e somar as ocorrências não gravadas do primeiro dia ao fechamento da Fatura (RN-0053, RN-0063, RN-0204)', async () => {
    await addEntry('purchase', 500, '2026-11-20')
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(1000), startDate: LocalDate.parse('2026-10-04') }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(2000), startDate: LocalDate.parse('2026-10-03') }))

    const { summary, entries } = await getInvoice()

    expect(summary.totalAmount.amountInCents).toBe(3500)
    expect(entries.map(({ transaction }) => transaction.date.toString())).toEqual(['2026-11-04', '2026-11-20', '2026-12-03'])
    expect(entries.map(({ isCalculatedOccurrence }) => isCalculatedOccurrence)).toEqual([true, false, true])
  })

  it.each([
    [1500, 1500, InvoiceStatus.PartiallyPaid],
    [3000, 0, InvoiceStatus.Paid],
  ])('deve abater o pagamento de %i do valor total com a ocorrência não gravada, restando %i (RN-0091, RN-0092, RN-0204)', async (paid, amountDue, status) => {
    await addEntry('purchase', 1000, '2026-11-20')
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(2000), startDate: LocalDate.parse('2026-10-10') }))
    await addPayment('payment-1', paid)

    const { summary } = await getInvoice()

    expect(summary.totalAmount.amountInCents).toBe(3000)
    expect(summary.paidAmount.amountInCents).toBe(paid)
    expect(summary.amountDue.amountInCents).toBe(amountDue)
    expect(summary.status).toBe(status)
  })

  it('deve abater do valor total as ocorrências de "Receita" (RN-0196, RN-0204)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, accountId, type: TransactionType.Income, amount: Money.fromCents(300), startDate: LocalDate.parse('2026-10-20') }),
    )

    expect(await totalInCents()).toBe(-300)
  })

  it('deve abater do valor total a "Receita" lançada no cartão (RN-0196)', async () => {
    await addEntry('purchase', 10000, '2026-12-01')
    await addEntry('cashback', 1550, '2026-12-02', TransactionType.Income)

    expect(await totalInCents()).toBe(8450)
  })

  it('deve deixar o valor total negativo quando a "Receita" supera as despesas (RN-0196)', async () => {
    await addEntry('purchase', 1000, '2026-12-01')
    await addEntry('cashback', 1500, '2026-12-02', TransactionType.Income)

    expect(await totalInCents()).toBe(-500)
  })

  it('deve passar a Fatura fechada de "Paga" a "Fechada" quando a inclusão de uma despesa deixa saldo devedor (RN-0092, RN-0093)', async () => {
    const { summary: withoutEntries } = await getInvoice()

    await addEntry('forgotten-purchase', 2000, '2026-11-20')

    const { summary: withPurchase } = await getInvoice()

    expect(withoutEntries.status).toBe(InvoiceStatus.Paid)
    expect(withPurchase.status).toBe(InvoiceStatus.Closed)
  })

  it('deve abater o estorno da Fatura que contém a data dele, mesmo de uma compra de Fatura anterior (RN-0058)', async () => {
    await addEntry('october-purchase', 8000, '2026-10-20')
    await addEntry('purchase', 10000, '2026-12-01')
    await addRefund('refund-1', 'october-purchase', 3000, '2026-11-10')

    const { summary, entries, refunds } = await getInvoice()

    expect(summary.totalAmount.amountInCents).toBe(7000)
    expect(entries.map(({ transaction }) => transaction.id.toString())).toEqual(['purchase'])
    expect(refunds.map(refund => refund.id.toString())).toEqual(['refund-1'])
  })

  it('não deve abater o estorno com data posterior ao fechamento da Fatura da compra (RN-0058)', async () => {
    await addEntry('purchase', 10000, '2026-12-01')
    await addRefund('refund-1', 'purchase', 3000, '2026-12-04')

    const { summary, refunds } = await getInvoice()

    expect(summary.totalAmount.amountInCents).toBe(10000)
    expect(refunds).toEqual([])
  })

  it('deve recalcular o valor total da Fatura fechada quando um lançamento é incluído, alterado e excluído (RN-0093)', async () => {
    await addEntry('purchase', 10000, '2026-12-01')

    await addEntry('forgotten-purchase', 2000, '2026-11-20')

    expect(await totalInCents()).toBe(12000)

    const [purchase, forgottenPurchase] = transactionsRepository.items

    purchase.edit({ ...editableProps(purchase), amount: Money.fromCents(7000) })

    expect(await totalInCents()).toBe(9000)

    await transactionsRepository.delete(forgottenPurchase)

    expect(await totalInCents()).toBe(7000)
  })

  it.each([
    [3999, 6001, InvoiceStatus.PartiallyPaid],
    [9999, 1, InvoiceStatus.PartiallyPaid],
    [10000, 0, InvoiceStatus.Paid],
    [10001, -1, InvoiceStatus.Paid],
  ])('deve deixar a Fatura fechada de 10000, com %i pagos, com saldo devedor de %i e situação %s (RN-0091, RN-0092)', async (paid, amountDue, status) => {
    await addEntry('purchase', 10000, '2026-12-01')
    await addPayment('payment-1', paid)

    const { summary } = await getInvoice()

    expect(summary.totalAmount.amountInCents).toBe(10000)
    expect(summary.paidAmount.amountInCents).toBe(paid)
    expect(summary.amountDue.amountInCents).toBe(amountDue)
    expect(summary.status).toBe(status)
  })

  it('deve somar os pagamentos da Fatura e devolvê-los em ordem de data (RN-0057, RN-0091)', async () => {
    await addEntry('purchase', 10000, '2026-12-01')
    await addPayment('second', 2000, '2026-12-10')
    await addPayment('first', 3000, '2026-11-20')

    const { summary, entries, payments } = await getInvoice()

    expect(summary.amountDue.amountInCents).toBe(5000)
    expect(payments.map(payment => payment.id.toString())).toEqual(['first', 'second'])
    expect(entries.map(({ transaction }) => transaction.id.toString())).toEqual(['purchase'])
  })

  it('deve voltar a Fatura "Paga" a "Parcialmente Paga" e a "Fechada" quando o pagamento é reduzido e excluído (RN-0092, RN-0195)', async () => {
    await addEntry('purchase', 10000, '2026-12-01')
    await addPayment('payment-1', 10000)

    const [payment] = invoicePaymentsRepository.items

    payment.edit({ accountId: payment.accountId, amount: Money.fromCents(4000), date: payment.date })

    const { summary: afterEdit } = await getInvoice()

    await invoicePaymentsRepository.delete(payment)

    const { summary: afterDelete } = await getInvoice()

    expect(afterEdit.status).toBe(InvoiceStatus.PartiallyPaid)
    expect(afterDelete.status).toBe(InvoiceStatus.Closed)
  })

  it('deve passar a Fatura "Paga" a "Parcialmente Paga" quando a inclusão de uma despesa deixa saldo devedor (RN-0092, RN-0093)', async () => {
    await addEntry('purchase', 10000, '2026-12-01')
    await addPayment('payment-1', 10000)
    await addEntry('forgotten-purchase', 2000, '2026-11-20')

    const { summary } = await getInvoice()

    expect(summary.amountDue.amountInCents).toBe(2000)
    expect(summary.status).toBe(InvoiceStatus.PartiallyPaid)
  })

  it('deve compor o valor total com o saldo anterior das Faturas vencidas, sem uma transação para ele (RN-0094)', async () => {
    await addInvoice('october', '2026-09-04', '2026-10-03', '2026-10-10')
    await addInvoice('november', '2026-10-04', '2026-11-03', '2026-11-10')
    await addEntry('october-purchase', 8000, '2026-09-20')
    await addEntry('november-purchase', 1000, '2026-10-20')
    await addEntry('december-purchase', 500, '2026-11-20')

    const { summary, entries } = await getInvoice()

    expect(summary.previousBalance.amountInCents).toBe(9000)
    expect(summary.totalAmount.amountInCents).toBe(9500)
    expect(entries.map(({ transaction }) => transaction.id.toString())).toEqual(['december-purchase'])
  })

  it('não deve compor o valor total com Faturas posteriores nem com as de outra Conta (RN-0011, RN-0094)', async () => {
    const otherAccountId = new UniqueEntityID('other-card')
    const novemberPeriod = InvoicePeriod.create({ start: LocalDate.parse('2026-10-04'), closingDate: LocalDate.parse('2026-11-03') })

    await invoicesRepository.create(makeInvoice({ accountId: otherAccountId, period: novemberPeriod, dueDate: LocalDate.parse('2026-11-10') }))
    await transactionsRepository.create(makeTransaction({ accountId: otherAccountId, date: LocalDate.parse('2026-10-20') }))
    await addInvoice('january', '2026-12-04', '2027-01-03', '2027-01-10')
    await addEntry('january-purchase', 700, '2026-12-15')
    await addEntry('december-purchase', 500, '2026-11-20')

    const { summary } = await getInvoice()

    expect(summary.invoice.id.toString()).toBe('december')
    expect(summary.previousBalance.amountInCents).toBe(0)
    expect(summary.totalAmount.amountInCents).toBe(500)
  })

  it('deve responder ResourceNotFoundError quando a Fatura é de outro usuário (RN-0010, RN-0011)', async () => {
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

    const result = await sut.execute({ invoiceId: 'december', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Fatura não encontrada')
    }
  })

  it('deve responder ResourceNotFoundError quando a Fatura não existe', async () => {
    const result = await sut.execute({ invoiceId: 'missing-invoice', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ invoiceId: 'december', ownerId: 'missing-user' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Usuário não encontrado')
    }
  })
})

function editableProps(transaction: Transaction): TransactionEditableProps {
  const { accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, date } = transaction

  return { accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, date }
}
