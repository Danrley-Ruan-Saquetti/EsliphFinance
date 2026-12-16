import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { EditTagController } from '@infra/http/controllers/edit-tag.controller'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: EditTagController

describe('EditTagController', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new EditTagController(new EditTagUseCase(tagsRepository))
  })

  it('deve responder a tag renomeada do usuário do token', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    const response = await sut.handle('tag-1', { name: 'Férias' }, { id: 'owner-a' })

    expect(response.tag.name).toBe('Férias')
  })

  it('deve lançar o erro do caso de uso quando a tag é de outro usuário (RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    const execution = sut.handle('tag-1', { name: 'Férias' }, { id: 'owner-b' })

    await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
