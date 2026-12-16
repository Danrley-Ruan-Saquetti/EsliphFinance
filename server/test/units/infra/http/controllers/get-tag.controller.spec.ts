import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { GetTagController } from '@infra/http/controllers/get-tag.controller'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: GetTagController

describe('GetTagController', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new GetTagController(new GetTagUseCase(tagsRepository))
  })

  it('deve responder a tag do usuário do token', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    const response = await sut.handle('tag-1', { id: 'owner-a' })

    expect(response.tag).toMatchObject({ id: 'tag-1', name: 'Viagem' })
  })

  it('deve lançar o erro do caso de uso quando a tag é de outro usuário (RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    const execution = sut.handle('tag-1', { id: 'owner-b' })

    await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
