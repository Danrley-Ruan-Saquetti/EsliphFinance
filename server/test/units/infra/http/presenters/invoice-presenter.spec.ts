import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePresenter } from '@infra/http/presenters/invoice-presenter'
import { makeInvoice } from '@tests/factories/make-invoice'

describe('InvoicePresenter', () => {
  it('deve expor a Fatura sem o dono, com o saldo anterior, o valor total, o valor pago e o saldo devedor em centavos e as datas sem horário (RN-0054, RN-0091, RN-0094, RNF-0004)', () => {
    const invoice = makeInvoice({ accountId: new UniqueEntityID('account-1') }, new UniqueEntityID('invoice-1'))

    const body = InvoicePresenter.toHTTP({
      invoice,
      previousBalance: Money.fromCents(-700),
      totalAmount: Money.fromCents(-500),
      paidAmount: Money.fromCents(1000),
      amountDue: Money.fromCents(-1500),
      status: InvoiceStatus.Paid,
    })

    expect(body).toEqual({
      id: 'invoice-1',
      accountId: 'account-1',
      periodStart: '2026-11-04',
      closingDate: '2026-12-03',
      dueDate: '2026-12-10',
      previousBalance: { amountInCents: -700, formatted: '-7.00' },
      totalAmount: { amountInCents: -500, formatted: '-5.00' },
      paidAmount: { amountInCents: 1000, formatted: '10.00' },
      amountDue: { amountInCents: -1500, formatted: '-15.00' },
      status: 'paid',
    })
  })
})
