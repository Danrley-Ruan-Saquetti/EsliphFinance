import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'

import { Either } from '@core/either'
import { UnitOfWork } from '@core/unit-of-work'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'

class BusinessRollback extends Error {}

@Injectable()
export class DrizzleUnitOfWork extends UnitOfWork {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>> {
    let result!: Either<L, R>

    try {
      await this.txHost.withTransaction(async () => {
        result = await work()

        // Either não lança: sem isto, um left confirmaria o que foi gravado antes dele.
        if (result.isLeft()) {
          throw new BusinessRollback()
        }
      })
    } catch (error) {
      if (!(error instanceof BusinessRollback)) {
        throw error
      }
    }

    return result
  }
}
