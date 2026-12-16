import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { DeleteTagController } from '@infra/http/controllers/delete-tag.controller'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: DeleteTagController

describe('DeleteTagController', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new DeleteTagController(new DeleteTagUseCase(tagsRepository))
  })

  it('deve excluir a tag do usuário do token', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    await sut.handle('tag-1', { id: 'owner-a' })

    expect(tagsRepository.items).toHaveLength(0)
  })

  it('deve lançar o erro do caso de uso quando a tag é de outro usuário (RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    const execution = sut.handle('tag-1', { id: 'owner-b' })

    await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
