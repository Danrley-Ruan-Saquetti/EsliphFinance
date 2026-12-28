import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvoicePaymentPresenter } from '@infra/http/presenters/invoice-payment-presenter'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'

describe('InvoicePaymentPresenter', () => {
  it('deve expor o pagamento sem o dono nem a data de referência, com o valor em centavos (RN-0056, RNF-0004)', () => {
    const payment = makeInvoicePayment(
      { creditCardAccountId: new UniqueEntityID('credit-card'), accountId: new UniqueEntityID('checking'), createdAt: new Date('2026-12-08T12:00:00Z') },
      new UniqueEntityID('payment-1'),
    )

    expect(InvoicePaymentPresenter.toHTTP(payment)).toEqual({
      id: 'payment-1',
      creditCardAccountId: 'credit-card',
      accountId: 'checking',
      amount: { amountInCents: 1000, formatted: '10.00' },
      date: '2026-12-08',
      createdAt: '2026-12-08T12:00:00.000Z',
    })
  })
})
