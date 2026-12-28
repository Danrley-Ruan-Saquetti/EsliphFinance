import { BaseError } from '@core/errors/base-error'

export class InvoicePaymentWithFutureDateError extends BaseError {
  readonly code = 'INVOICE_PAYMENT_WITH_FUTURE_DATE'

  constructor(message = 'A data do pagamento da fatura não pode ser futura') {
    super(message)
  }
}
