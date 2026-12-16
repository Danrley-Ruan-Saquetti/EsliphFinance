import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: DeleteTagUseCase

describe('Excluir tag', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new DeleteTagUseCase(tagsRepository)
  })

  it('deve remover a tag do próprio usuário do repositório (RN-0010)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(tagsRepository.items).toHaveLength(0)
  })

  it('deve liberar o nome para uma tag nova depois da exclusão (RN-0140)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a' })

    await expect(tagsRepository.findByOwnerIdAndName('owner-a', 'Viagem')).resolves.toBeNull()
  })

  it('deve responder ResourceNotFoundError quando a tag não existe', async () => {
    const result = await sut.execute({ tagId: 'tag-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a tag de outro usuário e mantê-la (RN-0010, RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(tagsRepository.items).toHaveLength(1)
  })
})
