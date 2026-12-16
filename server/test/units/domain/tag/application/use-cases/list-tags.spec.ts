import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: ListTagsUseCase

describe('Listar tags', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new ListTagsUseCase(tagsRepository)
  })

  it('deve devolver lista vazia quando o usuário não tem tags', async () => {
    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(result.value.tags).toEqual([])
  })

  it('deve devolver só as tags do próprio usuário (RN-0010, RN-0011)', async () => {
    const ownerA = new UniqueEntityID('owner-a')

    await tagsRepository.create(makeTag({ ownerId: ownerA, name: 'Viagem', createdAt: new Date('2026-12-01T00:00:00Z') }))
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-b'), name: 'Mercado', createdAt: new Date('2026-12-02T00:00:00Z') }))
    await tagsRepository.create(makeTag({ ownerId: ownerA, name: 'Saúde', createdAt: new Date('2026-12-03T00:00:00Z') }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.tags.map(tag => tag.name)).toEqual(['Viagem', 'Saúde'])
  })

  it('deve ordenar as tags pela data de criação, da mais antiga para a mais nova', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await tagsRepository.create(makeTag({ ownerId, name: 'Nova', createdAt: new Date('2026-12-03T00:00:00Z') }))
    await tagsRepository.create(makeTag({ ownerId, name: 'Antiga', createdAt: new Date('2026-12-01T00:00:00Z') }))
    await tagsRepository.create(makeTag({ ownerId, name: 'Meio', createdAt: new Date('2026-12-02T00:00:00Z') }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.tags.map(tag => tag.name)).toEqual(['Antiga', 'Meio', 'Nova'])
  })

  it('deve desempatar pelo identificador quando a data de criação é a mesma', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const createdAt = new Date('2026-12-01T00:00:00Z')

    await tagsRepository.create(makeTag({ ownerId, name: 'B', createdAt }, new UniqueEntityID('b-id')))
    await tagsRepository.create(makeTag({ ownerId, name: 'A', createdAt }, new UniqueEntityID('a-id')))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.tags.map(tag => tag.name)).toEqual(['A', 'B'])
  })
})
