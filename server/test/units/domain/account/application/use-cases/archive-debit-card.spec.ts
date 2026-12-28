import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { ArchiveDebitCardUseCase } from '@domain/account/application/use-cases/archive-debit-card'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { FakeClock } from '@tests/fakes/fake-clock'

const NOW = new Date('2026-12-28T12:00:00Z')

let debitCardsRepository: InMemoryDebitCardsRepository
let sut: ArchiveDebitCardUseCase

describe('Arquivar cartão de débito', () => {
  beforeEach(() => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    sut = new ArchiveDebitCardUseCase(debitCardsRepository, new FakeClock(NOW))
  })

  it('deve arquivar o cartão de débito do próprio usuário no instante atual (RN-0103, RN-0104)', async () => {
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a') })

    await debitCardsRepository.create(debitCard)

    const result = await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].isArchived()).toBe(true)
    expect(debitCardsRepository.items[0].archivedAt).toEqual(NOW)
  })

  it('deve preservar o nome e a conta vinculada do cartão arquivado (RN-0104)', async () => {
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a'), accountId: new UniqueEntityID('account-1'), name: 'Débito Nubank' })

    await debitCardsRepository.create(debitCard)

    await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-a' })

    expect(debitCardsRepository.items).toHaveLength(1)
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve manter o instante original quando o cartão de débito já está arquivado (RN-0104)', async () => {
    const archivedAt = new Date('2026-12-01T12:00:00Z')
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a'), archivedAt })

    await debitCardsRepository.create(debitCard)

    const result = await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].archivedAt).toEqual(archivedAt)
  })

  it('deve responder ResourceNotFoundError quando o cartão de débito não existe', async () => {
    const result = await sut.execute({ debitCardId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente o cartão de débito de outro usuário, sem arquivá-lo (RN-0010, RN-0011)', async () => {
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a') })

    await debitCardsRepository.create(debitCard)

    const result = await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(debitCardsRepository.items[0].isArchived()).toBe(false)
  })
})
