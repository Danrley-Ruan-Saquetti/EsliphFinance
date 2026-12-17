import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { DrizzleCategoryMapper } from '@infra/database/drizzle/mappers/drizzle-category-mapper'
import { makeCategory } from '@tests/factories/make-category'

const CATEGORY_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const OWNER_ID = '1c5e7d2f-8a3b-4d4c-8e9f-2b3c4d5e6f70'
const PARENT_ID = '2d6f8e3a-9b4c-4e5d-9f0a-3c4d5e6f7081'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')
const ARCHIVED_AT = new Date('2026-12-17T12:00:00Z')

describe('DrizzleCategoryMapper', () => {
  it('deve converter o registro da categoria raiz em entidade', () => {
    const record = {
      id: CATEGORY_ID,
      ownerId: OWNER_ID,
      parentId: null,
      name: 'Alimentação',
      nature: 'expense' as const,
      icon: 'utensils',
      color: '#ff8800',
      createdAt: CREATED_AT,
      archivedAt: null,
    }

    const category = DrizzleCategoryMapper.toDomain(record)

    expect(category.id.toString()).toBe(CATEGORY_ID)
    expect(category.ownerId.toString()).toBe(OWNER_ID)
    expect(category.parentId).toBeUndefined()
    expect(category.nature).toBe(CategoryNature.Expense)
    expect(category.icon).toBe('utensils')
    expect(category.color).toBe('#ff8800')
    expect(category.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a categoria pai do registro da subcategoria', () => {
    const record = {
      id: CATEGORY_ID,
      ownerId: OWNER_ID,
      parentId: PARENT_ID,
      name: 'Mercado',
      nature: 'both' as const,
      icon: 'cart',
      color: '#00ff00',
      createdAt: CREATED_AT,
      archivedAt: null,
    }

    const category = DrizzleCategoryMapper.toDomain(record)

    expect(category.parentId?.toString()).toBe(PARENT_ID)
    expect(category.nature).toBe(CategoryNature.Both)
  })

  it('deve converter a entidade em registro, com categoria pai nula quando ausente', () => {
    const category = makeCategory({ ownerId: new UniqueEntityID(OWNER_ID), createdAt: CREATED_AT }, new UniqueEntityID(CATEGORY_ID))

    const record = DrizzleCategoryMapper.toPersistence(category)

    expect(record).toEqual({
      id: CATEGORY_ID,
      ownerId: OWNER_ID,
      parentId: null,
      name: category.name,
      nature: 'expense',
      icon: category.icon,
      color: category.color,
      createdAt: CREATED_AT,
      archivedAt: null,
    })
  })

  it('deve converter a categoria pai da entidade', () => {
    const category = makeCategory({ parentId: new UniqueEntityID(PARENT_ID) })

    const record = DrizzleCategoryMapper.toPersistence(category)

    expect(record.parentId).toBe(PARENT_ID)
  })

  it('deve converter o instante de arquivamento do registro (RN-0035)', () => {
    const record = {
      id: CATEGORY_ID,
      ownerId: OWNER_ID,
      parentId: null,
      name: 'Alimentação',
      nature: 'expense' as const,
      icon: 'utensils',
      color: '#ff8800',
      createdAt: CREATED_AT,
      archivedAt: ARCHIVED_AT,
    }

    const category = DrizzleCategoryMapper.toDomain(record)

    expect(category.isArchived()).toBe(true)
    expect(category.archivedAt).toEqual(ARCHIVED_AT)
  })

  it('deve converter o instante de arquivamento da entidade (RN-0035)', () => {
    const category = makeCategory({ archivedAt: ARCHIVED_AT })

    const record = DrizzleCategoryMapper.toPersistence(category)

    expect(record.archivedAt).toEqual(ARCHIVED_AT)
  })
})
