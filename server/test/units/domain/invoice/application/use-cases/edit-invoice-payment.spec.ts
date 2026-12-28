import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { EditInvoicePaymentRequest, EditInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/edit-invoice-payment'
import { InvoicePaymentWithFutureDateError } from '@domain/invoice/application/use-cases/errors/invoice-payment-with-future-date-error'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const otherOwnerId = new UniqueEntityID('owner-b')

let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let payment: InvoicePayment
let sut: EditInvoicePaymentUseCase

describe('Alterar pagamento de fatura', () => {
  beforeEach(async () => {
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository())
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    payment = makeInvoicePayment(
      { ownerId, accountId: new UniqueEntityID('checking'), amount: Money.fromCents(4000), date: LocalDate.parse('2026-12-08') },
      new UniqueEntityID('payment-1'),
    )
    sut = new EditInvoicePaymentUseCase(invoicePaymentsRepository, accountsRepository, usersRepository, clock)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, otherOwnerId))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('savings')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('checking-b')))
    await invoicePaymentsRepository.create(payment)
  })

  function edit(fields: Partial<EditInvoicePaymentRequest>) {
    return sut.execute({ paymentId: 'payment-1', ownerId: 'owner-a', ...fields })
  }

  async function storedPayment(): Promise<[string | undefined, number | undefined, string | undefined]> {
    const stored = await invoicePaymentsRepository.findById('payment-1')

    return [stored?.accountId.toString(), stored?.amount.amountInCents, stored?.date.toString()]
  }

  it('deve alterar a Conta pagadora, o valor e a data do pagamento (RN-0195)', async () => {
    const result = await edit({ accountId: 'savings', amount: Money.fromCents(2500), date: LocalDate.parse('2026-12-17') })

    expect(result.isRight()).toBe(true)
    expect(await storedPayment()).toEqual(['savings', 2500, '2026-12-17'])
  })

  it('deve manter o que não foi informado (RN-0195)', async () => {
    const result = await edit({})

    expect(result.isRight()).toBe(true)
    expect(await storedPayment()).toEqual(['checking', 4000, '2026-12-08'])
  })

  it('deve recusar a troca para uma Conta de cartão, sem alterar o pagamento (RN-0056, RN-0195)', async () => {
    const result = await edit({ accountId: 'credit-card', amount: Money.fromCents(1) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(await storedPayment()).toEqual(['checking', 4000, '2026-12-08'])
  })

  it('deve recusar a data futura no fuso do usuário (RN-0129)', async () => {
    clock.setNow(new Date('2026-12-18T01:00:00Z'))

    const result = await edit({ date: LocalDate.parse('2026-12-18') })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvoicePaymentWithFutureDateError)
    expect(await storedPayment()).toEqual(['checking', 4000, '2026-12-08'])
  })

  it('deve lançar InvariantError para o valor zero (RN-0056)', async () => {
    await expect(edit({ amount: Money.zero() })).rejects.toThrow(InvariantError)
  })

  it('deve responder como inexistente o pagamento de outro usuário, sem alterá-lo (RN-0010, RN-0011)', async () => {
    const result = await edit({ ownerId: 'owner-b', amount: Money.fromCents(1) })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Pagamento não encontrado')
    }
    expect(await storedPayment()).toEqual(['checking', 4000, '2026-12-08'])
  })

  it('deve responder como inexistente a Conta pagadora de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await edit({ accountId: 'checking-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(await storedPayment()).toEqual(['checking', 4000, '2026-12-08'])
  })

  it('deve responder ResourceNotFoundError quando o pagamento não existe', async () => {
    const result = await edit({ paymentId: 'missing-payment' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await edit({ ownerId: 'missing-user' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Usuário não encontrado')
    }
  })
})
