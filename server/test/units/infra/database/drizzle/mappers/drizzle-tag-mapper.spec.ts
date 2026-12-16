import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { DrizzleTagMapper } from '@infra/database/drizzle/mappers/drizzle-tag-mapper'
import { makeTag } from '@tests/factories/make-tag'

const TAG_ID = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b'
const OWNER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleTagMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = { id: TAG_ID, ownerId: OWNER_ID, name: 'Viagem', createdAt: CREATED_AT }

    const tag = DrizzleTagMapper.toDomain(record)

    expect(tag.id.toString()).toBe(TAG_ID)
    expect(tag.ownerId.toString()).toBe(OWNER_ID)
    expect(tag.name).toBe('Viagem')
    expect(tag.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const tag = makeTag({ ownerId: new UniqueEntityID(OWNER_ID), name: 'Viagem', createdAt: CREATED_AT }, new UniqueEntityID(TAG_ID))

    const record = DrizzleTagMapper.toPersistence(tag)

    expect(record).toEqual({ id: TAG_ID, ownerId: OWNER_ID, name: 'Viagem', createdAt: CREATED_AT })
  })
})
