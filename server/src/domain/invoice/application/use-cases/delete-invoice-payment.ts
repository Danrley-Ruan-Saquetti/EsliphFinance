import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'

export interface DeleteInvoicePaymentRequest {
  paymentId: string
  ownerId: string
}

export type DeleteInvoicePaymentResponse = Either<ResourceNotFoundError, null>

export class DeleteInvoicePaymentUseCase implements UseCase<DeleteInvoicePaymentRequest, DeleteInvoicePaymentResponse> {
  constructor(private readonly invoicePaymentsRepository: InvoicePaymentsRepository) {}

  async execute({ paymentId, ownerId }: DeleteInvoicePaymentRequest): Promise<DeleteInvoicePaymentResponse> {
    const payment = await this.invoicePaymentsRepository.findById(paymentId)

    if (!payment || !payment.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Pagamento não encontrado'))
    }

    await this.invoicePaymentsRepository.delete(payment)

    return right(null)
  }
}
