import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { InvoicePaymentWithFutureDateError } from '@domain/invoice/application/use-cases/errors/invoice-payment-with-future-date-error'
import { RegisterInvoicePaymentRequest, RegisterInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/register-invoice-payment'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const ownerId = new UniqueEntityID('owner-a')
const otherOwnerId = new UniqueEntityID('owner-b')
const creditCardAccountId = new UniqueEntityID('credit-card')

let invoicesRepository: InMemoryInvoicesRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: RegisterInvoicePaymentUseCase

describe('Pagar fatura', () => {
  beforeEach(async () => {
    invoicesRepository = new InMemoryInvoicesRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    unitOfWork = new RecordingUnitOfWork()
    sut = new RegisterInvoicePaymentUseCase(invoicesRepository, invoicePaymentsRepository, accountsRepository, usersRepository, clock, unitOfWork)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, otherOwnerId))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('checking')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, creditCardAccountId))
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('checking-b')))
    await invoicesRepository.create(makeInvoice({ ownerId, accountId: creditCardAccountId }, new UniqueEntityID('december')))
  })

  function pay(override: Partial<RegisterInvoicePaymentRequest> = {}) {
    return sut.execute({
      invoiceId: 'december',
      ownerId: 'owner-a',
      accountId: 'checking',
      amount: Money.fromCents(4000),
      date: LocalDate.parse('2026-12-17'),
      ...override,
    })
  }

  it('deve registrar o pagamento da Fatura, debitado da Conta "Padrão" informada, numa UnitOfWork (RN-0056, RNF-0008)', async () => {
    const result = await pay()

    expect(result.isRight()).toBe(true)
    expect(unitOfWork.runs).toBe(1)

    const [payment] = await invoicePaymentsRepository.findManyByInvoiceId('december')

    expect(payment.ownerId.toString()).toBe('owner-a')
    expect(payment.creditCardAccountId.toString()).toBe('credit-card')
    expect(payment.accountId.toString()).toBe('checking')
    expect(payment.amount.amountInCents).toBe(4000)
    expect(payment.date.toString()).toBe('2026-12-17')
  })

  it('deve aceitar mais de um pagamento da mesma Fatura (RN-0057)', async () => {
    await pay({ amount: Money.fromCents(1), date: LocalDate.parse('2026-12-16') })
    await pay({ amount: Money.fromCents(2), date: LocalDate.parse('2026-12-17') })

    const payments = await invoicePaymentsRepository.findManyByInvoiceId('december')

    expect(payments.map(({ amount }) => amount.amountInCents)).toEqual([1, 2])
  })

  it.each([
    ['"Aberta"', '2026-12-04', '2027-01-03', '2027-01-10'],
    ['futura', '2027-01-04', '2027-02-03', '2027-02-10'],
  ])('deve aceitar o pagamento antecipado da Fatura %s (RN-0057)', async (_, start, closingDate, dueDate) => {
    const period = InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })

    await invoicesRepository.create(
      makeInvoice({ ownerId, accountId: creditCardAccountId, period, dueDate: LocalDate.parse(dueDate) }, new UniqueEntityID('not-closed')),
    )

    const result = await pay({ invoiceId: 'not-closed' })

    expect(result.isRight()).toBe(true)
    expect(await invoicePaymentsRepository.findManyByInvoiceId('not-closed')).toHaveLength(1)
    expect(await invoicePaymentsRepository.findManyByInvoiceId('december')).toHaveLength(0)
  })

  it('deve recusar a Conta de cartão como pagadora (RN-0056)', async () => {
    const result = await pay({ accountId: 'credit-card' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(invoicePaymentsRepository.items).toHaveLength(0)
  })

  it('deve recusar a data futura no fuso do usuário, ainda que já seja essa data em UTC (RN-0129)', async () => {
    clock.setNow(new Date('2026-12-18T01:00:00Z'))

    const result = await pay({ date: LocalDate.parse('2026-12-18') })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvoicePaymentWithFutureDateError)
    expect(invoicePaymentsRepository.items).toHaveLength(0)
  })

  it('deve lançar InvariantError para o pagamento de valor zero (RN-0056)', async () => {
    await expect(pay({ amount: Money.zero() })).rejects.toThrow(InvariantError)
  })

  it('deve responder como inexistente a Fatura de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await pay({ ownerId: 'owner-b', accountId: 'checking-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Fatura não encontrada')
    }
    expect(invoicePaymentsRepository.items).toHaveLength(0)
  })

  it.each(['checking-b', 'missing-account'])('deve responder como inexistente a Conta pagadora %s (RN-0010, RN-0011)', async accountId => {
    const result = await pay({ accountId })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Conta não encontrada')
    }
    expect(invoicePaymentsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando a Fatura não existe', async () => {
    const result = await pay({ invoiceId: 'missing-invoice' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    await usersRepository.create(makeUser({ email: 'caio@example.com', deletedAt: new Date() }, new UniqueEntityID('deleted-owner')))

    const result = await pay({ ownerId: 'deleted-owner' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
