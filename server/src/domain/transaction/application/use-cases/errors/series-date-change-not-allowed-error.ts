import { BaseError } from '@core/errors/base-error'

export class SeriesDateChangeNotAllowedError extends BaseError {
  readonly code = 'SERIES_DATE_CHANGE_NOT_ALLOWED'

  constructor(message = 'A data só pode ser alterada em uma ocorrência de cada vez') {
    super(message)
  }
}
