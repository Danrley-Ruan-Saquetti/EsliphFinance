import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetDebitCardUseCase } from '@domain/account/application/use-cases/get-debit-card'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { makeDebitCard } from '@tests/factories/make-debit-card'

let debitCardsRepository: InMemoryDebitCardsRepository
let sut: GetDebitCardUseCase

describe('Consultar cartão de débito', () => {
  beforeEach(() => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    sut = new GetDebitCardUseCase(debitCardsRepository)
  })

  it('deve responder o cartão de débito do próprio usuário (RN-0010)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId: new UniqueEntityID('owner-a'), name: 'Débito Nubank' }, new UniqueEntityID('card-1')))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(result.value).toMatchObject({ debitCard: { name: 'Débito Nubank' } })
  })

  it('deve responder ResourceNotFoundError quando o cartão de débito não existe', async () => {
    const result = await sut.execute({ debitCardId: 'card-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente o cartão de débito de outro usuário (RN-0010, RN-0011)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('card-1')))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
