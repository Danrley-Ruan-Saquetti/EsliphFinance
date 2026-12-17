import { BaseError } from '@core/errors/base-error'

export class CreditCardTermsRequiredError extends BaseError {
  readonly code = 'CREDIT_CARD_TERMS_REQUIRED'

  constructor(message = 'A conta de cartão de crédito exige o limite, o dia de fechamento e o dia de vencimento') {
    super(message)
  }
}
