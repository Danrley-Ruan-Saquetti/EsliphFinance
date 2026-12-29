import { describe, expect, it } from 'vitest'

import { DrizzleGoalMapper } from '@infra/database/drizzle/mappers/drizzle-goal-mapper'

const RECORD = {
  id: '5e2a1c3b-4d6f-4a70-9b8c-0d1e2f3a4b5c',
  ownerId: '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f',
  accountId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  name: 'Viagem',
  targetAmount: 500000,
  targetDate: '2027-07-01',
  createdAt: new Date('2026-12-12T12:00:00Z'),
}

describe('DrizzleGoalMapper', () => {
  it('deve converter o registro em entidade', () => {
    const goal = DrizzleGoalMapper.toDomain(RECORD)

    expect(goal.id.toString()).toBe(RECORD.id)
    expect(goal.ownerId.toString()).toBe(RECORD.ownerId)
    expect(goal.accountId.toString()).toBe(RECORD.accountId)
    expect(goal.name).toBe('Viagem')
    expect(goal.targetAmount.amountInCents).toBe(500000)
    expect(goal.targetDate?.toString()).toBe('2027-07-01')
    expect(goal.createdAt).toEqual(RECORD.createdAt)
  })

  it('deve converter em entidade o registro sem data alvo (RN-0073)', () => {
    expect(DrizzleGoalMapper.toDomain({ ...RECORD, targetDate: null }).targetDate).toBeNull()
  })

  it('deve converter a entidade em registro, com e sem data alvo', () => {
    const recordWithoutDate = { ...RECORD, targetDate: null }

    expect(DrizzleGoalMapper.toPersistence(DrizzleGoalMapper.toDomain(RECORD))).toEqual(RECORD)
    expect(DrizzleGoalMapper.toPersistence(DrizzleGoalMapper.toDomain(recordWithoutDate))).toEqual(recordWithoutDate)
  })
})
