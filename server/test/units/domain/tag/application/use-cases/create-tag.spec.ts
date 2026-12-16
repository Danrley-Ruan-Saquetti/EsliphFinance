import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import { TagNameAlreadyInUseError } from '@domain/tag/application/use-cases/errors/tag-name-already-in-use-error'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: CreateTagUseCase

describe('Cadastrar tag', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new CreateTagUseCase(tagsRepository)
  })

  it('deve cadastrar a tag para o usuário informado e persisti-la (RN-0010, RN-0036)', async () => {
    const ownerId = new UniqueEntityID().toString()

    const result = await sut.execute({ ownerId, name: 'Viagem' })

    expect(result.isRight()).toBe(true)
    expect(tagsRepository.items).toHaveLength(1)
    expect(tagsRepository.items[0].name).toBe('Viagem')
    expect(tagsRepository.items[0].ownerId.toString()).toBe(ownerId)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0036)', async () => {
    const ownerId = new UniqueEntityID().toString()

    const execution = sut.execute({ ownerId, name: '  ' })

    await expect(execution).rejects.toThrow(InvariantError)
    expect(tagsRepository.items).toHaveLength(0)
  })

  it('deve responder TagNameAlreadyInUseError quando o usuário já tem tag com o mesmo nome em outra caixa (RN-0140)', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await tagsRepository.create(makeTag({ ownerId, name: 'Viagem' }))

    const result = await sut.execute({ ownerId: 'owner-a', name: 'VIAGEM' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(TagNameAlreadyInUseError)
    expect(tagsRepository.items).toHaveLength(1)
  })

  it('deve aceitar o mesmo nome quando a tag existente é de outro usuário (RN-0010, RN-0011, RN-0140)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }))

    const result = await sut.execute({ ownerId: 'owner-b', name: 'Viagem' })

    expect(result.isRight()).toBe(true)
    expect(tagsRepository.items).toHaveLength(2)
  })
})
