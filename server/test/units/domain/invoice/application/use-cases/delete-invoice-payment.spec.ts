import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/delete-invoice-payment'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'

const ownerId = new UniqueEntityID('owner-a')

let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let sut: DeleteInvoicePaymentUseCase

describe('Excluir pagamento de fatura', () => {
  beforeEach(async () => {
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(new InMemoryInvoicesRepository())
    sut = new DeleteInvoicePaymentUseCase(invoicePaymentsRepository)

    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId }, new UniqueEntityID('payment-1')))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId }, new UniqueEntityID('payment-2')))
  })

  it('deve excluir só o pagamento informado (RN-0195)', async () => {
    const result = await sut.execute({ paymentId: 'payment-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(invoicePaymentsRepository.items.map(({ id }) => id.toString())).toEqual(['payment-2'])
  })

  it.each([
    ['payment-1', 'owner-b'],
    ['missing-payment', 'owner-a'],
  ])('deve responder ResourceNotFoundError para %s pedido por %s, sem excluir nada (RN-0010, RN-0011)', async (paymentId, requesterId) => {
    const result = await sut.execute({ paymentId, ownerId: requesterId })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(invoicePaymentsRepository.items).toHaveLength(2)
  })
})
