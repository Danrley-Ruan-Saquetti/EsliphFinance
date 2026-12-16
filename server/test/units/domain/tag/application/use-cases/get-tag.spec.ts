import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: GetTagUseCase

describe('Consultar tag', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new GetTagUseCase(tagsRepository)
  })

  it('deve devolver a tag do próprio usuário (RN-0010)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.tag.name).toBe('Viagem')
    }
  })

  it('deve responder ResourceNotFoundError quando a tag não existe', async () => {
    const result = await sut.execute({ tagId: 'tag-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a tag de outro usuário (RN-0010, RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
