import { Either } from '@core/either'
import { UnitOfWork } from '@core/unit-of-work'

export class InMemoryUnitOfWork extends UnitOfWork {
  run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>> {
    return work()
  }
}
