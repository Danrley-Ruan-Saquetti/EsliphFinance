import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import { TagNameAlreadyInUseError } from '@domain/tag/application/use-cases/errors/tag-name-already-in-use-error'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: EditTagUseCase

describe('Editar tag', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new EditTagUseCase(tagsRepository)
  })

  it('deve renomear a tag do próprio usuário e persistir o nome novo (RN-0010)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a', name: 'Férias' })

    expect(result.isRight()).toBe(true)
    expect(tagsRepository.items[0].name).toBe('Férias')
  })

  it('deve aceitar trocar só a caixa do nome da própria tag (RN-0140)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'viagem' }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a', name: 'Viagem' })

    expect(result.isRight()).toBe(true)
    expect(tagsRepository.items[0].name).toBe('Viagem')
  })

  it('deve responder TagNameAlreadyInUseError quando outra tag do usuário já tem o nome em outra caixa (RN-0140)', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await tagsRepository.create(makeTag({ ownerId, name: 'Viagem' }))
    await tagsRepository.create(makeTag({ ownerId, name: 'Mercado' }, new UniqueEntityID('tag-2')))

    const result = await sut.execute({ tagId: 'tag-2', ownerId: 'owner-a', name: 'viagem' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(TagNameAlreadyInUseError)
    expect(tagsRepository.items[1].name).toBe('Mercado')
  })

  it('deve aceitar o nome de uma tag de outro usuário (RN-0010, RN-0140)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-b'), name: 'Viagem' }))
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Mercado' }, new UniqueEntityID('tag-2')))

    const result = await sut.execute({ tagId: 'tag-2', ownerId: 'owner-a', name: 'Viagem' })

    expect(result.isRight()).toBe(true)
    expect(tagsRepository.items[1].name).toBe('Viagem')
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0036)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    const execution = sut.execute({ tagId: 'tag-1', ownerId: 'owner-a', name: ' ' })

    await expect(execution).rejects.toThrow(InvariantError)
    expect(tagsRepository.items[0].name).toBe('Viagem')
  })

  it('deve responder ResourceNotFoundError quando a tag não existe', async () => {
    const result = await sut.execute({ tagId: 'tag-inexistente', ownerId: 'owner-a', name: 'Férias' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a tag de outro usuário e não alterá-la (RN-0010, RN-0011)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-b', name: 'Férias' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(tagsRepository.items[0].name).toBe('Viagem')
  })
})
