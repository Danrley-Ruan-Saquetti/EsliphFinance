import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import { TagNameAlreadyInUseError } from '@domain/tag/application/use-cases/errors/tag-name-already-in-use-error'
import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { TagController } from '@infra/http/controllers/tag.controller'
import { makeTag } from '@tests/factories/make-tag'

let tagsRepository: InMemoryTagsRepository
let sut: TagController

describe('TagController', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    sut = new TagController(
      new CreateTagUseCase(tagsRepository),
      new ListTagsUseCase(tagsRepository),
      new GetTagUseCase(tagsRepository),
      new EditTagUseCase(tagsRepository),
      new DeleteTagUseCase(tagsRepository, new InMemoryTransactionsRepository(), new InMemoryUnitOfWork(), new InMemoryRecurrencesRepository()),
    )
  })

  describe('create', () => {
    it('deve cadastrar a tag para o usuário do token (RN-0010)', async () => {
      const ownerId = new UniqueEntityID().toString()

      const response = await sut.create({ name: 'Viagem' }, { id: ownerId })

      expect(response.tag.name).toBe('Viagem')
      expect(tagsRepository.items[0].ownerId.toString()).toBe(ownerId)
    })

    it('deve lançar o erro do caso de uso quando o nome já está em uso (RN-0140)', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }))

      const execution = sut.create({ name: 'viagem' }, { id: 'owner-a' })

      await expect(execution).rejects.toBeInstanceOf(TagNameAlreadyInUseError)
    })
  })

  describe('list', () => {
    it('deve responder só as tags do usuário do token (RN-0011)', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }))
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-b'), name: 'Mercado' }))

      const response = await sut.list({ id: 'owner-a' })

      expect(response.tags.map(tag => tag.name)).toEqual(['Viagem'])
    })
  })

  describe('get', () => {
    it('deve responder a tag do usuário do token', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

      const response = await sut.get('tag-1', { id: 'owner-a' })

      expect(response.tag).toMatchObject({ id: 'tag-1', name: 'Viagem' })
    })

    it('deve lançar o erro do caso de uso quando a tag é de outro usuário (RN-0011)', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

      const execution = sut.get('tag-1', { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('edit', () => {
    it('deve responder a tag renomeada do usuário do token', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' }, new UniqueEntityID('tag-1')))

      const response = await sut.edit('tag-1', { name: 'Férias' }, { id: 'owner-a' })

      expect(response.tag.name).toBe('Férias')
    })

    it('deve lançar o erro do caso de uso quando a tag é de outro usuário (RN-0011)', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

      const execution = sut.edit('tag-1', { name: 'Férias' }, { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir a tag do usuário do token', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

      await sut.delete('tag-1', { id: 'owner-a' })

      expect(tagsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando a tag é de outro usuário (RN-0011)', async () => {
      await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('tag-1')))

      const execution = sut.delete('tag-1', { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
