import { Either } from '@core/either'
import { UnitOfWork } from '@core/unit-of-work'

export class RecordingUnitOfWork extends UnitOfWork {
  runs = 0

  run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>> {
    this.runs += 1

    return work()
  }
}
