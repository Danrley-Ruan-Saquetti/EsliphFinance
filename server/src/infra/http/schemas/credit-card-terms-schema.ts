import { z } from 'zod'

import { Money } from '@core/value-objects/money'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'

const INVALID_DAY_MESSAGE = 'O dia deve ser um número inteiro entre 1 e 31'

export const creditCardLimitSchema = z
  .int('O limite deve ser um número inteiro em centavos')
  .positive('O limite deve ser maior que zero')
  .transform(amountInCents => Money.fromCents(amountInCents))

export const creditCardDaySchema = z.int(INVALID_DAY_MESSAGE).min(CreditCardTerms.FIRST_DAY_OF_MONTH, INVALID_DAY_MESSAGE).max(CreditCardTerms.LAST_DAY_OF_MONTH, INVALID_DAY_MESSAGE)
