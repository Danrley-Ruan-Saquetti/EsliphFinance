import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnarchiveDebitCardUseCase } from '@domain/account/application/use-cases/unarchive-debit-card'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { makeDebitCard } from '@tests/factories/make-debit-card'

const ARCHIVED_AT = new Date('2026-12-28T12:00:00Z')

let debitCardsRepository: InMemoryDebitCardsRepository
let sut: UnarchiveDebitCardUseCase

describe('Desarquivar cartão de débito', () => {
  beforeEach(() => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    sut = new UnarchiveDebitCardUseCase(debitCardsRepository)
  })

  it('deve desarquivar o cartão de débito arquivado do próprio usuário (RN-0105)', async () => {
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a'), archivedAt: ARCHIVED_AT })

    await debitCardsRepository.create(debitCard)

    const result = await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].isArchived()).toBe(false)
  })

  it('deve manter não arquivado o cartão de débito que não estava arquivado (RN-0105)', async () => {
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a') })

    await debitCardsRepository.create(debitCard)

    const result = await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].isArchived()).toBe(false)
  })

  it('deve responder ResourceNotFoundError quando o cartão de débito não existe', async () => {
    const result = await sut.execute({ debitCardId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente o cartão de débito de outro usuário, sem desarquivá-lo (RN-0010, RN-0011)', async () => {
    const debitCard = makeDebitCard({ ownerId: new UniqueEntityID('owner-a'), archivedAt: ARCHIVED_AT })

    await debitCardsRepository.create(debitCard)

    const result = await sut.execute({ debitCardId: debitCard.id.toString(), ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(debitCardsRepository.items[0].archivedAt).toEqual(ARCHIVED_AT)
  })
})
