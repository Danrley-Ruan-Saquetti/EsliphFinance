import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'
import { makeCategory } from '@tests/factories/make-category'

describe('CategoryPresenter', () => {
  it('deve expor a categoria raiz com a categoria pai nula', () => {
    const category = makeCategory(
      { name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800', createdAt: new Date('2026-12-01T12:00:00Z') },
      new UniqueEntityID('category-1'),
    )

    const body = CategoryPresenter.toHTTP(category)

    expect(body).toEqual({
      id: 'category-1',
      name: 'Alimentação',
      nature: 'expense',
      icon: 'utensils',
      color: '#ff8800',
      parentId: null,
      createdAt: '2026-12-01T12:00:00.000Z',
      archivedAt: null,
    })
  })

  it('deve expor o identificador da categoria pai da subcategoria (RN-0031)', () => {
    const category = makeCategory({ parentId: new UniqueEntityID('parent-1') })

    const body = CategoryPresenter.toHTTP(category)

    expect(body.parentId).toBe('parent-1')
  })

  it('deve marcar a categoria arquivada com o instante do arquivamento (RN-0035)', () => {
    const category = makeCategory({ archivedAt: new Date('2026-12-17T12:00:00Z') })

    const body = CategoryPresenter.toHTTP(category)

    expect(body.archivedAt).toBe('2026-12-17T12:00:00.000Z')
  })
})
