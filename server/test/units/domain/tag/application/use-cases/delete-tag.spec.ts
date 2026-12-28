import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTag } from '@tests/factories/make-tag'
import { makeTransaction } from '@tests/factories/make-transaction'

let tagsRepository: InMemoryTagsRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: DeleteTagUseCase

describe('Excluir tag', () => {
  beforeEach(() => {
    tagsRepository = new InMemoryTagsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    sut = new DeleteTagUseCase(tagsRepository, transactionsRepository, new InMemoryUnitOfWork(), recurrencesRepository)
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

  it('deve remover a tag das ocorrências da repetição que a possui (RN-0115, RN-0204)', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const tagId = new UniqueEntityID('tag-1')
    const otherTagId = new UniqueEntityID('tag-2')

    await tagsRepository.create(makeTag({ ownerId }, tagId))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, tagIds: [tagId, otherTagId] }))

    await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a' })

    expect(recurrencesRepository.items[0].series?.template.tagIds).toEqual([otherTagId])
  })

  it('deve remover a tag de todas as transações que a possuem e manter as transações (RN-0115)', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const tagId = new UniqueEntityID('tag-1')
    const otherTagId = new UniqueEntityID('tag-2')

    await tagsRepository.create(makeTag({ ownerId }, tagId))
    await transactionsRepository.create(makeTransaction({ ownerId, tagIds: [tagId, otherTagId] }))
    await transactionsRepository.create(makeTransaction({ ownerId, tagIds: [tagId] }))

    const result = await sut.execute({ tagId: 'tag-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(2)
    expect(transactionsRepository.items.map(transaction => transaction.tagIds.map(id => id.toString()))).toEqual([['tag-2'], []])
  })

  it('não deve remover a tag das transações quando a tag é de outro usuário (RN-0010, RN-0011)', async () => {
    const tagId = new UniqueEntityID('tag-1')

    await tagsRepository.create(makeTag({ ownerId: new UniqueEntityID('owner-a') }, tagId))
    await transactionsRepository.create(makeTransaction({ ownerId: new UniqueEntityID('owner-a'), tagIds: [tagId] }))

    await sut.execute({ tagId: 'tag-1', ownerId: 'owner-b' })

    expect(transactionsRepository.items[0].tagIds.map(id => id.toString())).toEqual(['tag-1'])
  })
})
