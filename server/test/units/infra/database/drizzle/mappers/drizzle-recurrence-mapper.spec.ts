import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { DrizzleRecurrenceMapper } from '@infra/database/drizzle/mappers/drizzle-recurrence-mapper'

const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleRecurrenceMapper', () => {
  it('deve converter em registro a repetição do tipo "Parcelas" (RN-0060, RN-0064)', () => {
    const recurrence = Recurrence.create(
      { ownerId: new UniqueEntityID('owner-a'), type: RecurrenceType.Installments, installmentCount: 3, createdAt: CREATED_AT },
      new UniqueEntityID('recurrence-1'),
    )

    const record = DrizzleRecurrenceMapper.toPersistence(recurrence)

    expect(record).toEqual({ id: 'recurrence-1', ownerId: 'owner-a', type: 'installments', installmentCount: 3, createdAt: CREATED_AT })
  })
})
