import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import { TagNameAlreadyInUseError } from '@domain/tag/application/use-cases/errors/tag-name-already-in-use-error'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { CreateTagController } from '@infra/http/controllers/create-tag.controller'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: CreateTagController

describe('CreateTagController', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new CreateTagController(new CreateTagUseCase(tagsRepository))
  })

  it('deve cadastrar a tag para o usuário do token (RN-0010)', async () => {
    const ownerId = new UniqueEntityID().toString()

    const response = await sut.handle({ name: 'Viagem' }, { id: ownerId })

    expect(response.tag.name).toBe('Viagem')
    expect(tagsRepository.items[0].ownerId.toString()).toBe(ownerId)
  })

  it('deve lançar o erro do caso de uso quando o nome já está em uso (RN-0140)', async () => {
    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }))

    const execution = sut.handle({ name: 'viagem' }, { id: 'owner-a' })

    await expect(execution).rejects.toBeInstanceOf(TagNameAlreadyInUseError)
  })
})
