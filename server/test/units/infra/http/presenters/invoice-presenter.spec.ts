import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { InvoiceStatus } from '@domain/invoice/enterprise/entities/invoice-status'
import { InvoicePresenter } from '@infra/http/presenters/invoice-presenter'
import { makeInvoice } from '@tests/factories/make-invoice'

describe('InvoicePresenter', () => {
  it('deve expor a Fatura sem o dono, com o valor total em centavos e as datas sem horário (RN-0054, RNF-0004)', () => {
    const invoice = makeInvoice({ accountId: new UniqueEntityID('account-1') }, new UniqueEntityID('invoice-1'))

    const body = InvoicePresenter.toHTTP({ invoice, totalAmount: Money.fromCents(-500), status: InvoiceStatus.Closed })

    expect(body).toEqual({
      id: 'invoice-1',
      accountId: 'account-1',
      periodStart: '2026-11-04',
      closingDate: '2026-12-03',
      dueDate: '2026-12-10',
      totalAmount: { amountInCents: -500, formatted: '-5.00' },
      status: 'closed',
    })
  })
})
