import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'

import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleRecurrenceMapper } from '@infra/database/drizzle/mappers/drizzle-recurrence-mapper'
import { recurrences } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleRecurrencesRepository extends RecurrencesRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(recurrence: Recurrence): Promise<void> {
    await this.txHost.tx.insert(recurrences).values(DrizzleRecurrenceMapper.toPersistence(recurrence))
  }
}
