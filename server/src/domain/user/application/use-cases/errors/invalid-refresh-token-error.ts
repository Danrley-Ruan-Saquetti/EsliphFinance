import { BaseError } from '@core/errors/base-error'

export class InvalidRefreshTokenError extends BaseError {
  readonly code = 'INVALID_REFRESH_TOKEN'

  constructor(message = 'Sessão inválida ou expirada') {
    super(message)
  }
}
