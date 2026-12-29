import { Either, left } from '@core/either'
import { RiskyActionNotConfirmedError } from '@core/errors/risky-action-not-confirmed-error'
import { UseCase } from '@core/use-case'

export type RiskyActionRequest<Request> = Request & { confirmed: boolean }

export type RiskyActionResponse<L, R> = Either<L | RiskyActionNotConfirmedError, R>

export abstract class RiskyAction<Request, L, R> implements UseCase<RiskyActionRequest<Request>, RiskyActionResponse<L, R>> {
  async execute(request: RiskyActionRequest<Request>): Promise<RiskyActionResponse<L, R>> {
    if (request.confirmed !== true) {
      return left(new RiskyActionNotConfirmedError())
    }

    return this.executeConfirmed(request)
  }

  protected abstract executeConfirmed(request: Request): Promise<Either<L, R>>
}
