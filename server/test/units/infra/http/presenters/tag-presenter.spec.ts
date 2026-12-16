import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { TagPresenter } from '@infra/http/presenters/tag-presenter'
import { makeTag } from '@tests/factories/make-tag'

describe('TagPresenter', () => {
  it('deve expor a tag sem o dono', () => {
    const tag = makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem', createdAt: new Date('2026-12-01T12:00:00Z') }, new UniqueEntityID('tag-1'))

    const body = TagPresenter.toHTTP(tag)

    expect(body).toEqual({ id: 'tag-1', name: 'Viagem', createdAt: '2026-12-01T12:00:00.000Z' })
  })
})
