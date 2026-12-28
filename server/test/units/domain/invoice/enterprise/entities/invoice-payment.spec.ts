import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePayment, InvoicePaymentProps } from '@domain/invoice/enterprise/entities/invoice-payment'

const props: InvoicePaymentProps = {
  ownerId: new UniqueEntityID('owner-a'),
  creditCardAccountId: new UniqueEntityID('credit-card'),
  invoiceReferenceDate: LocalDate.parse('2026-11-18'),
  accountId: new UniqueEntityID('checking'),
  amount: Money.fromCents(1),
  date: LocalDate.parse('2026-12-08'),
  createdAt: new Date('2026-12-08T12:00:00Z'),
}

describe('InvoicePayment', () => {
  it('deve criar o pagamento com a Conta pagadora, a Conta de cartão, o valor e a data (RN-0056)', () => {
    const payment = InvoicePayment.create(props)

    expect(payment.ownerId.toString()).toBe('owner-a')
    expect(payment.creditCardAccountId.toString()).toBe('credit-card')
    expect(payment.invoiceReferenceDate.toString()).toBe('2026-11-18')
    expect(payment.accountId.toString()).toBe('checking')
    expect(payment.amount.amountInCents).toBe(1)
    expect(payment.date.toString()).toBe('2026-12-08')
    expect(payment.createdAt).toEqual(new Date('2026-12-08T12:00:00Z'))
  })

  it('deve registrar o instante de criação quando ele não é informado', () => {
    const payment = InvoicePayment.create({ ...props, createdAt: undefined })

    expect(payment.createdAt).toBeInstanceOf(Date)
  })

  it.each([0, -1])('deve recusar o pagamento de %i centavos, que não debita a Conta pagadora (RN-0056)', amountInCents => {
    expect(() => InvoicePayment.create({ ...props, amount: Money.fromCents(amountInCents) })).toThrow(InvariantError)
  })

  it('deve alterar a Conta pagadora, o valor e a data, mantendo a Fatura (RN-0195)', () => {
    const payment = InvoicePayment.create(props)

    payment.edit({ accountId: new UniqueEntityID('savings'), amount: Money.fromCents(500), date: LocalDate.parse('2026-12-09') })

    expect(payment.accountId.toString()).toBe('savings')
    expect(payment.amount.amountInCents).toBe(500)
    expect(payment.date.toString()).toBe('2026-12-09')
    expect(payment.invoiceReferenceDate.toString()).toBe('2026-11-18')
  })

  it('deve recusar a alteração para valor zero sem mudar o pagamento (RN-0056, RN-0195)', () => {
    const payment = InvoicePayment.create(props)

    expect(() => payment.edit({ accountId: new UniqueEntityID('savings'), amount: Money.zero(), date: props.date })).toThrow(InvariantError)

    expect(payment.accountId.toString()).toBe('checking')
    expect(payment.amount.amountInCents).toBe(1)
  })

  it('deve reconhecer só o próprio dono (RN-0010)', () => {
    const payment = InvoicePayment.create(props)

    expect(payment.isOwnedBy('owner-a')).toBe(true)
    expect(payment.isOwnedBy('owner-b')).toBe(false)
  })
})
