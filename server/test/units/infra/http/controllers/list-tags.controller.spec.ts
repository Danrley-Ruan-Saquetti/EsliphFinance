import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { ListTagsController } from '@infra/http/controllers/list-tags.controller'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: ListTagsController

describe('ListTagsController', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new ListTagsController(new ListTagsUseCase(tagsRepository))
  })

  it('deve responder só as tags do usuário do token (RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }))
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-b'), name: 'Mercado' }))

    const response = await sut.handle({ id: 'owner-a' })

    expect(response.tags.map(tag => tag.name)).toEqual(['Viagem'])
  })
})
