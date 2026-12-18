import { Either } from '@core/either'

export abstract class UnitOfWork {
  abstract run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>>
}
